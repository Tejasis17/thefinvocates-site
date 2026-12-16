"""
=========================================================
LYTHON INFERENCER v3.200 (Full Logical Closure Engine)
=========================================================

Applies deterministic inference rules IR_001 .. IR_011 over:
- Explicit extracted Atoms
- Resolved connector relations
- Document-local ontology (`DefinitionEdge`)
- Structured LogicalClaims (`TEMPORAL`, `LIABILITY`, `PURPOSE`)
"""

from __future__ import annotations

from typing import Any, Dict, List, Set, Tuple

from instruction import Instruction
from models import Atom, DefinitionEdge, LogicalClaim
from normaliser import action_noun_token
from rules.inference_rules import RULES


def _signature(atom: Atom) -> Tuple[str, str, str, str, Tuple[int, ...]]:
    return (atom.subject, atom.verb, atom.object, atom.generated_by, tuple(atom.parents))


def infer_with_instructions(
    relations: List[Dict[str, Any]],
    atoms: List[Atom],
    claims: List[LogicalClaim] | None = None,
    definitions: List[DefinitionEdge] | None = None,
) -> Tuple[List[Atom], List[Instruction]]:
    inferred: List[Atom] = list(atoms)
    instructions: List[Instruction] = []
    seen: Set[Tuple[str, str, str, str, Tuple[int, ...]]] = {_signature(a) for a in inferred}
    next_id = (max((a.atom_id for a in inferred), default=0)) + 1

    def _emit(
        source_atoms: List[Atom],
        subject: str,
        verb: str,
        obj: str,
        rule_id: str,
        modality: str,
        negated: bool,
        anchor_atom: Atom | None = None,
    ) -> bool:
        nonlocal next_id
        parents = [a.atom_id for a in source_atoms]
        anchor = anchor_atom or source_atoms[0]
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
            section_ref=anchor.section_ref,
            modality=modality,
            negated=negated,
            source_text=anchor.source_text,
            source_hash=anchor.source_hash,
            frame_type="DERIVED",
        )
        sig = _signature(candidate)
        if sig in seen:
            return False
        seen.add(sig)
        inferred.append(candidate)
        if source_atoms:
            instructions.append(Instruction(source_atoms=list(source_atoms), output_atom=candidate, rule=rule_id))
        next_id += 1
        return True

    changed = True
    while changed:
        changed = False
        for relation in relations:
            conn = str(relation.get("connector", "")).upper()
            left: Atom = relation["left"]
            right: Atom = relation["right"]

            if conn == RULES["IR_001"]["trigger"]:
                if _emit([left, right], left.object, "PRECEDES", action_noun_token(right.verb, right.object), "IR_001", left.modality, False):
                    changed = True
            elif conn == RULES["IR_002"]["trigger"]:
                if _emit([left, right], left.object, "FOLLOWS", action_noun_token(right.verb, right.object), "IR_002", left.modality, False):
                    changed = True
            elif conn in RULES["IR_003"]["trigger"]:
                if _emit([right, left], f"{right.verb}_{right.object}".replace(" ", "_"), "TRIGGERS", f"{left.verb}_{left.object}".replace(" ", "_"), "IR_003", left.modality, False):
                    changed = True
            elif conn in RULES["IR_004"]["trigger"]:
                if _emit([right, left], f"{right.verb}_{right.object}".replace(" ", "_"), "EXEMPTS", f"{left.verb}_{left.object}".replace(" ", "_"), "IR_004", "DECLARATIVE", False):
                    changed = True

        for atom in [a for a in inferred if not a.derived]:
            if atom.negated or atom.modality == "PROHIBITED":
                if _emit([atom], atom.subject, "PROHIBITS", action_noun_token(atom.verb, atom.object), "IR_005", "PROHIBITED", True):
                    changed = True
            elif atom.modality == "MANDATORY":
                if _emit([atom], atom.subject, "OBLIGATES", action_noun_token(atom.verb, atom.object), "IR_006", "MANDATORY", False):
                    changed = True
                if _emit([atom], atom.subject, "FORBIDS_NEGATED_NEED", atom.object, "IR_009", "PROHIBITED", True):
                    changed = True

        # IR_008: Temporal antisymmetry (PRECEDES -> FORBIDS_AFTER)
        for atom in [a for a in inferred if a.verb == "PRECEDES"]:
            if _emit([atom], atom.subject, "FORBIDS_AFTER", atom.object, "IR_008", "PROHIBITED", True):
                changed = True

        # IR_007: Taxonomy inheritance over IS_A edges
        if definitions:
            is_a_edges = [d for d in definitions if d.relation == "IS_A"]
            for atom in [a for a in inferred if not a.derived and a.modality == "MANDATORY"]:
                for edge in is_a_edges:
                    if edge.parent in atom.subject or atom.subject in edge.parent:
                        if _emit([atom], edge.child, "FORBIDS_EXEMPTION", atom.object, "IR_007", "PROHIBITED", True):
                            changed = True

    # Claims-driven logical inferences (IR_008, IR_010, IR_011) with guaranteed parent lineage
    for cl in claims or []:
        sent_parents = [
            a
            for a in inferred
            if not a.derived
            and a.paragraph_id == cl.paragraph_id
            and a.sentence_id == cl.sentence_id
        ]
        if not sent_parents:
            anchor_explicit = Atom(
                atom_id=next_id,
                subject=cl.actor,
                verb=cl.predicate,
                object=cl.target,
                derived=False,
                generated_by="CLAIM_EXTRACTOR",
                parents=[],
                paragraph_id=cl.paragraph_id,
                sentence_id=cl.sentence_id,
                section_ref=cl.section_ref,
                modality=cl.modality,
                negated=(cl.polarity in ("NO_LIABILITY", "EXEMPT")),
                source_text=cl.source_text,
                source_hash=cl.source_hash,
                frame_type=cl.frame_type,
            )
            if _signature(anchor_explicit) not in seen:
                seen.add(_signature(anchor_explicit))
                inferred.append(anchor_explicit)
                next_id += 1
                sent_parents = [anchor_explicit]
            else:
                sent_parents = [
                    a
                    for a in inferred
                    if not a.derived and a.paragraph_id == cl.paragraph_id and a.sentence_id == cl.sentence_id
                ]

        if cl.frame_type == "TEMPORAL" and cl.polarity == "BEFORE":
            _emit(sent_parents, cl.actor, "FORBIDS_AFTER", cl.target, "IR_008", "PROHIBITED", True)
        elif cl.frame_type == "LIABILITY" and cl.polarity == "LIABLE":
            _emit(sent_parents, cl.actor, "FORBIDS_ZERO_LIABILITY", cl.condition or "OUTSOURCED", "IR_010", "PROHIBITED", True)
        elif cl.frame_type == "PURPOSE" and cl.polarity == "PREVENT":
            _emit(sent_parents, cl.actor, "FORBIDS_FACILITATION", cl.target, "IR_011", "PROHIBITED", True)

    return inferred, instructions


def infer(relations: List[Dict[str, Any]], atoms: List[Atom]) -> List[Atom]:
    inferred, _ = infer_with_instructions(relations, atoms)
    return inferred
