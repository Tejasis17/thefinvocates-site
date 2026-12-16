"""
=========================================================
LYTHON CHAIN BUILDER
=========================================================

Connects Atoms within each paragraph into ordered logical
Chains via shared subjects, object-to-subject continuity, or
derived parent lineage. Fails loudly with explicit
CHAIN BREAK diagnostics when atoms within a paragraph
cannot be connected.
"""

from __future__ import annotations

from typing import Dict, List

from models import Atom, Chain, ChainLink


def build_chains(atoms: List[Atom]) -> List[Chain]:
    """Construct paragraph-scoped Chains without crossing paragraph boundaries."""
    by_para: Dict[int, List[Atom]] = {}
    for atom in atoms:
        by_para.setdefault(atom.paragraph_id, []).append(atom)

    chains: List[Chain] = []
    for para_id in sorted(by_para.keys()):
        p_atoms = sorted(by_para[para_id], key=lambda a: a.atom_id)
        links: List[ChainLink] = []
        breaks: List[str] = []

        for i in range(len(p_atoms) - 1):
            a = p_atoms[i]
            b = p_atoms[i + 1]
            if a.object == b.subject:
                links.append(ChainLink(a.atom_id, b.atom_id, "OBJECT_TO_SUBJECT"))
            elif b.derived and a.atom_id in b.parents:
                links.append(ChainLink(a.atom_id, b.atom_id, "DERIVED_LINEAGE"))
            elif a.subject == b.subject:
                links.append(ChainLink(a.atom_id, b.atom_id, "SHARED_SUBJECT"))
            else:
                breaks.append(
                    f"CHAIN BREAK in P{para_id}: Atom {a.atom_id} ({a.subject} {a.verb} {a.object}) "
                    f"has no deterministic link to Atom {b.atom_id} ({b.subject} {b.verb} {b.object})"
                )

        chains.append(
            Chain(
                chain_id=f"CHAIN_P{para_id:03d}",
                paragraph_id=para_id,
                atom_ids=[a.atom_id for a in p_atoms],
                links=links,
                breaks=breaks,
            )
        )

    return chains
