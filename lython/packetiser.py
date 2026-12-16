"""
=========================================================
LYTHON PACKETISER
=========================================================

Groups extracted and derived Atoms into minimal,
self-contained operational obligation Packets using
dependency closure over parent lineage.
"""

from __future__ import annotations

from typing import Dict, List, Set

from models import Atom, Packet


def packetise(atoms: List[Atom]) -> List[Packet]:
    """
    Build dependency-closed Packets per paragraph.
    Each explicit action atom forms a Packet containing itself
    and all transitive derived atoms that reference it as a parent.
    """
    if not atoms:
        return []

    by_id: Dict[int, Atom] = {a.atom_id: a for a in atoms}
    children_map: Dict[int, List[int]] = {}
    for atom in atoms:
        for pid in atom.parents:
            children_map.setdefault(pid, []).append(atom.atom_id)

    packets: List[Packet] = []
    explicit_atoms = [a for a in atoms if not a.derived]

    for idx, root in enumerate(explicit_atoms, start=1):
        closure: Set[int] = {root.atom_id}
        queue = [root.atom_id]
        while queue:
            cur = queue.pop(0)
            for child_id in children_map.get(cur, []):
                if child_id not in closure:
                    closure.add(child_id)
                    queue.append(child_id)
            for p_id in by_id[cur].parents:
                if p_id not in closure and p_id in by_id:
                    closure.add(p_id)
                    queue.append(p_id)

        ordered_ids = sorted(closure)
        packets.append(
            Packet(
                packet_id=f"PKT_{root.paragraph_id:03d}_{idx:03d}",
                paragraph_id=root.paragraph_id,
                atom_ids=ordered_ids,
                primary_atom_id=root.atom_id,
                summary=f"[{root.modality}] {root.subject} {root.verb} {root.object}",
            )
        )

    return packets
