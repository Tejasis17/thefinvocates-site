"""
=========================================================
LYTHON RELATION RESOLVER v2.000
=========================================================

Discovers which extracted Atoms are structurally linked by
legal connector words within the same sentence unit.
Performs NO inference — only relationship discovery.
"""

from __future__ import annotations

import re
from typing import Any, Dict, List, Tuple

from models import Atom
from parser import CONNECTOR_WORDS, parse


def resolve(doc: Any, atoms: List[Atom]) -> List[Dict[str, Any]]:
    """
    Match connector tokens against sentence-scoped Atoms to produce
    structured relation dicts: {"connector": str, "left": Atom, "right": Atom}.
    """
    if isinstance(doc, str):
        doc = parse(doc)

    if len(atoms) < 2:
        return []

    # Group atoms by (paragraph_id, sentence_id) so relations never cross sentences arbitrarily
    grouped: Dict[Tuple[int, int], List[Atom]] = {}
    for atom in atoms:
        grouped.setdefault((atom.paragraph_id, atom.sentence_id), []).append(atom)

    relations: List[Dict[str, Any]] = []
    connector_pattern = re.compile(
        r"\b(" + "|".join(CONNECTOR_WORDS) + r")\b", flags=re.IGNORECASE
    )

    units_by_key = {
        (u.paragraph_id, u.sentence_id): u.text for u in getattr(doc, "units", [])
    }

    for key, sent_atoms in grouped.items():
        if len(sent_atoms) < 2:
            continue
        sent_text = units_by_key.get(key) or sent_atoms[0].source_text
        found_connectors = [m.group(1).upper() for m in connector_pattern.finditer(sent_text)]
        if not found_connectors:
            continue

        for idx, conn in enumerate(found_connectors):
            left_idx = min(idx, len(sent_atoms) - 2)
            right_idx = left_idx + 1
            relations.append(
                {
                    "connector": conn,
                    "left": sent_atoms[left_idx],
                    "right": sent_atoms[right_idx],
                }
            )

    return relations
