"""
=========================================================
LYTHON NORMALISER
=========================================================

Standardises extracted subjects, verbs, and objects while
preserving legally material distinctions (modality, negation,
multiword legal phrases, and controlled verb lemmatisation).
"""

from __future__ import annotations

import re
from typing import Iterable, List, Tuple

NORMALIZER_RULES = {
    "RULE_001": "Remove duplicate subject if noun chunk equals subject",
    "RULE_002": "Strip leading articles (THE, A, AN) from noun phrases",
    "RULE_003": "Convert canonical IR terms to uppercase",
    "RULE_004": "Lemmatise verbs to simple present form without erasing modality or negation",
}

LEGAL_MULTIWORD_TERMS: Tuple[str, ...] = (
    "enhanced due diligence",
    "customer due diligence",
    "simplified due diligence",
    "politically exposed person",
    "politically exposed persons",
    "suspicious transaction report",
    "suspicious transaction reports",
    "cash transaction report",
    "financial intelligence unit",
    "know your customer",
    "beneficial owner",
    "beneficial ownership",
    "senior management",
    "high risk customer",
    "high-risk customer",
    "reliable independent source documents",
    "independent source documents",
    "anonymous account",
    "fictitious name",
    "transaction records",
    "account opening",
    "basic application forms",
    "risk categorization",
    "anti money laundering",
    "anti-money laundering",
    "reserve bank of india",
    "master direction",
)

_VERB_LEMMAS = {
    "opening": "OPEN",
    "opens": "OPEN",
    "opened": "OPEN",
    "conducting": "CONDUCT",
    "conducts": "CONDUCT",
    "conducted": "CONDUCT",
    "verifying": "VERIFY",
    "verifies": "VERIFY",
    "verified": "VERIFY",
    "maintaining": "MAINTAIN",
    "maintains": "MAINTAIN",
    "maintained": "MAINTAIN",
    "filing": "FILE",
    "files": "FILE",
    "filed": "FILE",
    "collecting": "COLLECT",
    "collects": "COLLECT",
    "collected": "COLLECT",
    "identifying": "IDENTIFY",
    "identifies": "IDENTIFY",
    "identified": "IDENTIFY",
    "reporting": "REPORT",
    "reports": "REPORT",
    "reported": "REPORT",
    "screening": "SCREEN",
    "screens": "SCREEN",
    "screened": "SCREEN",
    "retaining": "RETAIN",
    "retains": "RETAIN",
    "retained": "RETAIN",
    "preserving": "PRESERVE",
    "preserves": "PRESERVE",
    "preserved": "PRESERVE",
    "establishing": "ESTABLISH",
    "establishes": "ESTABLISH",
    "established": "ESTABLISH",
    "updating": "UPDATE",
    "updates": "UPDATE",
    "updated": "UPDATE",
    "monitoring": "MONITOR",
    "monitors": "MONITOR",
    "monitored": "MONITOR",
    "appears": "APPEAR",
    "appeared": "APPEAR",
    "appearing": "APPEAR",
    "requires": "REQUIRE",
    "required": "REQUIRE",
    "requiring": "REQUIRE",
    "prohibits": "PROHIBIT",
    "prohibited": "PROHIBIT",
    "permits": "PERMIT",
    "permitted": "PERMIT",
}

_STOP_PREFIXES = ("the ", "a ", "an ", "any ", "such ", "each ", "every ")


def normalize_phrase(phrase: str) -> str:
    """Apply RULE_002 and RULE_003 while preserving multiword legal expressions."""
    cleaned = re.sub(r"\s+", " ", phrase.strip(" ,.;:()[]{}\"'"))
    lowered = cleaned.lower()
    changed = True
    while changed:
        changed = False
        for prefix in _STOP_PREFIXES:
            if lowered.startswith(prefix):
                cleaned = cleaned[len(prefix) :].strip()
                lowered = cleaned.lower()
                changed = True
                break
    return cleaned.upper()


def normalize_verb(verb: str) -> str:
    """Normalise an English verb token into simple-present uppercase IR form."""
    token = re.sub(r"[^a-zA-Z_-]", "", verb).lower()
    if token in _VERB_LEMMAS:
        return _VERB_LEMMAS[token]
    if token.endswith("ies") and len(token) > 4:
        return (token[:-3] + "y").upper()
    if token.endswith("ing") and len(token) > 5:
        stem = token[:-3]
        if stem.endswith(("conduct", "open", "maintain", "collect", "verify", "report")):
            return stem.upper()
    if token.endswith("s") and not token.endswith("ss") and len(token) > 3:
        return token[:-1].upper()
    return token.upper()


def normalize(subject: str, chunks: Iterable[str]) -> List[str]:
    """
    Backwards-compatible normaliser entry point matching the recovered signature:
    `normalize(subject, chunks) -> List[str]`.
    Applies RULE_001 (dedup subject), RULE_002 (strip articles), RULE_003 (uppercase).
    """
    norm_subject = normalize_phrase(subject) if subject else ""
    results: List[str] = []
    for chunk in chunks:
        norm = normalize_phrase(chunk)
        if not norm:
            continue
        if norm_subject and norm == norm_subject:
            continue
        results.append(norm)
    return results


def action_noun_token(verb: str, obj: str) -> str:
    """Convert an action (e.g. OPEN + ACCOUNT) into canonical event symbol (ACCOUNT_OPENING)."""
    norm_obj = normalize_phrase(obj).replace(" ", "_")
    v = normalize_verb(verb)
    if v == "OPEN":
        return f"{norm_obj}_OPENING"
    if v.endswith("E") and len(v) > 3:
        gerund = v[:-1] + "ING"
    else:
        gerund = v + "ING"
    return f"{norm_obj}_{gerund}"
