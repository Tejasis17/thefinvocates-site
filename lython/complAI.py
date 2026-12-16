"""
=========================================================
complAI.py — END-TO-END REGULATORY MAPPING ORCHESTRATOR
=========================================================
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path
from typing import Any, Dict

from chainbuilder import build_chains
from chunking_chakki import ingest_document, write_chunks_jsonl
from ckwriter import build_ck_payload, write_ck
from csv_exporter import export_csv, render_csv_string
from extractor import extract, extract_definitions, extract_logical_claims
from inferencer import infer_with_instructions
from ledger import AuditLedger
from matcher import match_ir
from packetiser import packetise
from parser import parse
from resolver import resolve


def compile_source_text(text: str, source_name: str, document_role: str) -> Dict[str, Any]:
    doc = parse(text)
    explicit_atoms = extract(doc)
    definitions = extract_definitions(doc.units)
    claims = extract_logical_claims(doc.units)
    relations = resolve(doc, explicit_atoms)
    all_atoms, instructions = infer_with_instructions(
        relations, explicit_atoms, claims=claims, definitions=definitions
    )
    packets = packetise(all_atoms)
    chains = build_chains(all_atoms)
    ck_payload = build_ck_payload(
        source_name=source_name,
        document_role=document_role,
        raw_text=text,
        units=doc.units,
        atoms=all_atoms,
        relations=relations,
        instructions=instructions,
        packets=packets,
        chains=chains,
    )
    return {
        "doc": doc,
        "atoms": all_atoms,
        "definitions": definitions,
        "claims": claims,
        "filtered_units": doc.filtered_units,
        "relations": relations,
        "instructions": instructions,
        "packets": packets,
        "chains": chains,
        "ck": ck_payload,
    }


def audit_texts(
    *,
    reg_text: str,
    reg_name: str,
    draft_text: str,
    draft_name: str,
) -> Dict[str, Any]:
    reg_compiled = compile_source_text(reg_text, reg_name, "REGULATION")
    draft_compiled = compile_source_text(draft_text, draft_name, "DRAFT")

    results = match_ir(
        reg_source=reg_name,
        reg_atoms=reg_compiled["atoms"],
        policy_source=draft_name,
        policy_atoms=draft_compiled["atoms"],
        reg_claims=reg_compiled["claims"],
        reg_defs=reg_compiled["definitions"],
        policy_claims=draft_compiled["claims"],
    )

    ledger = AuditLedger()
    for res in results:
        ledger.append_mapping(res)

    counts = {
        "MATCHED": sum(1 for r in results if r.match_status == "MATCHED"),
        "PARTIAL": sum(1 for r in results if r.match_status == "PARTIAL"),
        "CONTRADICTION": sum(1 for r in results if r.match_status == "CONTRADICTION"),
        "GAP": sum(1 for r in results if r.match_status == "GAP" and r.in_radius),
        "REVIEW": sum(1 for r in results if r.match_status == "REVIEW"),
    }

    return {
        "regulation": reg_compiled,
        "draft": draft_compiled,
        "results": results,
        "csv": render_csv_string(results),
        "ledger": ledger,
        "summary": counts,
    }


def audit_files(
    *,
    reg_path: str | Path,
    draft_path: str | Path,
    output_dir: str | Path = "output",
) -> Dict[str, Any]:
    reg_p = Path(reg_path)
    draft_p = Path(draft_path)
    out_dir = Path(output_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    reg_chunks = ingest_document(reg_p)
    draft_chunks = ingest_document(draft_p)
    write_chunks_jsonl(reg_chunks, out_dir / "reg_chunks.jsonl")
    write_chunks_jsonl(draft_chunks, out_dir / "draft_chunks.jsonl")

    report = audit_texts(
        reg_text="\n\n".join(c.text for c in reg_chunks),
        reg_name=reg_p.name,
        draft_text="\n\n".join(c.text for c in draft_chunks),
        draft_name=draft_p.name,
    )

    write_ck(report["regulation"]["ck"], out_dir / "regulation.ck")
    write_ck(report["draft"]["ck"], out_dir / "draft.ck")
    export_csv(report["results"], out_dir / "mapping_report.csv")
    report["ledger"].save(out_dir / "audit_ledger.json")
    return report


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Lython End-to-End Regulatory Mapping Engine (complAI)")
    ap.add_argument("--reg", required=True, help="Path to regulatory statute/circular (.pdf, .txt, .md)")
    ap.add_argument("--draft", required=True, help="Path to draft policy/contract (.txt, .docx, .pdf)")
    ap.add_argument("--out", default="output", help="Output directory for .ck, .csv, and ledger")
    args = ap.parse_args(argv)

    report = audit_files(reg_path=args.reg, draft_path=args.draft, output_dir=args.out)
    s = report["summary"]
    print(f"Lython Deterministic Audit Complete -> {args.out}")
    print(
        f"Summary: MATCHED={s['MATCHED']} | PARTIAL={s['PARTIAL']} | "
        f"CONTRADICTION={s['CONTRADICTION']} | GAP={s['GAP']} | REVIEW={s['REVIEW']}"
    )
    print(f"Ledger Integrity Verified: {report['ledger'].verify_integrity()}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
