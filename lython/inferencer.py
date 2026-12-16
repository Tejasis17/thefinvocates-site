"""
=========================================================
LYTHON INFERENCER v3.100 (Logical Closure Engine)
=========================================================

Applies deterministic inference rules from `rules/inference_rules.py`
over resolved relations and extracted Atoms until fixed point.
Never reads raw English; only reasons over Atoms and Relations.
"""

from __future__ import annotations

from typing import Any, Dict, List, Set, Tuple

from instruction import Instruction
from models import Atom
from normaliser import action_noun_token
from rules.inference_rules import RULES


def _signature(atom: Atom) -> Tuple[str, str, str, str, Tuple[int, ...]]:
    return (atom.subject, atom.verb, atom.object, atom.generated_by, tuple(atom.parents))


def infer_with_instructions(
    relations: List[Dict[str, Any]], atoms: List[Atom]
) -> Tuple[List[Atom], List[Instruction]]:
    """
    Run fixed-point deterministic inference over Atoms and resolved relations.
    Returns `(all_atoms, instructions)` with complete parent lineage.
    """
    inferred: List[Atom] = list(atoms)
    instructions: List[Instruction] = []
    seen: Set[Tuple[str, str, str, str, Tuple[int, ...]]] = {
        _signature(a) for a in inferred
    }
    next_id = (max((a.atom_id for a in inferred), default=0)) + 1

    def _emit(
        source_atoms: List[Atom],
        subject: str,
        verb: str,
        obj: str,
        rule_id: str,
        modality: str,
        negated: bool,
    ) -> bool:
        nonlocal next_id
        parents = [a.atom_id for a in source_atoms]
        anchor = source_atoms[0]
        candidate = Atom(
            atom_id=next_id,
            subject=subject,
            verb=verb,
            object=obj,
            derived=True,
            generated_by=rule_id,
            parents=parents,
            paragraph_id=anchor.paragraph_id,
            sentence_id=anchor.sentence_id,
            modality=modality,
            negated=negated,
            source_text=anchor.source_text,
            source_hash=anchor.source_hash,
        )
        sig = _signature(candidate)
        if sig in seen:
            return False
        seen.add(sig)
        inferred.append(candidate)
        instructions.append(Instruction(source_atoms=list(source_atoms), output_atom=candidate, rule=rule_id))
        next_id += 1
        return True

    # Fixed-point closure loop
    changed = True
    while changed:
        changed = False

        # 1. Relation-driven rules (IR_001 .. IR_004)
        for relation in relations:
            conn = str(relation.get("connector", "")).upper()
            left: Atom = relation["left"]
            right: Atom = relation["right"]

            if conn == RULES["IR_001"]["trigger"]:
                right_event = action_noun_token(right.verb, right.object)
                if _emit(
                    [left, right],
                    left.object,
                    RULES["IR_001"]["output"],
                    right_event,
                    "IR_001",
                    left.modality,
                    False,
                ):
                    changed = True

            elif conn == RULES["IR_002"]["trigger"]:
                right_event = action_noun_token(right.verb, right.object)
                if _emit(
                    [left, right],
                    left.object,
                    RULES["IR_002"]["output"],
                    right_event,
                    "IR_002",
                    left.modality,
                    False,
                ):
                    changed = True

            elif conn in RULES["IR_003"]["trigger"]:
                if _emit(
                    [right, left],
                    f"{right.verb}_{right.object}".replace(" ", "_"),
                    RULES["IR_003"]["output"],
                    f"{left.verb}_{left.object}".replace(" ", "_"),
                    "IR_003",
                    left.modality,
                    False,
                ):
                    changed = True

            elif conn in RULES["IR_004"]["trigger"]:
                if _emit(
                    [right, left],
                    f"{right.verb}_{right.object}".replace(" ", "_"),
                    RULES["IR_004"]["output"],
                    f"{left.verb}_{left.object}".replace(" ", "_"),
                    "IR_004",
                    "DECLARATIVE",
                    False,
                ):
                    changed = True

        # 2. Deontic polarity / mandate closure rules (IR_005, IR_006)
        snapshot = [a for a in inferred if not a.derived]
        for atom in snapshot:
            if atom.negated or atom.modality == "PROHIBITED":
                if _emit(
                    [atom],
                    atom.subject,
                    RULES["IR_005"]["output"],
                    action_noun_token(atom.verb, atom.object),
                    "IR_005",
                    "PROHIBITED",
                    True,
                ):
                    changed = True
            elif atom.modality == "MANDATORY":
                if _emit(
                    [atom],
                    atom.subject,
                    RULES["IR_006"]["output"],
                    action_noun_token(atom.verb, atom.object),
                    "IR_006",
                    "MANDATORY",
                    False,
                ):
                    changed = True

    return inferred, instructions


def infer(relations: List[Dict[str, Any]], atoms: List[Atom]) -> List[Atom]:
    """Backwards-compatible entry point returning `List[Atom]`."""
    inferred, _ = infer_with_instructions(relations, atoms)
    return inferred
