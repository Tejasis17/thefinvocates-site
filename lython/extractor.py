"""
=========================================================
LYTHON EXTRACTOR v2.200 (SVO Atoms + Logical Frames + Ontology)
=========================================================

Extracts:
1. Immutable SVO `Atom`s (preserving baseline IR_001 behavior)
2. Universal Logical Claims (`DEONTIC`, `EXEMPTION`, `TEMPORAL`,
   `LIABILITY`, `PURPOSE`, `THRESHOLD`)
3. Document-local `DefinitionEdge` ontology (`IS_A`, `ALIAS_OF`)
"""

from __future__ import annotations

import re
from typing import Any, List, Optional, Tuple

from models import Atom, DefinitionEdge, LogicalClaim, SentenceUnit
from normaliser import LEGAL_MULTIWORD_TERMS, normalize_phrase, normalize_verb
from parser import CONNECTOR_WORDS, parse, sha256_short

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
    "need",
    "skip",
    "outsource",
    "undertake",
    "complete",
    "help",
    "onboard",
)

_TAIL_PREPOSITIONS = (" for ", " using ", " with ", " from ", " in ", " on ", " at ", " to ", " by ")


def detect_modality_and_polarity(clause: str) -> Tuple[str, bool]:
    lower = clause.lower()
    for pattern, modality, negated in _MODALITY_PATTERNS:
        if re.search(pattern, lower):
            return modality, negated
    return "DECLARATIVE", False


def is_heading_line(text: str) -> bool:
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


def _strip_modality_words(text: str) -> str:
    cleaned = re.sub(
        r"\b(shall\s+not|must\s+not|may\s+not|should\s+not|shall|must|may|should|is\s+required\s+to|are\s+required\s+to|do\s+not|does\s+not)\b",
        " ",
        text,
        flags=re.IGNORECASE,
    )
    return re.sub(r"\s+", " ", cleaned).strip()


def _trim_object_modifiers(obj_text: str) -> str:
    text = obj_text.strip(" ,.;:")
    lower = text.lower()
    for term in sorted(LEGAL_MULTIWORD_TERMS, key=len, reverse=True):
        if lower.startswith(term):
            return term
    for prep in _TAIL_PREPOSITIONS:
        idx = lower.find(prep)
        if idx > 0:
            candidate = text[:idx].strip(" ,.;:")
            if candidate:
                return candidate
    or_split = re.split(r"\s+\bor\b\s+", text, maxsplit=1, flags=re.IGNORECASE)
    if len(or_split) > 1 and len(or_split[0].split()) <= 4:
        return or_split[0].strip()
    return text


def _split_clauses_with_connectors(sentence: str) -> List[Tuple[Optional[str], str]]:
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
    stripped = _strip_modality_words(clause)
    if not stripped:
        return None

    verb_regex = r"\b(" + "|".join(_KNOWN_VERBS) + r")(?:s|ed|ing)?\b"
    match = re.search(verb_regex, stripped, flags=re.IGNORECASE)
    if not match:
        generic = re.match(
            r"^(?:the\s+|a\s+|an\s+)?([A-Za-z][A-Za-z\s-]{1,40}?)\s+([a-z]+(?:ing|s|ed)?)\s+(?:the\s+|a\s+|an\s+)?([A-Za-z][A-Za-z\s-]{1,60})$",
            stripped,
            flags=re.IGNORECASE,
        )
        if not generic:
            return None
        subj_raw, verb_raw, obj_raw = generic.groups()
        subj = normalize_phrase(subj_raw) or (inherited_subject or "")
        verb = normalize_verb(verb_raw)
        obj = normalize_phrase(_trim_object_modifiers(obj_raw))
        return (subj, verb, obj) if subj and verb and obj else None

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


def extract_definitions(units: List[SentenceUnit]) -> List[DefinitionEdge]:
    """
    Law is Data: harvest inline acronyms `Full Name (ACRONYM)` and
    definitional/applicability clauses `X means Y` / `apply to ...`
    directly from the document's complete sentences.
    """
    edges: List[DefinitionEdge] = []
    seen = set()

    def _add(child: str, rel: str, parent: str, u: SentenceUnit) -> None:
        c = normalize_phrase(child)
        p = normalize_phrase(parent)
        if not c or not p or c == p:
            return
        key = (c, rel, p)
        if key not in seen:
            seen.add(key)
            edges.append(DefinitionEdge(c, rel, p, u.text, u.paragraph_id))

    for u in units:
        # 1. Parenthetical acronyms: e.g. "Customer Due Diligence (CDD)", "Regulated Entity (RE)"
        for m in re.finditer(r"([A-Z][A-Za-z\s-]{3,50}?)\s*\(([A-Z][A-Z0-9-]{1,10})s?\)", u.text):
            full_term, abbr = m.group(1).strip(), m.group(2).strip()
            _add(abbr, "ALIAS_OF", full_term, u)

        # 2. Definitional means/includes: `"X" means ...`
        m_def = re.match(r'^["\u201c]?([A-Za-z][A-Za-z\s()-]{2,45}?)["\u201d]?\s+(?:means|includes|shall\s+mean)\s+(.+)$', u.text, re.I)
        if m_def:
            head, body = m_def.group(1), m_def.group(2)
            for item in re.split(r";|\band\b|\bor\b|\([a-z0-9]+\)", body):
                clean = item.strip(" ,.;:\"'")
                if 2 <= len(clean.split()) <= 6:
                    _add(clean, "IS_A", head, u)

        # 3. Applicability clauses: "Directions shall apply to every Regulated Entity ... commercial banks / NBFCs"
        if re.search(r"\bapply\s+to\b", u.text, re.I) and re.search(r"\bRegulated\s+Entit", u.text, re.I):
            for ent in re.findall(r"\b(Commercial\s+Banks?|Banks?|NBFCs?|Non-Banking\s+Financial\s+Companies?)\b", u.text, re.I):
                _add(ent.rstrip("sS"), "IS_A", "REGULATED ENTITY", u)

    return edges


def extract_logical_claims(units: List[SentenceUnit]) -> List[LogicalClaim]:
    """Extract canonical logical frames (Temporal, Exemption, Liability, Purpose, Threshold, Deontic)."""
    claims: List[LogicalClaim] = []
    cid = 1

    for u in units:
        if is_heading_line(u.text):
            continue
        t = u.text
        tl = t.lower()
        mod, neg = detect_modality_and_polarity(t)

        # 1. Temporal ordering claims (including passive "to be done after/before ..." & RBI commencement phrasing)
        m_temp = re.search(
            r"^(.*?)\b(?:is\s+a\s+process\s+to\s+be\s+done|must\s+be\s+(?:done|completed|carried\s+out)|shall\s+be\s+(?:done|completed|conducted)|shall\s+conduct.*?|shall\s+carry\s+out.*?)\s*\b(before|prior\s+to|preceding|after|subsequent\s+to|following|once)\b\s+(.*)$",
            tl,
        )
        if not m_temp and re.search(r"\b(before|prior\s+to)\b.*\b(open|opening|establish|establishing|commenc)", tl):
            m_temp = re.search(r"^(.*?)\b(before|prior\s+to)\b\s+(.*)$", tl)
        if m_temp:
            left_txt, conn_txt, right_txt = m_temp.groups()
            polarity = "BEFORE" if conn_txt in ("before", "prior to", "preceding") else "AFTER"
            subj_match = re.match(r"^\s*(?:the\s+)?([A-Za-z][A-Za-z\s-]{1,40})", left_txt)
            actor = normalize_phrase(subj_match.group(1)) if subj_match else "PROCESS"
            target_event = (
                "ACCOUNT_OPENING"
                if re.search(r"\baccount\b|\bopen(?:ing)?\b|\bcommenc|\bestablish", right_txt)
                else normalize_phrase(right_txt)
            )
            claims.append(
                LogicalClaim(
                    claim_id=cid,
                    frame_type="TEMPORAL",
                    actor=actor,
                    predicate="TEMPORAL_ORDER",
                    target=target_event,
                    modality=mod,
                    polarity=polarity,
                    anchor=target_event,
                    paragraph_id=u.paragraph_id,
                    sentence_id=u.sentence_id,
                    section_ref=u.section_ref,
                    source_text=t,
                    source_hash=u.source_hash,
                )
            )
            cid += 1

        # 2. Exemption / Negated Necessity / Dismissive posture claims
        m_ex = re.search(
            r"^(.*?)\b(does\s+not\s+need|do\s+not\s+need|needs?\s+not(?:\s+to\s+be)?|not\s+required(?:\s+to)?|can\s+skip|may\s+skip|exempt\s+from|just\s+a\s+check\s*box)\b(.*)$",
            tl,
        )
        if m_ex:
            actor_part, _trig, tail_part = m_ex.groups()
            actor = normalize_phrase(actor_part) or "ENTITY"
            target = normalize_phrase(_trim_object_modifiers(tail_part)) or actor
            if "needs not" in tl or "check box" in tl:
                target = normalize_phrase(actor_part) or target
            claims.append(
                LogicalClaim(
                    claim_id=cid,
                    frame_type="EXEMPTION",
                    actor=actor,
                    predicate="EXEMPT_OR_UNNEEDED",
                    target=target,
                    modality="EXEMPT",
                    polarity="EXEMPT",
                    paragraph_id=u.paragraph_id,
                    sentence_id=u.sentence_id,
                    section_ref=u.section_ref,
                    source_text=t,
                    source_hash=u.source_hash,
                )
            )
            cid += 1

        # 3. Liability / Responsibility claims (e.g. outsourcing / third-party reliance)
        if re.search(r"\b(?:liabilit|liable|responsib|accountab)[a-z]*\b", tl):
            cond = "OUTSOURCED" if re.search(r"\b(?:outsourc|third\s*part|agent|bc|business\s+correspondent|rely|reliance)[a-z]*\b", tl) else ""
            no_liab = bool(re.search(r"\b(?:zero\s+liabilit|no\s+liabilit|not\s+liable|not\s+responsible|disclaims?\s+liabilit|free\s+from\s+liabilit)[a-z]*\b", tl))
            liab = bool(
                re.search(
                    r"\b(remains?\s+(?:ultimately\s+)?(?:responsible|liable|accountable)|"
                    r"(?:ultimate\s+)?responsibility\b.*?\b(?:remain|lie|rest|vest)s?\s+with|"
                    r"sole\s+responsibility|full\s+liability|shall\s+be\s+(?:responsible|liable))\b",
                    tl,
                )
            )
            if no_liab or liab:
                actor = "BANK" if "bank" in tl else ("RE" if re.search(r"\bre\b|regulated\s+entity", tl) else "ENTITY")
                claims.append(
                    LogicalClaim(
                        claim_id=cid,
                        frame_type="LIABILITY",
                        actor=actor,
                        predicate="LIABILITY_STATUS",
                        target=cond or "COMPLIANCE",
                        modality=mod,
                        polarity="NO_LIABILITY" if no_liab else "LIABLE",
                        condition=cond,
                        paragraph_id=u.paragraph_id,
                        sentence_id=u.sentence_id,
                        section_ref=u.section_ref,
                        source_text=t,
                        source_hash=u.source_hash,
                    )
                )
                cid += 1

        # 4. Normative Purpose / Harm claims (e.g., prevent vs onboard/help money laundering)
        if re.search(r"\b(?:money[\s-]+launder|pmla|aml|cft|terroris|fraud|offender|illicit|anonymous|fictitious)[a-z]*\b", tl):
            facilitates = bool(re.search(r"\b(helps?|enables?|facilitates?|assists?|allows?)\b.*\b(?:onboard|offender|launder|fraud)[a-z]*\b", tl))
            prevents = bool(re.search(r"\b(?:prevent|prevention|combat|detect|deter|prohibit|shall\s+not|must\s+not|against)[a-z]*\b", tl))
            if facilitates or prevents:
                claims.append(
                    LogicalClaim(
                        claim_id=cid,
                        frame_type="PURPOSE",
                        actor="KYC" if "kyc" in tl else "CONTROL",
                        predicate="HARM_EFFECT",
                        target="MONEY LAUNDERING",
                        modality=mod,
                        polarity="FACILITATE" if facilitates else "PREVENT",
                        paragraph_id=u.paragraph_id,
                        sentence_id=u.sentence_id,
                        section_ref=u.section_ref,
                        source_text=t,
                        source_hash=u.source_hash,
                    )
                )
                cid += 1

    return claims


def extract(doc: Any) -> List[Atom]:
    if isinstance(doc, str):
        doc = parse(doc)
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
                    section_ref=unit.section_ref,
                    modality=eff_mod,
                    negated=eff_neg,
                    source_text=unit.text,
                    source_hash=unit.source_hash,
                )
            )
            next_id += 1
    return atoms
