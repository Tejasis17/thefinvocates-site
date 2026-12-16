"""
=========================================================
LYTHON EXTRACTOR v2.100
=========================================================

Extracts explicit SVO + Modality + Polarity propositions as
immutable Atom objects. Never performs inference and never
prints (Rule Zero).
"""

from __future__ import annotations

import re
from typing import Any, List, Optional, Tuple

from models import Atom
from normaliser import LEGAL_MULTIWORD_TERMS, normalize_phrase, normalize_verb
from parser import CONNECTOR_WORDS, ParsedDocument, parse, sha256_short

_MODALITY_PATTERNS: Tuple[Tuple[str, str, bool], ...] = (
    (r"\bshall\s+not\b", "PROHIBITED", True),
    (r"\bmust\s+not\b", "PROHIBITED", True),
    (r"\bmay\s+not\b", "PROHIBITED", True),
    (r"\bis\s+prohibited\s+from\b", "PROHIBITED", True),
    (r"\bare\s+prohibited\s+from\b", "PROHIBITED", True),
    (r"\bshall\b", "MANDATORY", False),
    (r"\bmust\b", "MANDATORY", False),
    (r"\bis\s+required\s+to\b", "MANDATORY", False),
    (r"\bare\s+required\s+to\b", "MANDATORY", False),
    (r"\bshould\s+not\b", "PROHIBITED", True),
    (r"\bshould\b", "RECOMMENDED", False),
    (r"\bmay\b", "PERMITTED", False),
    (r"\bdo\s+not\b|\bdoes\s+not\b|\bcannot\b|\bnot\b", "DECLARATIVE", True),
)

_KNOWN_VERBS = (
    "conduct",
    "open",
    "verify",
    "maintain",
    "file",
    "collect",
    "identify",
    "report",
    "screen",
    "retain",
    "preserve",
    "establish",
    "update",
    "monitor",
    "appear",
    "appears",
    "require",
    "requires",
    "prohibit",
    "permit",
    "assess",
    "submit",
    "obtain",
    "record",
    "disclose",
    "notify",
    "ensure",
    "review",
    "approve",
    "reject",
    "terminate",
    "close",
)

_TAIL_PREPOSITIONS = (" for ", " using ", " with ", " from ", " in ", " on ", " at ", " to ", " by ")


def detect_modality_and_polarity(clause: str) -> Tuple[str, bool]:
    """Detect deontic modality and negation flag without erasing distinctions."""
    lower = clause.lower()
    for pattern, modality, negated in _MODALITY_PATTERNS:
        if re.search(pattern, lower):
            return modality, negated
    return "DECLARATIVE", False


def _strip_modality_words(text: str) -> str:
    cleaned = re.sub(
        r"\b(shall\s+not|must\s+not|may\s+not|should\s+not|shall|must|may|should|is\s+required\s+to|are\s+required\s+to|do\s+not|does\s+not)\b",
        " ",
        text,
        flags=re.IGNORECASE,
    )
    return re.sub(r"\s+", " ", cleaned).strip()


def _trim_object_modifiers(obj_text: str) -> str:
    """Preserve core legal noun chunk while stripping trailing adverbial prepositional tails."""
    text = obj_text.strip(" ,.;:")
    lower = text.lower()
    for term in sorted(LEGAL_MULTIWORD_TERMS, key=len, reverse=True):
        if lower.startswith(term):
            return term
    # Otherwise trim trailing prepositional modifiers like 'for a high risk customer'
    for prep in _TAIL_PREPOSITIONS:
        idx = lower.find(prep)
        if idx > 0:
            candidate = text[:idx].strip(" ,.;:")
            if candidate:
                return candidate
    # Handle coordinate noun objects like 'an anonymous account or an account in a fictitious name'
    or_split = re.split(r"\s+\bor\b\s+", text, maxsplit=1, flags=re.IGNORECASE)
    if len(or_split) > 1 and len(or_split[0].split()) <= 4:
        return or_split[0].strip()
    return text


def _split_clauses_with_connectors(sentence: str) -> List[Tuple[Optional[str], str]]:
    """Split a sentence on legal connector boundaries while retaining the connector tag."""
    pattern = r"\b(" + "|".join(CONNECTOR_WORDS) + r")\b(?:\s+that|\s+to)?"
    parts = re.split(pattern, sentence, flags=re.IGNORECASE)
    clauses: List[Tuple[Optional[str], str]] = []
    if parts[0].strip(" ,.;:"):
        clauses.append((None, parts[0].strip(" ,.;:")))
    i = 1
    while i < len(parts):
        conn = parts[i].upper()
        body = parts[i + 1].strip(" ,.;:") if i + 1 < len(parts) else ""
        if body:
            clauses.append((conn, body))
        i += 2
    return clauses


def _extract_clause_svo(
    clause: str, inherited_subject: Optional[str]
) -> Optional[Tuple[str, str, str]]:
    """Extract (SUBJECT, VERB, OBJECT) deterministically from a single clause."""
    stripped = _strip_modality_words(clause)
    if not stripped:
        return None

    verb_regex = r"\b(" + "|".join(_KNOWN_VERBS) + r")(?:s|ed|ing)?\b"
    match = re.search(verb_regex, stripped, flags=re.IGNORECASE)
    if not match:
        # Fallback: detect 'SUBJECT VERB(ing/s) OBJECT' around common auxiliary/verb shapes
        generic = re.match(r"^(?:the\s+|a\s+|an\s+)?([A-Za-z][A-Za-z\s-]{1,40}?)\s+([a-z]+(?:ing|s|ed)?)\s+(?:the\s+|a\s+|an\s+)?([A-Za-z][A-Za-z\s-]{1,60})$", stripped, flags=re.IGNORECASE)
        if not generic:
            return None
        subj_raw, verb_raw, obj_raw = generic.groups()
        subj = normalize_phrase(subj_raw) or (inherited_subject or "")
        verb = normalize_verb(verb_raw)
        obj = normalize_phrase(_trim_object_modifiers(obj_raw))
        if subj and verb and obj:
            return subj, verb, obj
        return None

    before_verb = stripped[: match.start()].strip(" ,.;:")
    verb_raw = match.group(0)
    after_verb = stripped[match.end() :].strip(" ,.;:")

    if not after_verb:
        return None

    subj = normalize_phrase(before_verb) if before_verb else (inherited_subject or "")
    if not subj:
        return None

    verb = normalize_verb(verb_raw)
    obj = normalize_phrase(_trim_object_modifiers(after_verb))
    if not obj:
        return None

    return subj, verb, obj


def _extract_from_spacy_doc(doc: Any) -> Optional[List[Atom]]:
    """Optional spaCy dependency extraction when `doc.spacy_doc` is populated."""
    spacy_doc = getattr(doc, "spacy_doc", None)
    if spacy_doc is None:
        return None

    atoms: List[Atom] = []
    atom_id = 1
    root_subject: Optional[str] = None
    for token in spacy_doc:
        if token.dep_ in ("nsubj", "nsubjpass"):
            root_subject = token.text
            break

    modality, negated = detect_modality_and_polarity(spacy_doc.text)
    s_hash = sha256_short(spacy_doc.text)

    for token in spacy_doc:
        if token.pos_ != "VERB":
            continue
        subject = root_subject
        for child in token.children:
            if child.dep_ in ("nsubj", "nsubjpass"):
                subject = child.text
        obj = None
        for child in token.children:
            if child.dep_ in ("dobj", "obj"):
                for chunk in spacy_doc.noun_chunks:
                    if chunk.start <= child.i < chunk.end:
                        obj = chunk.text
                        break
                if obj is None:
                    obj = child.text
        if not subject or not obj:
            continue
        atoms.append(
            Atom(
                atom_id=atom_id,
                subject=normalize_phrase(subject),
                verb=normalize_verb(token.lemma_),
                object=normalize_phrase(obj),
                derived=False,
                generated_by="EXTRACTOR",
                parents=[],
                paragraph_id=1,
                sentence_id=1,
                modality=modality,
                negated=negated,
                source_text=spacy_doc.text,
                source_hash=s_hash,
            )
        )
        atom_id += 1
    return atoms


def is_heading_line(text: str) -> bool:
    """Identify structural document/section titles lacking predicate punctuation or modals."""
    stripped = text.strip()
    if not stripped or re.search(r"[.!?]$", stripped):
        return False
    if len(stripped.split()) > 14:
        return False
    if re.search(
        r"\b(shall|must|may|should|is\s+prohibited\s+from|are\s+prohibited\s+from|is\s+required\s+to|are\s+required\s+to)\b",
        stripped,
        flags=re.IGNORECASE,
    ):
        return False
    return True


def extract(doc: Any) -> List[Atom]:
    """
    Extract explicit SVO Atoms from a ParsedDocument (or raw string).
    Preserves paragraph_id, sentence_id, modality, negation, and source text.
    """
    if isinstance(doc, str):
        doc = parse(doc)

    spacy_atoms = _extract_from_spacy_doc(doc)
    if spacy_atoms is not None and spacy_atoms:
        return spacy_atoms

    units = getattr(doc, "units", [])
    if not units:
        return []

    atoms: List[Atom] = []
    next_id = 1

    for unit in units:
        if is_heading_line(unit.text):
            continue

        modality, negated = detect_modality_and_polarity(unit.text)
        clauses = _split_clauses_with_connectors(unit.text)
        inherited_subject: Optional[str] = None

        for _conn, clause_text in clauses:
            c_mod, c_neg = detect_modality_and_polarity(clause_text)
            eff_mod = c_mod if c_mod != "DECLARATIVE" else modality
            eff_neg = c_neg or negated

            svo = _extract_clause_svo(clause_text, inherited_subject)
            if svo is None:
                continue
            subj, verb, obj = svo
            if inherited_subject is None:
                inherited_subject = subj

            atoms.append(
                Atom(
                    atom_id=next_id,
                    subject=subj,
                    verb=verb,
                    object=obj,
                    derived=False,
                    generated_by="EXTRACTOR",
                    parents=[],
                    paragraph_id=unit.paragraph_id,
                    sentence_id=unit.sentence_id,
                    modality=eff_mod,
                    negated=eff_neg,
                    source_text=unit.text,
                    source_hash=unit.source_hash,
                )
            )
            next_id += 1

    return atoms
