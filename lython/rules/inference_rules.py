"""
=========================================================
LYTHON INFERENCE RULE BOOK
=========================================================

Every deterministic inference rule in Lython lives here.
The inferencer reads this registry and never hardcodes
domain-specific legal logic outside documented rules.
"""

from __future__ import annotations

from typing import Any, Dict

RULES: Dict[str, Dict[str, Any]] = {
    "IR_001": {
        "id": "IR_001",
        "version": "1.0",
        "name": "Temporal Precedence",
        "trigger": "BEFORE",
        "output": "PRECEDES",
        "description": (
            "When two extracted actions in the same sentence or clause are linked "
            "by BEFORE, the left action's object must precede the right action."
        ),
        "preconditions": ["relation.connector == 'BEFORE'", "left is Atom", "right is Atom"],
        "limitations": ["Assumes left clause expresses the prerequisite action before 'before'."],
    },
    "IR_002": {
        "id": "IR_002",
        "version": "1.0",
        "name": "Sequential Follow-On",
        "trigger": "AFTER",
        "output": "FOLLOWS",
        "description": (
            "When two extracted actions are linked by AFTER, the left action follows "
            "the right action."
        ),
        "preconditions": ["relation.connector == 'AFTER'", "left is Atom", "right is Atom"],
        "limitations": ["Does not resolve multi-sentence temporal references without anaphora."],
    },
    "IR_003": {
        "id": "IR_003",
        "version": "1.0",
        "name": "Conditional Trigger",
        "trigger": ("IF", "WHEN", "WHERE", "PROVIDED"),
        "output": "TRIGGERS",
        "description": (
            "When a conditional connector links a condition action and a main obligation, "
            "the condition triggers the obligation."
        ),
        "preconditions": ["relation.connector in ('IF','WHEN','WHERE','PROVIDED')"],
        "limitations": ["Compound nested boolean trees require manual verification."],
    },
    "IR_004": {
        "id": "IR_004",
        "version": "1.0",
        "name": "Statutory Exception",
        "trigger": ("UNLESS", "EXCEPT"),
        "output": "EXEMPTS",
        "description": (
            "When UNLESS or EXCEPT links an exception clause to a primary action, "
            "the exception exempts or carves out the primary obligation."
        ),
        "preconditions": ["relation.connector in ('UNLESS','EXCEPT')"],
        "limitations": ["Carve-out scope is scoped to the sentence unit."],
    },
    "IR_005": {
        "id": "IR_005",
        "version": "1.0",
        "name": "Statutory Prohibition",
        "trigger": "NEGATED_OBLIGATION",
        "output": "PROHIBITS",
        "description": (
            "An explicit negated obligation (shall not / may not / must not) derives "
            "a canonical prohibition atom."
        ),
        "preconditions": ["atom.negated is True", "atom.modality in ('PROHIBITED','MANDATORY','PERMITTED')"],
        "limitations": ["Double negation requires human review."],
    },
    "IR_006": {
        "id": "IR_006",
        "version": "1.0",
        "name": "Statutory Mandate",
        "trigger": "MANDATORY_OBLIGATION",
        "output": "OBLIGATES",
        "description": (
            "An explicit affirmative mandatory atom (shall / must) derives an explicit "
            "obligation marker for categorical modality verification."
        ),
        "preconditions": ["atom.negated is False", "atom.modality == 'MANDATORY'"],
        "limitations": ["Directory vs mandatory statutory interpretation remains human-reviewed."],
    },
}
