"""
=========================================================
LYTHON CORE DATA MODELS v1.001+
=========================================================

Immutable intermediate representation (IR) objects exchanged
across all compiler passes. No compiler pass may mutate an
emitted Atom or invent ad-hoc replacement schemas.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional


@dataclass(frozen=True)
class Atom:
    """Smallest immutable executable legal proposition in Lython IR."""

    atom_id: int
    subject: str
    verb: str
    object: str
    derived: bool = False
    generated_by: str = "EXTRACTOR"
    parents: List[int] = field(default_factory=list)
    paragraph_id: int = 1
    sentence_id: int = 1
    modality: str = "DECLARATIVE"
    negated: bool = False
    source_text: str = ""
    source_hash: str = ""

    def to_dict(self) -> Dict[str, Any]:
        """Serialize Atom deterministically to a JSON-compatible dictionary."""
        return {
            "atom_id": self.atom_id,
            "subject": self.subject,
            "verb": self.verb,
            "object": self.object,
            "derived": self.derived,
            "generated_by": self.generated_by,
            "parents": list(self.parents),
            "paragraph_id": self.paragraph_id,
            "sentence_id": self.sentence_id,
            "modality": self.modality,
            "negated": self.negated,
            "source_text": self.source_text,
            "source_hash": self.source_hash,
        }

    def __repr__(self) -> str:
        return (
            f"Atom("
            f"id={self.atom_id}, "
            f"subject='{self.subject}', "
            f"verb='{self.verb}', "
            f"object='{self.object}', "
            f"derived={self.derived}, "
            f"generated_by='{self.generated_by}', "
            f"parents={self.parents}, "
            f"paragraph={self.paragraph_id}, "
            f"sentence={self.sentence_id})"
        )


@dataclass(frozen=True)
class Instruction:
    """Derivation provenance linking source Atoms and rule ID to an output Atom."""

    source_atoms: List[Atom]
    output_atom: Atom
    rule: str

    def to_dict(self) -> Dict[str, Any]:
        return {
            "rule": self.rule,
            "source_atom_ids": [a.atom_id for a in self.source_atoms],
            "output_atom_id": self.output_atom.atom_id,
        }

    def __repr__(self) -> str:
        return (
            f"Instruction("
            f"rule={self.rule}, "
            f"source={self.source_atoms}, "
            f"output={self.output_atom})"
        )


@dataclass(frozen=True)
class Packet:
    """Self-contained operational obligation formed by dependency closure."""

    packet_id: str
    paragraph_id: int
    atom_ids: List[int]
    primary_atom_id: int
    summary: str

    def to_dict(self) -> Dict[str, Any]:
        return {
            "packet_id": self.packet_id,
            "paragraph_id": self.paragraph_id,
            "atom_ids": list(self.atom_ids),
            "primary_atom_id": self.primary_atom_id,
            "summary": self.summary,
        }


@dataclass(frozen=True)
class ChainLink:
    """Directed edge between two atoms inside a paragraph chain."""

    from_atom_id: int
    to_atom_id: int
    link_type: str  # OBJECT_TO_SUBJECT | TEMPORAL_RELATION | CONDITIONAL_RELATION | SHARED_SUBJECT | DERIVED_LINEAGE


@dataclass(frozen=True)
class Chain:
    """Paragraph-scoped logical chain and explicit chain-break diagnostics."""

    chain_id: str
    paragraph_id: int
    atom_ids: List[int]
    links: List[ChainLink]
    breaks: List[str] = field(default_factory=list)

    def to_dict(self) -> Dict[str, Any]:
        return {
            "chain_id": self.chain_id,
            "paragraph_id": self.paragraph_id,
            "atom_ids": list(self.atom_ids),
            "links": [
                {
                    "from_atom_id": lk.from_atom_id,
                    "to_atom_id": lk.to_atom_id,
                    "link_type": lk.link_type,
                }
                for lk in self.links
            ],
            "breaks": list(self.breaks),
        }


@dataclass(frozen=True)
class SentenceUnit:
    """Structured source unit preserving document, page, paragraph, and offsets."""

    paragraph_id: int
    sentence_id: int
    text: str
    page_number: int = 1
    section_ref: str = ""
    char_start: int = 0
    char_end: int = 0
    source_hash: str = ""
    parse_diagnostic: Optional[str] = None


@dataclass(frozen=True)
class MappingResult:
    """Deterministic Binary Samkhya comparison outcome for one regulatory requirement."""

    rule_id: str
    reg_source: str
    reg_paragraph: int
    reg_sentence_id: int
    reg_sentence: str
    reg_atom_id: int
    reg_atom: str
    policy_reference: str
    policy_sentence_id: str
    policy_sentence: str
    policy_atom_id: str
    policy_atom: str
    match_status: str  # MATCHED | PARTIAL | GAP | REVIEW
    match_explanation: str
    traceability: str
    review_required: bool
    reg_modality: str = "DECLARATIVE"
    policy_modality: str = ""
    missing_components: List[str] = field(default_factory=list)
