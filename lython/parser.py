"""
=========================================================
LYTHON PARSER v2.200 (Grammatical Completeness & Stem Stitcher)
=========================================================

Segments raw regulatory/draft text into grammatically complete
sentences, stitches parent stems (`Every RE shall ensure that:`)
onto enumerated sub-clauses `(a)`, `(i)`, and logs rejected
non-sentences (TOC, circular headers, encoding noise) for
full provenance transparency.
"""

from __future__ import annotations

import hashlib
import re
from typing import Any, List, Tuple

from models import FilteredUnit, SentenceUnit

CONNECTOR_WORDS = (
    "before",
    "after",
    "if",
    "unless",
    "when",
    "where",
    "until",
    "while",
    "during",
    "except",
    "provided",
    "subject",
    "notwithstanding",
    "without",
)

_ABBREVIATIONS = (
    "Reg.",
    "Sec.",
    "Para.",
    "No.",
    "Nos.",
    "Art.",
    "Cl.",
    "e.g.",
    "i.e.",
    "v.",
    "vs.",
    "Rs.",
    "Sr.",
    "Dr.",
    "Mr.",
    "Ms.",
    "Ltd.",
    "Pvt.",
    "Inc.",
    "etc.",
    "u/s",
    "w.e.f.",
)

_FINITE_OR_MODAL_RE = re.compile(
    r"\b("
    r"shall|must|may|should|can|cannot|could|would|will|"
    r"is|are|was|were|be|been|being|has|have|had|do|does|did|"
    r"means|mean|includes|include|applies|apply|requires|require|"
    r"prohibits|prohibit|permits|permit|needs|need|skips|skip|"
    r"helps|help|enables|enable|facilitates|facilitate|"
    r"prevents|prevent|combats|combat|detects|detect|deters|deter|forbids|forbid|"
    r"conducts|conduct|opens|open|verifies|verify|maintains|maintain|"
    r"files|file|collects|collect|identifies|identify|reports|report|"
    r"retains|retain|preserves|preserve|establishes|establish|updates|update|"
    r"monitors|monitor|obtains|obtain|ensures|ensure|remains|remain|"
    r"outsources|outsource|outsourced|undertakes|undertake|carries|carry|"
    r"records|record|assesses|assess|determines|determine|adheres|adhere|"
    r"complies|comply|completes|complete|reviews|review|approves|approve|onboards|onboard"
    r")\b",
    flags=re.IGNORECASE,
)

_SPACY_NLP = None
_SPACY_TRIED = False


def _get_spacy_nlp():
    global _SPACY_NLP, _SPACY_TRIED
    if _SPACY_TRIED:
        return _SPACY_NLP
    _SPACY_TRIED = True
    try:
        import spacy  # type: ignore

        _SPACY_NLP = spacy.load("en_core_web_sm")
    except Exception:
        _SPACY_NLP = None
    return _SPACY_NLP


def sha256_short(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()[:16]


def split_paragraphs(text: str) -> List[str]:
    normalized = text.replace("\r\n", "\n").replace("\r", "\n")
    raw_blocks = re.split(r"\n\s*\n+", normalized)
    paragraphs: List[str] = []
    for block in raw_blocks:
        lines = [ln.strip() for ln in block.split("\n") if ln.strip()]
        if not lines:
            continue
        current: List[str] = []
        for ln in lines:
            starts_new_item = bool(re.match(r"^(?:\d+(?:\.\d+)*\.?|\([a-zA-Z0-9]+\)|[•\-*])\s+", ln))
            prev_is_header = bool(current and not re.search(r"[,;:]$", current[-1]) and (len(current[-1].split()) <= 12 or re.search(r"[.!?]$", current[-1])))
            if current and (starts_new_item or prev_is_header):
                paragraphs.append(" ".join(current))
                current = [ln]
            else:
                current.append(ln)
        if current:
            paragraphs.append(" ".join(current))
    return paragraphs


def split_sentences(paragraph: str) -> List[str]:
    protected = paragraph
    placeholders = {}

    def _protect_leading(match: re.Match) -> str:
        key = f"__LEAD_{len(placeholders)}__"
        placeholders[key] = match.group(0).replace(".", "__DOT__")
        return placeholders[key]

    protected = re.sub(r"^\s*(?:\d+(?:\.\d+)*\.?|\([a-zA-Z0-9]+\))(?=\s+)", _protect_leading, protected)
    for abbr in _ABBREVIATIONS:
        if abbr in protected:
            protected = protected.replace(abbr, abbr.replace(".", "__DOT__"))
    protected = re.sub(r"(?<=\d)\.(?=\d)", "__DOT__", protected)
    parts = re.split(r"(?<=[.!?])\s+(?=[A-Z0-9(\"])", protected)
    return [p.replace("__DOT__", ".").strip() for p in parts if p.replace("__DOT__", ".").strip()]


def check_sentence_completeness(text: str) -> Tuple[bool, str]:
    """
    Grammatical Completeness Gate:
    Accept only grammatically complete sentences / stitched statutory clauses.
    Rejects encoding garble, TOC dot leaders, circular codes, bare titles, and verb-less fragments.
    """
    s = text.strip()
    if not s:
        return False, "EMPTY"

    # 1. Encoding / non-ASCII script noise check
    ascii_letters = len(re.findall(r"[A-Za-z]", s))
    non_ascii = len(re.findall(r"[^\x00-\x7F]", s))
    if "\ufffd" in s or (non_ascii > 3 and ascii_letters < non_ascii * 2):
        return False, "ENCODING_NOISE"

    # 2. TOC / dot leader / bare circular reference / standalone date / page marker
    if re.search(r"\.{4,}\s*\d*\s*$", s):
        return False, "TOC_LINE"
    if re.match(r"^(?:Table of Contents|Chapter\s+[IVXLC0-9]+|Section\s+\d+|Part\s+[IVXLC0-9]+|Annexure|Schedule|Appendix)\b", s, re.I) and not re.search(r"[.;]$", s):
        return False, "HEADING_OR_TOC"
    if re.match(r"^(?:RBI/[A-Z0-9/.-]+|DOR\.[A-Z0-9.]+|Page\s+\d+(?:\s+of\s+\d+)?)\b", s, re.I) and ascii_letters < 35:
        return False, "CIRCULAR_HEADER"
    if re.match(r"^(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},\s+\d{4}\.?$", s, re.I):
        return False, "DATE_HEADER"

    words = re.findall(r"[A-Za-z]+", s)
    if len(words) < 4:
        return False, "TOO_SHORT_FRAGMENT"

    # 3. Finite/modal verb check
    if not _FINITE_OR_MODAL_RE.search(s):
        return False, "NO_FINITE_VERB"

    # 4. Bare title-case headings lacking terminal punctuation and modals
    if not re.search(r"[.;!?]$", s) and len(words) <= 12 and not re.search(r"\b(shall|must|may|should|is|are|does|do|can|has|have)\b", s, re.I):
        return False, "HEADING_FRAGMENT"

    return True, "COMPLETE"


def segment_document_with_gate(
    text: str, page_number: int = 1
) -> Tuple[List[SentenceUnit], List[FilteredUnit]]:
    """Segment raw text, stitch parent stems ending in ':', and gate on grammatical completeness."""
    units: List[SentenceUnit] = []
    filtered: List[FilteredUnit] = []
    offset = 0
    paragraphs = split_paragraphs(text)
    pending_stem: str = ""

    for p_idx, para in enumerate(paragraphs, start=1):
        sec_match = re.match(r"^\s*((?:\d+(?:\.\d+)*\.?|\([a-zA-Z0-9]+\)))\s+(.*)$", para)
        section_ref = sec_match.group(1).rstrip(".") if sec_match else f"P{p_idx}"
        body = sec_match.group(2) if sec_match else para

        # Detect parent stem ending in ":" (e.g. "Every RE shall ensure that:")
        if body.rstrip().endswith(":") and len(body.split()) >= 3:
            pending_stem = body.rstrip(":").strip()
            filtered.append(FilteredUnit(p_idx, page_number, "PARENT_STEM_STITCHED", para))
            continue

        # Stitch sub-clauses "(a) ..." or "(i) ..." with pending parent stem
        is_subclause = bool(re.match(r"^\([a-zA-Z0-9]+\)", para.strip()))
        if pending_stem and is_subclause:
            clean_sub = re.sub(r"^(?:and|or)\s+", "", body.strip().rstrip(";"), flags=re.I)
            candidate_para = f"{pending_stem} {clean_sub}."
            if body.rstrip().endswith("."):
                pending_stem = ""
        else:
            if not is_subclause:
                pending_stem = ""
            candidate_para = body

        for s_idx, sent in enumerate(split_sentences(candidate_para), start=1):
            ok, reason = check_sentence_completeness(sent)
            if not ok:
                filtered.append(FilteredUnit(p_idx, page_number, reason, sent))
                continue
            idx = text.find(sent, offset)
            if idx == -1:
                idx = offset
            char_end = idx + len(sent)
            offset = char_end
            units.append(
                SentenceUnit(
                    paragraph_id=p_idx,
                    sentence_id=s_idx,
                    text=sent,
                    page_number=page_number,
                    section_ref=section_ref,
                    char_start=idx,
                    char_end=char_end,
                    source_hash=sha256_short(sent),
                )
            )
    return units, filtered


def segment_document(text: str, page_number: int = 1) -> List[SentenceUnit]:
    """Backwards-compatible segment_document returning accepted SentenceUnits."""
    units, _ = segment_document_with_gate(text, page_number=page_number)
    return units


class ParsedToken:
    def __init__(self, text: str, idx: int, pos_: str = "", dep_: str = "", lemma_: str = ""):
        self.text = text
        self.i = idx
        self.pos_ = pos_
        self.dep_ = dep_
        self.lemma_ = lemma_ or text.lower()
        self.children: List["ParsedToken"] = []

    def __repr__(self) -> str:
        return self.text


class ParsedDocument:
    def __init__(
        self,
        text: str,
        tokens: List[ParsedToken],
        units: List[SentenceUnit],
        filtered_units: List[FilteredUnit] | None = None,
        spacy_doc: Any = None,
    ):
        self.text = text
        self.tokens = tokens
        self.units = units
        self.filtered_units = filtered_units or []
        self.spacy_doc = spacy_doc

    def __iter__(self):
        return iter(self.spacy_doc) if self.spacy_doc is not None else iter(self.tokens)

    def __len__(self):
        return len(self.spacy_doc) if self.spacy_doc is not None else len(self.tokens)


def parse(text: str, use_spacy: bool = False) -> ParsedDocument:
    units, filtered = segment_document_with_gate(text)
    raw_words = re.findall(r"[A-Za-z0-9_-]+|[.,;:!?()]", text)
    tokens = [ParsedToken(w, i) for i, w in enumerate(raw_words)]
    spacy_doc = _get_spacy_nlp()(text) if use_spacy else None
    return ParsedDocument(text=text, tokens=tokens, units=units, filtered_units=filtered, spacy_doc=spacy_doc)


def connectors(doc: Any) -> List[str]:
    text = doc.text if hasattr(doc, "text") else str(doc)
    words = re.findall(r"[A-Za-z]+", text.lower())
    connector_set = set(CONNECTOR_WORDS)
    return [w.upper() for w in words if w in connector_set]
