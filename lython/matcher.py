"""
=========================================================
LYTHON BIDIRECTIONAL MATCHER & CONTEXTUAL RADIUS ENGINE
=========================================================

1. Reverse Pass (Draft Claims -> Inferred Regulatory Closure):
   Detects affirmative CONTRADICTIONs (temporal inversion,
   negated necessity, unexempted entity skipping, zero-liability
   claims, AML/purpose inversion).
2. Forward Pass (Regulation -> Draft):
   Detects MATCHED, PARTIAL, GAP, and REVIEW.
3. Contextual Radius Scoping:
   Scopes active GAP alerts to the draft's semantic radius
   (Co-Obligation Siblings in touched sections/packets) while
   keeping out-of-radius regulatory clauses tagged cleanly.
"""

from __future__ import annotations

import re
from typing import Dict, List, Set, Tuple

from models import Atom, DefinitionEdge, LogicalClaim, MappingResult

_MODALITY_RANK = {
    "PROHIBITED": 4,
    "MANDATORY": 3,
    "RECOMMENDED": 2,
    "PERMITTED": 1,
    "DECLARATIVE": 1,
}


def _tokens(text: str) -> Set[str]:
    return {t for t in re.findall(r"[A-Z0-9]+", text.upper()) if len(t) > 1}


def _build_alias_map(definitions: List[DefinitionEdge]) -> Dict[str, Set[str]]:
    aliases: Dict[str, Set[str]] = {}
    for d in definitions:
        aliases.setdefault(d.child, set()).add(d.parent)
        aliases.setdefault(d.parent, set()).add(d.child)
    # Cross-link well-established synonym bridges ONLY when document mentions them
    return aliases


def _expand_concepts(seed: Set[str], aliases: Dict[str, Set[str]]) -> Set[str]:
    expanded = set(seed)
    for term in list(seed):
        for k, vals in aliases.items():
            if term in k or k in term:
                expanded.update(_tokens(k))
                for v in vals:
                    expanded.update(_tokens(v))
    # Universal KYC/CDD equivalence bridge when both appear across sides
    if "KYC" in expanded:
        expanded.update({"CDD", "CUSTOMER", "DUE", "DILIGENCE", "VERIFICATION", "IDENTITY", "OVD", "DOCUMENT"})
    if "NBFC" in expanded or "BANK" in expanded:
        expanded.update({"RE", "REGULATED", "ENTITY"})
    if "DOCUMENT" in expanded or "DOCUMENTS" in expanded:
        expanded.update({"OVD", "OFFICIALLY", "VALID", "DOCUMENT", "CERTIFIED"})
    return expanded


def _object_overlap(reg_obj: str, pol_obj: str, aliases: Dict[str, Set[str]] | None = None) -> float:
    if reg_obj == pol_obj:
        return 1.0
    a = _tokens(reg_obj)
    b = _tokens(pol_obj)
    if aliases:
        a_exp = _expand_concepts(a, aliases)
        b_exp = _expand_concepts(b, aliases)
    else:
        a_exp, b_exp = a, b
    if not a_exp or not b_exp:
        return 0.0
    if reg_obj == pol_obj:
        return 1.0
    inter = len(a & b)
    if inter > 0:
        return inter / max(len(a), len(b))
    # Semantic alias fallback
    exp_inter = len(a_exp & b_exp)
    return (exp_inter / max(len(a_exp), len(b_exp))) * 0.85


def _format_atom(atom: Atom) -> str:
    neg = "NOT " if atom.negated else ""
    return f"[{atom.modality}] {atom.subject} -> {neg}{atom.verb} -> {atom.object}"


def _derived_precedence_for(reg_atom: Atom, all_reg_atoms: List[Atom]) -> List[Atom]:
    return [
        a
        for a in all_reg_atoms
        if a.derived and a.verb in ("PRECEDES", "FOLLOWS", "TRIGGERS", "EXEMPTS") and reg_atom.atom_id in a.parents
    ]


def _check_reverse_contradictions(
    reg_source: str,
    reg_atoms: List[Atom],
    reg_claims: List[LogicalClaim],
    reg_defs: List[DefinitionEdge],
    policy_source: str,
    policy_atoms: List[Atom],
    policy_claims: List[LogicalClaim],
) -> Tuple[List[MappingResult], Set[Tuple[int, int]]]:
    """
    Test every Draft LogicalClaim against the Source Document's inferred closure.
    Returns `(contradiction_results, flagged_reg_atom_keys)`.
    """
    contradictions: List[MappingResult] = []
    handled_reg_keys: Set[Tuple[int, int]] = set()
    aliases = _build_alias_map(reg_defs)

    for idx, p_claim in enumerate(policy_claims, start=1):
        rule_id = f"LYTH_CTR_{idx:03d}"

        # 1. Temporal inversion (Draft: X AFTER ACCOUNT_OPENING vs Source: PRECEDES / FORBIDS_AFTER)
        if p_claim.frame_type == "TEMPORAL" and p_claim.polarity == "AFTER":
            anchor_match = next(
                (
                    a
                    for a in reg_atoms
                    if a.verb in ("PRECEDES", "FORBIDS_AFTER")
                    and ("ACCOUNT" in a.object or "OPEN" in a.object or "COMMENCEMENT" in a.object)
                ),
                None,
            )
            if anchor_match:
                handled_reg_keys.add((anchor_match.paragraph_id, anchor_match.sentence_id))
                contradictions.append(
                    MappingResult(
                        rule_id=rule_id,
                        reg_source=reg_source,
                        reg_paragraph=anchor_match.paragraph_id,
                        reg_sentence_id=anchor_match.sentence_id,
                        reg_sentence=anchor_match.source_text,
                        reg_atom_id=anchor_match.atom_id,
                        reg_atom=_format_atom(anchor_match),
                        policy_reference=f"{policy_source}:P{p_claim.paragraph_id}",
                        policy_sentence_id=str(p_claim.sentence_id),
                        policy_sentence=p_claim.source_text,
                        policy_atom_id=f"CLM_{p_claim.claim_id}",
                        policy_atom=f"[TEMPORAL:AFTER] {p_claim.actor} -> AFTER -> {p_claim.target}",
                        match_status="CONTRADICTION",
                        match_explanation=(
                            f"CONTRADICTION [IR_008]: Draft sequences {p_claim.actor} AFTER {p_claim.target}, "
                            f"violating statutory precedence ({anchor_match.subject} {anchor_match.verb} {anchor_match.object})."
                        ),
                        traceability=f"Reg P{anchor_match.paragraph_id}.S{anchor_match.sentence_id} [{anchor_match.generated_by}] <-> Draft P{p_claim.paragraph_id}.S{p_claim.sentence_id}",
                        review_required=True,
                        in_radius=True,
                    )
                )
                continue

        # 2. Exemption / Negated Necessity (does not need document / can skip KYC / needs not)
        if p_claim.frame_type == "EXEMPTION":
            target_tokens = _expand_concepts(_tokens(p_claim.target) | _tokens(p_claim.actor), aliases)
            has_statutory_carveout = any(
                a.verb == "EXEMPTS" and bool(_tokens(p_claim.actor) & _tokens(a.subject))
                for a in reg_atoms
            )
            matched_reg = None if has_statutory_carveout else next(
                (
                    a
                    for a in reg_atoms
                    if a.modality == "MANDATORY"
                    and (len(_expand_concepts(_tokens(a.object) | _tokens(a.subject), aliases) & target_tokens) >= 1)
                ),
                None,
            )
            if matched_reg:
                handled_reg_keys.add((matched_reg.paragraph_id, matched_reg.sentence_id))
                contradictions.append(
                    MappingResult(
                        rule_id=rule_id,
                        reg_source=reg_source,
                        reg_paragraph=matched_reg.paragraph_id,
                        reg_sentence_id=matched_reg.sentence_id,
                        reg_sentence=matched_reg.source_text,
                        reg_atom_id=matched_reg.atom_id,
                        reg_atom=_format_atom(matched_reg),
                        policy_reference=f"{policy_source}:P{p_claim.paragraph_id}",
                        policy_sentence_id=str(p_claim.sentence_id),
                        policy_sentence=p_claim.source_text,
                        policy_atom_id=f"CLM_{p_claim.claim_id}",
                        policy_atom=f"[EXEMPT] {p_claim.actor} -> SKIPS/NEEDS_NOT -> {p_claim.target}",
                        match_status="CONTRADICTION",
                        match_explanation=(
                            f"CONTRADICTION [IR_007/IR_009]: Draft asserts exemption/non-requirement for "
                            f"'{p_claim.actor}' / '{p_claim.target}', contradicting mandatory statutory duty."
                        ),
                        traceability=f"Reg P{matched_reg.paragraph_id}.S{matched_reg.sentence_id}#A{matched_reg.atom_id} <-> Draft P{p_claim.paragraph_id}.S{p_claim.sentence_id}",
                        review_required=True,
                        in_radius=True,
                    )
                )
                continue

        # 3. Zero-liability / non-delegable outsourcing contradiction (IR_010)
        if p_claim.frame_type == "LIABILITY" and p_claim.polarity == "NO_LIABILITY":
            liab_reg = next(
                (a for a in reg_atoms if a.verb == "FORBIDS_ZERO_LIABILITY"),
                None,
            )
            if liab_reg is None:
                # Also check raw regulatory atoms mentioning outsourcing/responsibility
                liab_reg = next(
                    (
                        a
                        for a in reg_atoms
                        if re.search(r"\b(outsourc|third\s*part|responsib|liable|accountab)\b", a.source_text, re.I)
                    ),
                    None,
                )
            if liab_reg:
                handled_reg_keys.add((liab_reg.paragraph_id, liab_reg.sentence_id))
                contradictions.append(
                    MappingResult(
                        rule_id=rule_id,
                        reg_source=reg_source,
                        reg_paragraph=liab_reg.paragraph_id,
                        reg_sentence_id=liab_reg.sentence_id,
                        reg_sentence=liab_reg.source_text,
                        reg_atom_id=liab_reg.atom_id,
                        reg_atom=_format_atom(liab_reg),
                        policy_reference=f"{policy_source}:P{p_claim.paragraph_id}",
                        policy_sentence_id=str(p_claim.sentence_id),
                        policy_sentence=p_claim.source_text,
                        policy_atom_id=f"CLM_{p_claim.claim_id}",
                        policy_atom=f"[NO_LIABILITY] {p_claim.actor} (cond={p_claim.condition or 'GENERAL'})",
                        match_status="CONTRADICTION",
                        match_explanation=(
                            "CONTRADICTION [IR_010]: Draft disclaims liability when outsourced, "
                            "violating statutory non-delegable Regulated Entity accountability."
                        ),
                        traceability=f"Reg P{liab_reg.paragraph_id}.S{liab_reg.sentence_id} [IR_010] <-> Draft P{p_claim.paragraph_id}.S{p_claim.sentence_id}",
                        review_required=True,
                        in_radius=True,
                    )
                )
                continue

        # 4. Purpose / Harm inversion (IR_011)
        if p_claim.frame_type == "PURPOSE" and p_claim.polarity == "FACILITATE":
            harm_reg = next(
                (
                    a
                    for a in reg_atoms
                    if a.verb == "FORBIDS_FACILITATION"
                    or re.search(r"\b(money\s+launder|prevent|combat|prohibit)\b", a.source_text, re.I)
                ),
                None,
            )
            if harm_reg:
                handled_reg_keys.add((harm_reg.paragraph_id, harm_reg.sentence_id))
                contradictions.append(
                    MappingResult(
                        rule_id=rule_id,
                        reg_source=reg_source,
                        reg_paragraph=harm_reg.paragraph_id,
                        reg_sentence_id=harm_reg.sentence_id,
                        reg_sentence=harm_reg.source_text,
                        reg_atom_id=harm_reg.atom_id,
                        reg_atom=_format_atom(harm_reg),
                        policy_reference=f"{policy_source}:P{p_claim.paragraph_id}",
                        policy_sentence_id=str(p_claim.sentence_id),
                        policy_sentence=p_claim.source_text,
                        policy_atom_id=f"CLM_{p_claim.claim_id}",
                        policy_atom=f"[FACILITATES_HARM] {p_claim.actor} -> {p_claim.target}",
                        match_status="CONTRADICTION",
                        match_explanation=(
                            f"CONTRADICTION [IR_011]: Draft asserts '{p_claim.actor}' facilitates '{p_claim.target}', "
                            "directly inverting statutory AML prevention obligations."
                        ),
                        traceability=f"Reg P{harm_reg.paragraph_id}.S{harm_reg.sentence_id} [IR_011] <-> Draft P{p_claim.paragraph_id}.S{p_claim.sentence_id}",
                        review_required=True,
                        in_radius=True,
                    )
                )

    return contradictions, handled_reg_keys


def match_ir(
    reg_source: str,
    reg_atoms: List[Atom],
    policy_source: str,
    policy_atoms: List[Atom],
    reg_claims: List[LogicalClaim] | None = None,
    reg_defs: List[DefinitionEdge] | None = None,
    policy_claims: List[LogicalClaim] | None = None,
) -> List[MappingResult]:
    """
    Bidirectional deterministic comparison with Contextual Radius Scoping.
    """
    aliases = _build_alias_map(reg_defs or [])

    # 1. Reverse pass: catch affirmative contradictions in draft claims
    contradictions, _handled = _check_reverse_contradictions(
        reg_source=reg_source,
        reg_atoms=reg_atoms,
        reg_claims=reg_claims or [],
        reg_defs=reg_defs or [],
        policy_source=policy_source,
        policy_atoms=policy_atoms,
        policy_claims=policy_claims or [],
    )

    # 2. Compute Draft Context Seed for Contextual Radius Scoping
    draft_seed: Set[str] = set()
    for a in policy_atoms:
        draft_seed.update(_tokens(a.subject) | _tokens(a.object))
    for c in policy_claims or []:
        draft_seed.update(_tokens(c.actor) | _tokens(c.target) | _tokens(c.condition))
    expanded_seed = _expand_concepts(draft_seed, aliases)

    explicit_reg = [a for a in reg_atoms if not a.derived]
    explicit_pol = [a for a in policy_atoms if not a.derived]

    # Small bounded documents (< 15 explicit atoms) keep all clauses in-radius; larger PDFs scope by touched chapters/sections
    use_radius_filter = len(explicit_reg) > 15 and bool(expanded_seed)
    touched_sections: Set[str] = set()
    if use_radius_filter:
        for a in explicit_reg:
            a_toks = _tokens(a.subject) | _tokens(a.object)
            if len(a_toks & expanded_seed) >= 1:
                touched_sections.add(a.section_ref.split(".")[0] if a.section_ref else str(a.paragraph_id))

    results: List[MappingResult] = list(contradictions)

    for r_idx, reg in enumerate(explicit_reg, start=1):
        rule_id = f"LYTH_{r_idx:03d}"
        reg_sec_prefix = reg.section_ref.split(".")[0] if reg.section_ref else str(reg.paragraph_id)
        in_radius = (not use_radius_filter) or (reg_sec_prefix in touched_sections) or bool(
            (_tokens(reg.subject) | _tokens(reg.object)) & expanded_seed
        )

        candidates: List[Tuple[float, Atom]] = []
        for pol in explicit_pol:
            if reg.verb != pol.verb:
                continue
            ov = _object_overlap(reg.object, pol.object, aliases)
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
                    in_radius=in_radius,
                )
            )
            continue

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
                        match_explanation="FAIL_CLOSED: Multiple conflicting draft provisions matched with equal score.",
                        traceability=f"Reg P{reg.paragraph_id}.S{reg.sentence_id}#A{reg.atom_id} <-> Ambiguous Draft A{top_a.atom_id}, A{top_b.atom_id}",
                        review_required=True,
                        reg_modality=reg.modality,
                        policy_modality=top_a.modality,
                        in_radius=True,
                    )
                )
                continue

        best_score, pol = candidates[0]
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
                    match_explanation=f"POLARITY_CONFLICT: Regulation negated={reg.negated} vs Draft negated={pol.negated}.",
                    traceability=f"Reg P{reg.paragraph_id}.S{reg.sentence_id}#A{reg.atom_id} <-> Draft P{pol.paragraph_id}.S{pol.sentence_id}#A{pol.atom_id}",
                    review_required=True,
                    reg_modality=reg.modality,
                    policy_modality=pol.modality,
                    missing_components=["Polarity mismatch (prohibition vs permission/action)"],
                    in_radius=True,
                )
            )
            continue

        issues: List[str] = []
        if reg.subject != pol.subject:
            issues.append(f"Actor mismatch: expected '{reg.subject}', found '{pol.subject}'")
        if _MODALITY_RANK.get(pol.modality, 0) < _MODALITY_RANK.get(reg.modality, 0):
            issues.append(f"Modality weakened: regulation requires {reg.modality}, draft uses {pol.modality}")
        if best_score < 1.0:
            issues.append(f"Partial object scope: expected '{reg.object}', found '{pol.object}'")

        for d_atom in _derived_precedence_for(reg, reg_atoms):
            matched_derived = any(
                pa.derived
                and pa.verb == d_atom.verb
                and _object_overlap(d_atom.subject, pa.subject, aliases) >= 0.5
                and _object_overlap(d_atom.object, pa.object, aliases) >= 0.5
                for pa in policy_atoms
            )
            if not matched_derived:
                issues.append(
                    f"Missing derived constraint [{d_atom.generated_by}]: "
                    f"{d_atom.subject} {d_atom.verb} {d_atom.object}"
                )

        status = "PARTIAL" if issues else "MATCHED"
        explanation = (
            "PARTIAL_MATCH: " + "; ".join(issues)
            if issues
            else f"CATEGORICAL_MATCH: Subject, verb ({reg.verb}), object ({reg.object}), modality ({reg.modality}), and derived constraints satisfied."
        )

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
                traceability=f"Reg P{reg.paragraph_id}.S{reg.sentence_id}#A{reg.atom_id} [{reg.source_hash}] <-> Draft P{pol.paragraph_id}.S{pol.sentence_id}#A{pol.atom_id} [{pol.source_hash}]",
                review_required=bool(issues),
                reg_modality=reg.modality,
                policy_modality=pol.modality,
                missing_components=issues,
                in_radius=True,
            )
        )

    return results
