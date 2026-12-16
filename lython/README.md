# Lython — Deterministic Legal & Regulatory Compiler

**Author & IP Owner:** Chakradhar Premraj Kale  
**Platform:** [The Finvocates](https://thefinvocates.com)  
**Status:** Beta Release (`v0.1.0-beta`) — Reconstructed from `docs/conversation_verbatim.md` & `docs/LYTHON_SPEC_v0.1.md`

> **Law is data. The compiler is logic. Every failure must be loud.**

Lython brings deterministic, schema-grade binary categoricity to written legal, statutory, and regulatory drafts. Users upload a **Draft Document** (`TXT`, `DOCX`, `PDF`) and a **Statute / Regulatory Circular** (`PDF`, `TXT`), compile both through the same deterministic intermediate representation (`.ck`), apply logical closure rules (`IR_001`–`IR_006`), and receive:

- **Deterministic Draft Redlining** (highlighting `MATCHED`, `PARTIAL` weakened modality/missing prerequisite, `GAP` unaddressed regulatory obligations, and `REVIEW` fail-closed ambiguity)
- **16-Column Excel/Sheets CSV Mapping Report**
- **Canonical `.ck` Compiled Files** with paragraph, sentence, and parent derivation lineage
- **SHA-256 Hash-Linked Audit Ledger**

---

## 1. Zero-Server Hosting on GitHub Pages (`thefinvocates.com`)

The browser edition (`index.html` + `web/`) runs **100% client-side** using vanilla ES Modules, meaning:
- **₹0 server infrastructure** — deploy directly from GitHub Pages.
- **Confidential by default** — client PDFs, DOCX files, and drafts never leave the user's browser and are never sent to any AI/LLM API.

### Deploy to GitHub Pages + `thefinvocates.com`
1. Push the contents of this repository to your GitHub repository (e.g., `thefinvocates/lython`).
2. In GitHub **Settings → Pages**, set **Source** to `Deploy from a branch` (`main` / `/ (root)`).
3. Under **Custom domain**, enter `thefinvocates.com` (or a subdomain like `lython.thefinvocates.com`) and point your DNS `A`/`CNAME` records to GitHub Pages.
4. Visit `https://thefinvocates.com/` (and verify the built-in self-test suite at `/web/test_suite.html`).

---

## 2. Python Compiler, CLI & Local Server

Core Python modules have **zero mandatory third-party dependencies** (Python 3.10+ stdlib). Optional `pypdf`/`pdfplumber` and `spacy` (`en_core_web_sm`) are supported automatically when installed.

### Run the Compiler on a Sentence / Paragraph (`complAIv1.py`)
```bash
python complAIv1.py --text "The bank shall conduct enhanced due diligence before opening the account."
```

### Run End-to-End Regulatory Audit -> `.ck` + 16-Col CSV (`complAI.py`)
```bash
python complAI.py --reg samples/rbi_kyc_excerpt.txt --draft samples/draft_onboarding_policy.txt --out output
```

### Run Local Web & API Server (`server.py`)
```bash
python server.py
# Open http://127.0.0.1:8000
```

### Run Python Test Suite
```bash
python -m unittest discover -s tests -v
```

---

## 3. Repository Structure

| Path | Purpose |
| --- | --- |
| `index.html`, `web/` | Zero-server client-side Lython compiler, PDF/DOCX ingestor, redliner UI, and browser test suite (`web/test_suite.html`) |
| `models.py`, `parser.py`, `normaliser.py`, `extractor.py` | Core IR (`Atom`, `Instruction`, `Packet`, `Chain`), legal sentence segmenter, modality-preserving normaliser, SVO extractor |
| `resolver.py`, `inferencer.py`, `rules/inference_rules.py` | Connector relation resolver & fixed-point logical closure engine (`IR_001`–`IR_006`) |
| `packetiser.py`, `chainbuilder.py`, `ckwriter.py` | Dependency-closure packets, paragraph chains (`CHAIN BREAK` detection), `.ck` serializer/validator |
| `chunking_chakki.py`, `matcher.py`, `csv_exporter.py`, `ledger.py` | Chakki ingestion (`chunks.jsonl`), Binary Samkhya matcher, 16-col CSV exporter, SHA-256 audit ledger |
| `complAIv1.py`, `complAI.py`, `server.py` | CLI compiler, end-to-end audit orchestrator, and stdlib HTTP server |
| `samples/` | Non-confidential synthetic RBI KYC excerpt & draft policy for deterministic testing |
| `docs/` | `conversation_verbatim.md` (complete 214-turn verbatim ChatGPT source), `LYTHON_SPEC_v0.1.md`, `ARCHITECTURE.md`, `NON_NEGOTIABLE_LIMITATIONS.md` |
| `tests/` | 9-part Part XIII compliance test suite |

---

## 4. Non-Negotiable Limitations

See [`docs/NON_NEGOTIABLE_LIMITATIONS.md`](docs/NON_NEGOTIABLE_LIMITATIONS.md). Lython is a deterministic textual mapping compiler — not legal advice, not operational compliance certification, and never uses probabilistic AI to issue compliance verdicts.
