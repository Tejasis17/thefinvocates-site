"""
=========================================================
LYTHON CK WRITER / READER / VALIDATOR
=========================================================

Canonical intermediate `.ck` representation serializer,
deserializer, and structural validator. Preserves full
source provenance, SHA-256 digest, and human-readable DSL.
"""

from __future__ import annotations

import hashlib
import json
from pathlib import Path
from typing import Any, Dict, List, Optional

from models import Atom, Chain, Instruction, Packet, SentenceUnit

CK_SCHEMA_VERSION = "0.1"
COMPILER_VERSION = "lython-beta-0.1.0"


def format_dsl_preview(atoms: List[Atom]) -> str:
    """Render deterministic uppercase Lython IR lines for human inspection."""
    lines: List[str] = []
    current_para: Optional[int] = None
    for atom in atoms:
        if atom.paragraph_id != current_para:
            current_para = atom.paragraph_id
            lines.append(f"PARAGRAPH P{current_para:03d}:")
        tag = f"DERIVED[{atom.generated_by}]" if atom.derived else f"EXPLICIT[{atom.modality}]"
        neg = "NOT " if atom.negated else ""
        lines.append(
            f"  A{atom.atom_id:03d} ({tag}): {atom.subject} | {neg}{atom.verb} | {atom.object}  "
            f"# parents={atom.parents} s={atom.sentence_id}"
        )
    return "\n".join(lines)


def build_ck_payload(
    *,
    source_name: str,
    document_role: str,
    raw_text: str,
    units: List[SentenceUnit],
    atoms: List[Atom],
    relations: List[Dict[str, Any]],
    instructions: List[Instruction],
    packets: List[Packet],
    chains: List[Chain],
) -> Dict[str, Any]:
    """Assemble a canonical `.ck` JSON document."""
    source_sha256 = hashlib.sha256(raw_text.encode("utf-8")).hexdigest()
    return {
        "ck_version": CK_SCHEMA_VERSION,
        "compiler_version": COMPILER_VERSION,
        "document_role": document_role,
        "source_name": source_name,
        "source_sha256": source_sha256,
        "paragraphs": [
            {
                "paragraph_id": u.paragraph_id,
                "sentence_id": u.sentence_id,
                "page_number": u.page_number,
                "section_ref": u.section_ref,
                "text": u.text,
                "source_hash": u.source_hash,
            }
            for u in units
        ],
        "atoms": [a.to_dict() for a in atoms],
        "relations": [
            {
                "connector": r["connector"],
                "left_atom_id": r["left"].atom_id,
                "right_atom_id": r["right"].atom_id,
            }
            for r in relations
        ],
        "instructions": [inst.to_dict() for inst in instructions],
        "packets": [pkt.to_dict() for pkt in packets],
        "chains": [ch.to_dict() for ch in chains],
        "dsl_preview": format_dsl_preview(atoms),
    }


def write_ck(payload: Dict[str, Any], output_path: str | Path) -> Path:
    """Write deterministic canonical `.ck` file to disk."""
    path = Path(output_path)
    path.parent.mkdir(parents=True, exist_ok=True)
    serialized = json.dumps(payload, indent=2, ensure_ascii=False, sort_keys=False)
    path.write_text(serialized + "\n", encoding="utf-8")
    return path


def read_ck(input_path: str | Path) -> Dict[str, Any]:
    """Load and validate a `.ck` file from disk."""
    path = Path(input_path)
    data = json.loads(path.read_text(encoding="utf-8"))
    validate_ck(data)
    return data


def validate_ck(data: Dict[str, Any]) -> None:
    """Validate `.ck` schema invariants; raise ValueError on corruption."""
    required = ("ck_version", "compiler_version", "document_role", "source_name", "source_sha256", "atoms")
    for key in required:
        if key not in data:
            raise ValueError(f"Invalid .ck payload: missing required field '{key}'")

    seen_ids = set()
    for atom in data["atoms"]:
        aid = atom.get("atom_id")
        if aid in seen_ids:
            raise ValueError(f"Invalid .ck payload: duplicate atom_id {aid}")
        seen_ids.add(aid)
        if atom.get("derived") and not atom.get("parents"):
            raise ValueError(f"Invalid .ck payload: derived atom {aid} has no parent lineage")
