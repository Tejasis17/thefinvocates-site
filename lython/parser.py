"""
=========================================================
LYTHON PARSER
=========================================================

Converts raw regulatory/draft English text into structured
sentence units, grammatical clauses, and explicit connector
tokens. Uses spaCy (`en_core_web_sm`) when available, and
provides a zero-dependency deterministic legal grammar
fallback so Lython runs identically in minimal environments.
"""

from __future__ import annotations

import hashlib
import re
from typing import Any, Dict, List, Optional, Tuple

from models import SentenceUnit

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

_SPACY_NLP = None
_SPACY_TRIED = False


def _get_spacy_nlp():
    """Load spaCy en_core_web_sm lazily if installed; otherwise return None."""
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
    """Return deterministic 16-char SHA-256 prefix for source provenance."""
    return hashlib.sha256(text.encode("utf-8")).hexdigest()[:16]


def split_paragraphs(text: str) -> List[str]:
    """Split document text into non-empty logical paragraphs."""
    normalized = text.replace("\r\n", "\n").replace("\r", "\n")
    raw_blocks = re.split(r"\n\s*\n+", normalized)
    paragraphs: List[str] = []
    for block in raw_blocks:
        lines = [ln.strip() for ln in block.split("\n") if ln.strip()]
        if not lines:
            continue
        # Preserve numbered sub-clauses on separate lines as distinct logical paragraphs
        current: List[str] = []
        for ln in lines:
            if re.match(r"^(?:\d+(?:\.\d+)*\.?|\([a-zA-Z0-9]+\)|[•\-*])\s+", ln) and current:
                paragraphs.append(" ".join(current))
                current = [ln]
            else:
                current.append(ln)
        if current:
            paragraphs.append(" ".join(current))
    return paragraphs


def split_sentences(paragraph: str) -> List[str]:
    """
    Deterministic legal sentence splitter that avoids breaking on
    abbreviations (Reg., Sec., e.g., Rs.), decimal numbers, or
    leading clause numbering such as '1.1' or '(a)'.
    """
    protected = paragraph
    placeholders: Dict[str, str] = {}

    # Protect leading section numbering like "1.1 " or "2. "
    def _protect_leading(match: re.Match) -> str:
        key = f"__LEAD_{len(placeholders)}__"
        placeholders[key] = match.group(0).replace(".", "__DOT__")
        return placeholders[key]

    protected = re.sub(r"^\s*(?:\d+(?:\.\d+)*\.?|\([a-zA-Z0-9]+\))(?=\s+)", _protect_leading, protected)

    # Protect abbreviations
    for abbr in _ABBREVIATIONS:
        if abbr in protected:
            safe = abbr.replace(".", "__DOT__")
            protected = protected.replace(abbr, safe)

    # Protect decimals / section refs like 14.2 or 3.1.2
    protected = re.sub(r"(?<=\d)\.(?=\d)", "__DOT__", protected)

    parts = re.split(r"(?<=[.!?])\s+(?=[A-Z0-9(\"])", protected)
    sentences: List[str] = []
    for p in parts:
        restored = p.replace("__DOT__", ".").strip()
        if restored:
            sentences.append(restored)
    return sentences


def segment_document(text: str, page_number: int = 1) -> List[SentenceUnit]:
    """Segment raw text into ordered SentenceUnits with paragraph/sentence IDs."""
    units: List[SentenceUnit] = []
    offset = 0
    paragraphs = split_paragraphs(text)
    for p_idx, para in enumerate(paragraphs, start=1):
        sec_match = re.match(r"^\s*((?:\d+(?:\.\d+)*\.?|\([a-zA-Z0-9]+\)))\s+(.*)$", para)
        section_ref = sec_match.group(1).rstrip(".") if sec_match else f"P{p_idx}"
        body = sec_match.group(2) if sec_match else para
        for s_idx, sent in enumerate(split_sentences(body), start=1):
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
    return units


class ParsedToken:
    """Lightweight token compatible with both spaCy Token attributes and pure-Python parsing."""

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
    """Unified parsed container supporting single sentences or multi-sentence texts."""

    def __init__(self, text: str, tokens: List[ParsedToken], units: List[SentenceUnit], spacy_doc: Any = None):
        self.text = text
        self.tokens = tokens
        self.units = units
        self.spacy_doc = spacy_doc

    def __iter__(self):
        if self.spacy_doc is not None:
            return iter(self.spacy_doc)
        return iter(self.tokens)

    def __len__(self):
        return len(self.spacy_doc) if self.spacy_doc is not None else len(self.tokens)


def parse(text: str, use_spacy: bool = False) -> ParsedDocument:
    """
    Parse raw legal English into a ParsedDocument.
    By default uses the deterministic zero-dependency tokenizer + SentenceUnits;
    if `use_spacy=True` and `en_core_web_sm` is installed, attaches `spacy_doc`.
    """
    units = segment_document(text)
    raw_words = re.findall(r"[A-Za-z0-9_-]+|[.,;:!?()]", text)
    tokens = [ParsedToken(w, i) for i, w in enumerate(raw_words)]
    spacy_doc = _get_spacy_nlp()(text) if use_spacy else None
    return ParsedDocument(text=text, tokens=tokens, units=units, spacy_doc=spacy_doc)


def connectors(doc: Any) -> List[str]:
    """Return uppercase legal connector words found in order in a parsed document or string."""
    text = doc.text if hasattr(doc, "text") else str(doc)
    words = re.findall(r"[A-Za-z]+", text.lower())
    connector_set = set(CONNECTOR_WORDS)
    found: List[str] = []
    for w in words:
        if w in connector_set:
            found.append(w.upper())
    return found
