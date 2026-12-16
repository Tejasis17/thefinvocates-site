"""
=========================================================
complAIv1.py — LYTHON COMPILER CLI ENTRYPOINT
=========================================================

Rule Zero: Only entrypoints (complAIv1.py / complAI.py)
print to stdout; all compiler passes return objects.
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

from chainbuilder import build_chains
from ckwriter import build_ck_payload, format_dsl_preview
from extractor import extract
from inferencer import infer_with_instructions
from packetiser import packetise
from parser import connectors, parse
from resolver import resolve


def compile_text(text: str, source_name: str = "stdin", document_role: str = "REGULATION") -> dict:
    """Execute full single-document Lython compilation pipeline."""
    doc = parse(text)
    atoms = extract(doc)
    found_connectors = connectors(doc)
    relations = resolve(doc, atoms)
    all_atoms, instructions = infer_with_instructions(relations, atoms)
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
        "connectors": found_connectors,
        "relations": relations,
        "atoms": all_atoms,
        "instructions": instructions,
        "packets": packets,
        "chains": chains,
        "ck": ck_payload,
    }


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Lython Compiler CLI (complAIv1)")
    ap.add_argument("--text", type=str, help="Compile an inline paragraph/sentence")
    ap.add_argument("--file", type=str, help="Compile a .txt/.md file")
    args = ap.parse_args(argv)

    if args.file:
        p = Path(args.file)
        text = p.read_text(encoding="utf-8")
        source_name = p.name
    elif args.text:
        text = args.text
        source_name = "cli_arg"
    else:
        text = input("\nParagraph:\n\n")
        source_name = "interactive"

    compiled = compile_text(text, source_name=source_name)

    print("\n" + "=" * 50)
    print("CONNECTORS")
    print("=" * 50)
    for c in compiled["connectors"]:
        print(c)

    print("\n" + "=" * 50)
    print("RELATIONS")
    print("=" * 50)
    for r in compiled["relations"]:
        print(f"{r['connector']}: {r['left'].atom_id} -> {r['right'].atom_id}")

    print("\n" + "=" * 50)
    print("LYTHON IR")
    print("=" * 50)
    for atom in compiled["atoms"]:
        print()
        print(atom)

    print("\n" + "=" * 50)
    print("CK DSL PREVIEW")
    print("=" * 50)
    print(format_dsl_preview(compiled["atoms"]))
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
