# Lython: Deterministic Legal & Regulatory Compiler

**Author & IP Owner:** Chakradhar Premraj Kale  
**Platform:** [The Finvocates](https://thefinvocates.com)  
**Status:** Beta (`v0.2.0-beta`)

> **Law is data. The compiler is logic. Every failure must be loud.**

Lython brings schema-grade binary categoricity to written legal, statutory, and regulatory drafts. Users upload or dictate a **Draft Document** (`TXT`, `DOCX`, `PDF`) and a **Statute / Regulatory Circular** (`PDF`, `TXT`), compile both into canonical `.ck` intermediate representation, apply logical closure rules (`IR_001`–`IR_011`), and receive:

- **Deterministic Draft Redlining** (`CONTRADICTION`, `MATCHED`, `PARTIAL`, contextual-radius `GAP`, and fail-closed `REVIEW`)
- **16-Column Excel/Sheets CSV Mapping Report**
- **Canonical `.ck` Compiled Files** with paragraph, sentence, and parent derivation lineage
- **SHA-256 Hash-Linked Audit Ledger**

---

## 1. Dual-Mode Verification Architecture (`https://thefinvocates.com/lython/`)

Lython offers two strictly zero-LLM verification modes:
- **Web Mode (Default):** Documents are sent over HTTPS to The Finvocates' private RAM-only verification API (`zero disk writes, zero database storage, zero content logging, zero LLMs`).
- **Offline Desktop Mode (`lython.exe`):** Runs 100% locally on your Windows PC (`127.0.0.1:8765`) with zero network calls — documents never leave your machine.

The legacy browser-only engine and its stale test pages have been removed from this public site. Verification tests run against the private verification engine repository.

---

## 2. Python Compiler, CLI & Optional Local Server

Core Python modules have **zero mandatory third-party dependencies** (Python 3.10+ stdlib). Optional `pypdf`/`pdfplumber` and `spacy` (`en_core_web_sm`) are supported automatically when installed.

> *Naming note:* `complAIv1.py` and `complAI.py` retain their historical entry-point filenames from the project's early prototypes; both invoke the Lython compiler pipeline.

```bash
# Compile a single sentence or paragraph
python complAIv1.py --text "The bank shall conduct enhanced due diligence before opening the account."

# Run end-to-end Regulatory vs. Draft audit -> .ck + 16-col CSV
python complAI.py --reg samples/rbi_kyc_excerpt.txt --draft samples/draft_onboarding_policy.txt --out output

# Start optional local web/API server
python server.py

# Run Python unit test suite
python -m unittest discover -s tests -v
```

---

## 3. Directory Map (`lython/`)

| Path | Purpose |
| --- | --- |
| `index.html`, `web/` | Lython web UI connected via `api_client.js` to the private RAM-only verification API (or local `lython.exe` at `127.0.0.1:8765`) |
| `models.py`, `parser.py`, `normaliser.py`, `extractor.py` | Core IR (`Atom`, `LogicalClaim`, `DefinitionEdge`, `Instruction`, `Packet`, `Chain`), grammatical sentence gate, SVO & logical-frame extraction |
| `resolver.py`, `inferencer.py`, `rules/inference_rules.py` | Connector relation resolver & fixed-point logical closure engine (`IR_001`–`IR_011`) |
| `packetiser.py`, `chainbuilder.py`, `ckwriter.py` | Dependency-closure packets, paragraph chains (`CHAIN BREAK` detection), `.ck` serializer/validator |
| `chunking_chakki.py`, `matcher.py`, `csv_exporter.py`, `ledger.py` | Chakki ingestion (`chunks.jsonl`), bidirectional matcher with contextual radius scoping, 16-col CSV exporter, SHA-256 audit ledger |
| `complAIv1.py`, `complAI.py`, `server.py` | Historical CLI compiler, end-to-end audit orchestrator, and stdlib HTTP server |
| `samples/`, `tests/`, `docs/` | Non-confidential KYC demo fixtures, 10-part unit test suite, specification & limitations docs |

---

## 4. Non-Negotiable Limitations

See [`docs/NON_NEGOTIABLE_LIMITATIONS.md`](docs/NON_NEGOTIABLE_LIMITATIONS.md). Lython is a deterministic textual mapping compiler — not legal advice, not operational compliance certification, and never uses probabilistic AI to issue compliance verdicts.
