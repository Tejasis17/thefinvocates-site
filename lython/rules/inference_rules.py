"""
=========================================================
LYTHON INFERENCE RULE BOOK (v0.2)
=========================================================

Every deterministic inference rule in Lython lives here.
The inferencer reads this registry and never hardcodes
statute-specific legal facts.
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
        "description": "Two actions linked by BEFORE entail left object precedes right action.",
        "preconditions": ["relation.connector == 'BEFORE'", "left is Atom", "right is Atom"],
    },
    "IR_002": {
        "id": "IR_002",
        "version": "1.0",
        "name": "Sequential Follow-On",
        "trigger": "AFTER",
        "output": "FOLLOWS",
        "description": "Two actions linked by AFTER entail left object follows right action.",
        "preconditions": ["relation.connector == 'AFTER'", "left is Atom", "right is Atom"],
    },
    "IR_003": {
        "id": "IR_003",
        "version": "1.0",
        "name": "Conditional Trigger",
        "trigger": ("IF", "WHEN", "WHERE", "PROVIDED"),
        "output": "TRIGGERS",
        "description": "Conditional connector entails condition triggers obligation.",
        "preconditions": ["relation.connector in ('IF','WHEN','WHERE','PROVIDED')"],
    },
    "IR_004": {
        "id": "IR_004",
        "version": "1.0",
        "name": "Statutory Exception",
        "trigger": ("UNLESS", "EXCEPT"),
        "output": "EXEMPTS",
        "description": "UNLESS / EXCEPT carves out an explicit statutory exception.",
        "preconditions": ["relation.connector in ('UNLESS','EXCEPT')"],
    },
    "IR_005": {
        "id": "IR_005",
        "version": "1.0",
        "name": "Statutory Prohibition",
        "trigger": "NEGATED_OBLIGATION",
        "output": "PROHIBITS",
        "description": "Negated obligation derives canonical PROHIBITS atom.",
        "preconditions": ["atom.negated is True"],
    },
    "IR_006": {
        "id": "IR_006",
        "version": "1.0",
        "name": "Statutory Mandate",
        "trigger": "MANDATORY_OBLIGATION",
        "output": "OBLIGATES",
        "description": "Affirmative shall/must derives canonical OBLIGATES atom.",
        "preconditions": ["atom.negated is False", "atom.modality == 'MANDATORY'"],
    },
    "IR_007": {
        "id": "IR_007",
        "version": "1.0",
        "name": "Taxonomy Universal Scope Inheritance",
        "trigger": "IS_A",
        "output": "FORBIDS_EXEMPTION",
        "description": "Mandatory duty on superclass S plus child IS_A S entails child cannot skip duty absent explicit carve-out.",
        "preconditions": ["mandatory duty on superclass", "child IS_A superclass"],
    },
    "IR_008": {
        "id": "IR_008",
        "version": "1.0",
        "name": "Temporal Antisymmetry",
        "trigger": "PRECEDES",
        "output": "FORBIDS_AFTER",
        "description": "A PRECEDES B entails FORBIDS_AFTER(A, B); asserting A AFTER B is a contradiction.",
        "preconditions": ["atom.verb == 'PRECEDES'"],
    },
    "IR_009": {
        "id": "IR_009",
        "version": "1.0",
        "name": "Mandate vs. Negated Necessity",
        "trigger": "OBLIGATES",
        "output": "FORBIDS_NEGATED_NEED",
        "description": "Mandatory requirement of target Y forbids claiming Y is unneeded or optional.",
        "preconditions": ["atom.modality == 'MANDATORY'"],
    },
    "IR_010": {
        "id": "IR_010",
        "version": "1.0",
        "name": "Non-Delegable Responsibility",
        "trigger": "RETAINS_LIABILITY",
        "output": "FORBIDS_ZERO_LIABILITY",
        "description": "Statutory accountability during outsourcing/third-party reliance forbids claiming zero liability.",
        "preconditions": ["source preserves actor liability under delegation/outsourcing"],
    },
    "IR_011": {
        "id": "IR_011",
        "version": "1.0",
        "name": "Normative Purpose Inversion",
        "trigger": "PREVENTS_HARM",
        "output": "FORBIDS_FACILITATION",
        "description": "Control meant to prevent/combat harm H forbids claiming control facilitates H.",
        "preconditions": ["source links control to preventing/prohibiting harm H"],
    },
}
