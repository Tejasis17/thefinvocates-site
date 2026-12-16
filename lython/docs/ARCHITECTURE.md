# LYTHON ARCHITECTURE & REPOSITORY MAP

## 1. Dual-Runtime Design (Lightest, Strongest, Zero-Lock-In)

Lython is structured so that the **exact same deterministic compiler specification** (`docs/LYTHON_SPEC_v0.1.md`) runs in two synchronized environments:

1. **Zero-Server Client-Side Web Application (`index.html` + `web/`)**
   - Hosts directly on **GitHub Pages** and custom domain **`https://thefinvocates.com`** at ₹0 hosting cost.
   - Processes user drafts (`TXT`, `DOCX`, `PDF`, or pasted text) and statutory/regulatory documents (`PDF` or `TXT`) **100% locally in the browser** — confidential client documents never leave the user's machine.
   - Delivers deterministic inline draft redlining, Binary Samkhya obligation matrix (`MATCHED` / `PARTIAL` / `GAP` / `REVIEW`), `.ck` export, SHA-256 hash-linked audit ledger export, and 16-column Excel-ready CSV download.

2. **Modular Python Compiler, CLI & Optional API (`lython_pkg/` + root compatibility modules)**
   - Preserves the module names and single-pass responsibilities established in the project's recovered design:
     - `models.py` — `Atom`, `Instruction`, `Packet`, `Chain`, `MappingResult`, `CKDocument`
     - `chunking_chakki.py` — Chakki PDF/DOCX/TXT ingestion and structural JSONL chunking
     - `parser.py` — Legal sentence segmentation, connector extraction, optional `spaCy` + zero-dependency deterministic grammar fallback
     - `normaliser.py` — `NORMALIZER_RULES` preserving modality, negation, and multiword legal terms
     - `extractor.py` — SVO + modality/polarity extraction returning `List[Atom]`
     - `resolver.py` — Structural connector & clause relation resolution
     - `rules/inference_rules.py` — Versioned `RULES` registry (`IR_001`–`IR_006`)
     - `instruction.py` — `Instruction` derivation provenance wrapper
     - `inferencer.py` — Fixed-point logical closure engine
     - `packetiser.py` — Dependency-closure operational obligation packets
     - `chainbuilder.py` — Paragraph chain formation & `CHAIN BREAK` detection
     - `ckwriter.py` — `.ck` serialization, deserialization, and schema validation
     - `matcher.py` — Deterministic Lython-to-Lython Binary Samkhya comparator
     - `csv_exporter.py` — 16-column RFC 4180 CSV generator
     - `ledger.py` — Append-only SHA-256 hash-linked audit ledger
     - `complAIv1.py` — Compiler IR CLI runner (Rule Zero: only entrypoints print)
     - `complAI.py` — End-to-end Regulatory vs. Draft compliance mapping CLI
     - `server.py` — Zero-dependency stdlib HTTP server (`python server.py`) serving the web UI + `/api/compile`

---

## 2. Module Dependency Graph

```text
complAI.py / server.py / complAIv1.py
  ├── chunking_chakki.py
  ├── parser.py
  ├── extractor.py ──▶ normaliser.py, models.py
  ├── resolver.py
  ├── inferencer.py ──▶ rules/inference_rules.py, instruction.py, models.py
  ├── packetiser.py ──▶ models.py
  ├── chainbuilder.py ──▶ models.py
  ├── ckwriter.py ──▶ models.py
  ├── matcher.py ──▶ models.py
  ├── csv_exporter.py ──▶ models.py
  └── ledger.py
```

### Invariants
- **Rule Zero:** Compiler modules never `print()`; they return structured objects and diagnostics.
- **Immutability:** Once an `Atom` is emitted by `extractor.py` or `inferencer.py`, it is never mutated in place.
- **No Silent Degradation:** Unparseable sentences or broken chains emit explicit `REVIEW` / `CHAIN BREAK` records.
