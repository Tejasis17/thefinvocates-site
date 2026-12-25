# NON-NEGOTIABLE DESIGN LIMITATIONS & SCOPE

Consistent with the project's recovered handover specification (`LYTHON_MASTER_SEED_DEC_2026.md` Part XIV):

1. Lython is **not** a universal legal AI and does **not** claim to parse every possible sentence in all world statutes into perfect SVO atoms.
2. Textual mapping (`MATCHED`) **does not prove** operational compliance (a bank may write a compliant policy and fail to execute it in practice).
3. A `GAP` or `PARTIAL` finding is a **potential mapping gap** requiring legal/compliance review — not an automatic legal finding of statutory non-compliance.
4. Lython **never** uses an LLM or vector similarity score as the final arbiter of compliance verdicts.
5. Source text, paragraph/sentence references, and parent derivation lineage (`parents`, `generated_by`) are **never** discarded after compilation.
6. Unparseable or ambiguous clauses are **never** silently dropped; they fail closed as `REVIEW` (`REVIEW_REQUIRED = TRUE`).
7. Scanned/image-only PDFs without an embedded text layer fail loudly with an explicit diagnostic rather than guessing OCR output when an OCR engine is unavailable.
8. Client documents uploaded or typed in the browser edition are processed locally in browser memory and are not transmitted to third-party servers. Optional voice dictation uses the browser's built-in Web Speech API, which in some browsers (such as Chrome/Safari) may transmit microphone audio to the browser vendor; do not dictate confidential drafts.
