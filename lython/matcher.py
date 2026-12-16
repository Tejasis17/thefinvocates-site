"""
=========================================================
LYTHON DETERMINISTIC MATCHER (Binary Samkhya Engine)
=========================================================

Compares compiled Regulatory Atoms against compiled Draft
Atoms deterministically. Produces Binary Samkhya categorical
classifications: MATCHED | PARTIAL | GAP | REVIEW.
"""

from __future__ import annotations

import re
from typing import Dict, List, Set, Tuple

from models import Atom, MappingResult

_MODALITY_RANK = {
    "PROHIBITED": 4,
    "MANDATORY": 3,
    "RECOMMENDED": 2,
    "PERMITTED": 1,
    "DECLARATIVE": 1,
}


def _tokens(text: str) -> Set[str]:
    return {t for t in re.findall(r"[A-Z0-9]+", text.upper()) if len(t) > 1}


def _object_overlap(reg_obj: str, pol_obj: str) -> float:
    a = _tokens(reg_obj)
    b = _tokens(pol_obj)
    if not a or not b:
        return 0.0
    if reg_obj == pol_obj:
        return 1.0
    inter = len(a & b)
    return inter / max(len(a), len(b))


def _format_atom(atom: Atom) -> str:
    neg = "NOT " if atom.negated else ""
    return f"[{atom.modality}] {atom.subject} -> {neg}{atom.verb} -> {atom.object}"


def _derived_precedence_for(reg_atom: Atom, all_reg_atoms: List[Atom]) -> List[Atom]:
    return [
        a
        for a in all_reg_atoms
        if a.derived and a.verb in ("PRECEDES", "FOLLOWS", "TRIGGERS", "EXEMPTS") and reg_atom.atom_id in a.parents
    ]


def match_ir(
    reg_source: str,
    reg_atoms: List[Atom],
    policy_source: str,
    policy_atoms: List[Atom],
) -> List[MappingResult]:
    """
    Compare every regulatory Atom deterministically against compiled draft Atoms.
    Returns one MappingResult per regulatory Atom (granularity invariant).
    """
    explicit_reg = [a for a in reg_atoms if not a.derived]
    explicit_pol = [a for a in policy_atoms if not a.derived]
    results: List[MappingResult] = []

    for r_idx, reg in enumerate(explicit_reg, start=1):
        rule_id = f"LYTH_{r_idx:03d}"
        candidates: List[Tuple[float, Atom]] = []

        for pol in explicit_pol:
            if reg.verb != pol.verb:
                continue
            ov = _object_overlap(reg.object, pol.object)
            if ov >= 0.5:
                candidates.append((ov, pol))

        candidates.sort(key=lambda item: (-item[0], item[1].atom_id))

        if not candidates:
            results.append(
                MappingResult(
                    rule_id=rule_id,
                    reg_source=reg_source,
                    reg_paragraph=reg.paragraph_id,
                    reg_sentence_id=reg.sentence_id,
                    reg_sentence=reg.source_text,
                    reg_atom_id=reg.atom_id,
                    reg_atom=_format_atom(reg),
                    policy_reference="NONE",
                    policy_sentence_id="",
                    policy_sentence="",
                    policy_atom_id="",
                    policy_atom="",
                    match_status="GAP",
                    match_explanation=(
                        f"LOUD_FAIL: No corresponding draft proposition found for "
                        f"{reg.subject} {reg.verb} {reg.object} ({reg.modality})."
                    ),
                    traceability=f"Reg P{reg.paragraph_id}.S{reg.sentence_id}#A{reg.atom_id} [{reg.source_hash}]",
                    review_required=True,
                    reg_modality=reg.modality,
                    missing_components=[f"Missing obligation: {reg.subject} {reg.verb} {reg.object}"],
                )
            )
            continue

        # Check ambiguous tie at top score with conflicting polarity/subjects
        if len(candidates) > 1 and candidates[0][0] == candidates[1][0]:
            top_a, top_b = candidates[0][1], candidates[1][1]
            if top_a.negated != top_b.negated or top_a.modality != top_b.modality:
                results.append(
                    MappingResult(
                        rule_id=rule_id,
                        reg_source=reg_source,
                        reg_paragraph=reg.paragraph_id,
                        reg_sentence_id=reg.sentence_id,
                        reg_sentence=reg.source_text,
                        reg_atom_id=reg.atom_id,
                        reg_atom=_format_atom(reg),
                        policy_reference=f"{policy_source}:P{top_a.paragraph_id},P{top_b.paragraph_id}",
                        policy_sentence_id=f"{top_a.sentence_id},{top_b.sentence_id}",
                        policy_sentence=top_a.source_text,
                        policy_atom_id=f"{top_a.atom_id},{top_b.atom_id}",
                        policy_atom=_format_atom(top_a),
                        match_status="REVIEW",
                        match_explanation=(
                            "FAIL_CLOSED: Multiple conflicting draft provisions matched with equal score."
                        ),
                        traceability=(
                            f"Reg P{reg.paragraph_id}.S{reg.sentence_id}#A{reg.atom_id} <-> "
                            f"Ambiguous Draft A{top_a.atom_id}, A{top_b.atom_id}"
                        ),
                        review_required=True,
                        reg_modality=reg.modality,
                        policy_modality=top_a.modality,
                    )
                )
                continue

        best_score, pol = candidates[0]
        issues: List[str] = []

        # 1. Negation / Polarity check (binary critical)
        if reg.negated != pol.negated:
            results.append(
                MappingResult(
                    rule_id=rule_id,
                    reg_source=reg_source,
                    reg_paragraph=reg.paragraph_id,
                    reg_sentence_id=reg.sentence_id,
                    reg_sentence=reg.source_text,
                    reg_atom_id=reg.atom_id,
                    reg_atom=_format_atom(reg),
                    policy_reference=f"{policy_source}:P{pol.paragraph_id}",
                    policy_sentence_id=str(pol.sentence_id),
                    policy_sentence=pol.source_text,
                    policy_atom_id=str(pol.atom_id),
                    policy_atom=_format_atom(pol),
                    match_status="REVIEW",
                    match_explanation=(
                        f"POLARITY_CONFLICT: Regulation negated={reg.negated} vs Draft negated={pol.negated}."
                    ),
                    traceability=(
                        f"Reg P{reg.paragraph_id}.S{reg.sentence_id}#A{reg.atom_id} <-> "
                        f"Draft P{pol.paragraph_id}.S{pol.sentence_id}#A{pol.atom_id}"
                    ),
                    review_required=True,
                    reg_modality=reg.modality,
                    policy_modality=pol.modality,
                    missing_components=["Polarity mismatch (prohibition vs permission/action)"],
                )
            )
            continue

        # 2. Subject check
        if reg.subject != pol.subject:
            issues.append(f"Actor mismatch: expected '{reg.subject}', found '{pol.subject}'")

        # 3. Modality strength check (e.g. SHALL/MUST vs MAY)
        if _MODALITY_RANK.get(pol.modality, 0) < _MODALITY_RANK.get(reg.modality, 0):
            issues.append(f"Modality weakened: regulation requires {reg.modality}, draft uses {pol.modality}")

        # 4. Object specificity check
        if best_score < 1.0:
            issues.append(f"Partial object scope: expected '{reg.object}', found '{pol.object}'")

        # 5. Derived temporal/conditional requirements (e.g. IR_001 PRECEDES)
        req_derived = _derived_precedence_for(reg, reg_atoms)
        for d_atom in req_derived:
            matched_derived = any(
                pa.derived
                and pa.verb == d_atom.verb
                and _object_overlap(d_atom.subject, pa.subject) >= 0.5
                and _object_overlap(d_atom.object, pa.object) >= 0.5
                for pa in policy_atoms
            )
            if not matched_derived:
                issues.append(
                    f"Missing derived constraint [{d_atom.generated_by}]: "
                    f"{d_atom.subject} {d_atom.verb} {d_atom.object}"
                )

        if issues:
            status = "PARTIAL"
            explanation = "PARTIAL_MATCH: " + "; ".join(issues)
            review_req = True
        else:
            status = "MATCHED"
            explanation = (
                f"CATEGORICAL_MATCH: Subject, verb ({reg.verb}), object ({reg.object}), "
                f"modality ({reg.modality}), and derived constraints satisfied."
            )
            review_req = False

        results.append(
            MappingResult(
                rule_id=rule_id,
                reg_source=reg_source,
                reg_paragraph=reg.paragraph_id,
                reg_sentence_id=reg.sentence_id,
                reg_sentence=reg.source_text,
                reg_atom_id=reg.atom_id,
                reg_atom=_format_atom(reg),
                policy_reference=f"{policy_source}:P{pol.paragraph_id}",
                policy_sentence_id=str(pol.sentence_id),
                policy_sentence=pol.source_text,
                policy_atom_id=str(pol.atom_id),
                policy_atom=_format_atom(pol),
                match_status=status,
                match_explanation=explanation,
                traceability=(
                    f"Reg P{reg.paragraph_id}.S{reg.sentence_id}#A{reg.atom_id} [{reg.source_hash}] <-> "
                    f"Draft P{pol.paragraph_id}.S{pol.sentence_id}#A{pol.atom_id} [{pol.source_hash}]"
                ),
                review_required=review_req,
                reg_modality=reg.modality,
                policy_modality=pol.modality,
                missing_components=issues,
            )
        )

    return results
