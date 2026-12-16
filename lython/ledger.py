"""
=========================================================
LYTHON AUDIT LEDGER (DLT-Inspired Hash-Linked Log)
=========================================================

Provides an append-only, SHA-256 hash-linked audit trail
for regulatory mapping verdicts without blockchain bloat.
"""

from __future__ import annotations

import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List

from models import MappingResult


class AuditLedger:
    """Append-only SHA-256 hash-linked audit ledger."""

    def __init__(self, entries: List[Dict[str, Any]] | None = None) -> None:
        self.entries: List[Dict[str, Any]] = list(entries or [])

    @property
    def last_hash(self) -> str:
        if not self.entries:
            return "GENESIS"
        return str(self.entries[-1]["entry_hash"])

    def append_mapping(self, result: MappingResult, timestamp: str | None = None) -> Dict[str, Any]:
        ts = timestamp or datetime.now(timezone.utc).isoformat()
        payload = {
            "index": len(self.entries) + 1,
            "timestamp": ts,
            "prev_hash": self.last_hash,
            "rule_id": result.rule_id,
            "reg_source": result.reg_source,
            "reg_atom_id": result.reg_atom_id,
            "policy_atom_id": result.policy_atom_id,
            "match_status": result.match_status,
            "match_explanation": result.match_explanation,
            "traceability": result.traceability,
            "review_required": result.review_required,
        }
        canonical = json.dumps(payload, sort_keys=True, ensure_ascii=False)
        entry_hash = hashlib.sha256(canonical.encode("utf-8")).hexdigest()
        record = {**payload, "entry_hash": entry_hash}
        self.entries.append(record)
        return record

    def verify_integrity(self) -> bool:
        """Verify every hash link in the audit ledger."""
        expected_prev = "GENESIS"
        for entry in self.entries:
            if entry.get("prev_hash") != expected_prev:
                return False
            check_payload = {k: v for k, v in entry.items() if k != "entry_hash"}
            canonical = json.dumps(check_payload, sort_keys=True, ensure_ascii=False)
            recomputed = hashlib.sha256(canonical.encode("utf-8")).hexdigest()
            if entry.get("entry_hash") != recomputed:
                return False
            expected_prev = recomputed
        return True

    def save(self, output_path: str | Path) -> Path:
        path = Path(output_path)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(self.entries, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        return path
