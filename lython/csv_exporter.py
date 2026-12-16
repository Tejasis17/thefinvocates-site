"""
=========================================================
LYTHON CSV EXPORTER (16-Column Authoritative Schema)
=========================================================

Exports deterministic MappingResults to RFC 4180 CSV
compatible with Microsoft Excel, LibreOffice Calc, and
Google Sheets.
"""

from __future__ import annotations

import csv
import io
from pathlib import Path
from typing import List

from models import MappingResult

CSV_COLUMNS = [
    "RULE_ID",
    "REG_SOURCE",
    "REG_PARAGRAPH",
    "REG_SENTENCE_ID",
    "REG_SENTENCE",
    "REG_ATOM_ID",
    "REG_ATOM",
    "POLICY_REFERENCE",
    "POLICY_SENTENCE_ID",
    "POLICY_SENTENCE",
    "POLICY_ATOM_ID",
    "POLICY_ATOM",
    "MATCH_STATUS",
    "MATCH_EXPLANATION",
    "TRACEABILITY",
    "REVIEW_REQUIRED",
]


def render_csv_string(results: List[MappingResult]) -> str:
    """Render MappingResults into an RFC 4180 UTF-8 CSV string."""
    buf = io.StringIO(newline="")
    writer = csv.writer(buf, quoting=csv.QUOTE_MINIMAL)
    writer.writerow(CSV_COLUMNS)
    for r in results:
        writer.writerow(
            [
                r.rule_id,
                r.reg_source,
                r.reg_paragraph,
                r.reg_sentence_id,
                r.reg_sentence,
                r.reg_atom_id,
                r.reg_atom,
                r.policy_reference,
                r.policy_sentence_id,
                r.policy_sentence,
                r.policy_atom_id,
                r.policy_atom,
                r.match_status,
                r.match_explanation,
                r.traceability,
                "TRUE" if r.review_required else "FALSE",
            ]
        )
    return buf.getvalue()


def export_csv(results: List[MappingResult], output_path: str | Path) -> Path:
    """Write MappingResults to a UTF-8 CSV file (with BOM optional/clean UTF-8)."""
    path = Path(output_path)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(render_csv_string(results), encoding="utf-8", newline="")
    return path
