"""
=========================================================
complAI.py — END-TO-END REGULATORY MAPPING ORCHESTRATOR
=========================================================

Compiles a regulatory statute/circular (PDF/TXT) and a
user draft policy (TXT/DOCX/PDF) independently into Lython
IR / `.ck`, runs deterministic Binary Samkhya matching,
writes the 16-column CSV mapping report, and records a
SHA-256 hash-linked audit ledger.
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
from extractor import extract
from inferencer import infer_with_instructions
from ledger import AuditLedger
from matcher import match_ir
from packetiser import packetise
from parser import parse
from resolver import resolve


def compile_source_text(text: str, source_name: str, document_role: str) -> Dict[str, Any]:
    """Compile raw text into full Lython IR, Packets, Chains, and `.ck` payload."""
    doc = parse(text)
    explicit_atoms = extract(doc)
    relations = resolve(doc, explicit_atoms)
    all_atoms, instructions = infer_with_instructions(relations, explicit_atoms)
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
    """Run deterministic end-to-end compliance mapping on in-memory texts."""
    reg_compiled = compile_source_text(reg_text, reg_name, "REGULATION")
    draft_compiled = compile_source_text(draft_text, draft_name, "DRAFT")

    results = match_ir(
        reg_source=reg_name,
        reg_atoms=reg_compiled["atoms"],
        policy_source=draft_name,
        policy_atoms=draft_compiled["atoms"],
    )

    ledger = AuditLedger()
    for res in results:
        ledger.append_mapping(res)

    counts = {
        "MATCHED": sum(1 for r in results if r.match_status == "MATCHED"),
        "PARTIAL": sum(1 for r in results if r.match_status == "PARTIAL"),
        "GAP": sum(1 for r in results if r.match_status == "GAP"),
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
    """Ingest regulatory & draft files via Chakki, compile, match, and write outputs."""
    reg_p = Path(reg_path)
    draft_p = Path(draft_path)
    out_dir = Path(output_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    reg_chunks = ingest_document(reg_p)
    draft_chunks = ingest_document(draft_p)

    write_chunks_jsonl(reg_chunks, out_dir / "reg_chunks.jsonl")
    write_chunks_jsonl(draft_chunks, out_dir / "draft_chunks.jsonl")

    reg_text = "\n\n".join(c.text for c in reg_chunks)
    draft_text = "\n\n".join(c.text for c in draft_chunks)

    report = audit_texts(
        reg_text=reg_text,
        reg_name=reg_p.name,
        draft_text=draft_text,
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
        f"GAP={s['GAP']} | REVIEW={s['REVIEW']}"
    )
    print(f"Ledger Integrity Verified: {report['ledger'].verify_integrity()}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
