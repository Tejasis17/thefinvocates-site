# LYTHON SPECIFICATION v0.1

**Author / Intellectual Property Owner:** Chakradhar Premraj Kale  
**Brand & Host:** The Finvocates (`https://thefinvocates.com`)  
**Status:** Reconstructed Beta Specification (grounded in `docs/conversation_verbatim.md`)

---

## 1. Core Thesis & Five Principles

Lython is a **deterministic legal intermediate representation (IR) and logical closure compiler** designed to bring schema-grade binary categoricity to written statutory, regulatory, and policy drafts.

1. **Determinism over Probability:** Identical inputs under identical rule versions produce identical IR, `.ck` output, redlines, and CSV reports.
2. **Compilation Before Comparison:** Both the authoritative regulatory text and the user's draft pass through the **same compiler** into Lython IR before comparison.
3. **Principle Zero (Traceability):** Every beat of Lython must trace back to the regulator's raw text (`source_document`, `paragraph_id`, `sentence_id`, `source_text`, `source_hash`, plus `parents` and `generated_by` for derived atoms).
4. **Loud Failure (Fail-Closed / Binary Samkhya):** No hidden uncertainty, no "82% confident" scores. Every obligation resolves to an explicit categorical verdict (`MATCHED`, `PARTIAL`, `GAP`, or `REVIEW`).
5. **Law is Data; Compiler is Logic:** Regulations are supplied as input documents; the compiler applies reusable, versioned structural and inference passes.

---

## 2. Compiler Passes

```text
RAW DOCUMENT (PDF / DOCX / TXT)
  -> [1] Chakki Ingestion & Structural Chunking (chunking_chakki.py)
  -> [2] Legal Sentence Segmentation & Grammar Parse (parser.py)
  -> [3] Language Normalisation preserving Modality & Polarity (normaliser.py)
  -> [4] Atomic Proposition Extraction (extractor.py)
  -> [5] Structural Connector & Relation Resolution (resolver.py)
  -> [6] Fixed-Point Deterministic Inference / Logical Closure (inferencer.py + rules/inference_rules.py)
  -> [7] Dependency-Closure Packetisation (packetiser.py)
  -> [8] Paragraph Semantic Chain Building (chainbuilder.py)
  -> [9] Canonical .ck Serialization & Validation (ckwriter.py)
  -> [10] Lython-to-Lython Deterministic Matching & Redlining (matcher.py)
  -> [11] 16-Column CSV Report & SHA-256 Hash-Linked Audit Ledger (csv_exporter.py, ledger.py)
```

---

## 3. Core IR Data Models

### 3.1 `Atom`
Smallest immutable executable legal proposition:
- `atom_id` (`int`): Unique identifier within the compilation unit.
- `subject` (`str`): Normalised upper-case legal actor or concept (e.g., `BANK`, `ENHANCED DUE DILIGENCE`).
- `verb` (`str`): Lemmatised upper-case action or controlled relationship operator (e.g., `CONDUCT`, `OPEN`, `PRECEDES`).
- `object` (`str`): Normalised upper-case target noun phrase preserving multiword legal terms (e.g., `ENHANCED DUE DILIGENCE`, `ACCOUNT`).
- `modality` (`str`): `MANDATORY` (`shall`, `must`), `PERMITTED` (`may`), `RECOMMENDED` (`should`), `PROHIBITED` (`shall not`, `may not`, `must not`), or `DECLARATIVE`.
- `negated` (`bool`): Preserved polarity flag (`True` if negated).
- `derived` (`bool`): `False` for extracted atoms; `True` for inferred atoms.
- `generated_by` (`str`): `"EXTRACTOR"` or rule ID (e.g., `"IR_001"`).
- `parents` (`list[int]`): Source `atom_id`s that produced a derived atom (`[]` for explicit atoms).
- `paragraph_id` (`int`): 1-based paragraph index in source document.
- `sentence_id` (`int`): 1-based sentence index.
- `source_text` (`str`): Exact original sentence from which the atom was derived.
- `source_hash` (`str`): SHA-256 prefix/digest of the source sentence.

### 3.2 `Instruction`
Links `source_atoms`, `output_atom`, and `rule` (`IR_XXX`) for explicit derivation lineage.

### 3.3 `Packet`
Minimal self-contained operational obligation formed by dependency closure over an explicit action atom and its linked derived/conditional/temporal atoms.

### 3.4 `Chain`
Ordered paragraph-level connection of atoms/packets via shared endpoints (`object(i) == subject(i+1)`) or explicit relational edges (`PRECEDES`, `FOLLOWS`, `TRIGGERS`, `EXEMPTS`, `PROHIBITS`, `OBLIGATES`). Unconnectable gaps within a paragraph emit an explicit `CHAIN BREAK` diagnostic.

---

## 4. Controlled Relationship & Modality Vocabulary

- **Modalities:** `MANDATORY` (`shall`, `must`, `required to`), `PROHIBITED` (`shall not`, `must not`, `may not`, `prohibited from`), `PERMITTED` (`may`), `RECOMMENDED` (`should`), `DECLARATIVE`.
- **Connectors:** `BEFORE`, `AFTER`, `IF`, `UNLESS`, `WHEN`, `WHERE`, `UNTIL`, `WHILE`, `DURING`, `EXCEPT`, `PROVIDED`, `SUBJECT`, `NOTWITHSTANDING`, `WITHOUT`.
- **Derived Operators:** `PRECEDES`, `FOLLOWS`, `TRIGGERS`, `REQUIRES`, `EXEMPTS`, `PROHIBITS`, `OBLIGATES`, `SUBJECT_TO`, `OVERRIDES`.

---

## 5. Inference Rules (`rules/inference_rules.py`)

| Rule ID | Name | Trigger Connector / Pattern | Output Verb | Known Baseline |
| --- | --- | --- | --- | --- |
| `IR_001` | Temporal Precedence | `BEFORE` linking `left` and `right` | `PRECEDES` | `ENHANCED DUE DILIGENCE PRECEDES ACCOUNT_OPENING` |
| `IR_002` | Sequential Follow-on | `AFTER` linking `left` and `right` | `FOLLOWS` | `left_action FOLLOWS right_action` |
| `IR_003` | Conditional Trigger | `IF` / `WHEN` / `WHERE` / `PROVIDED` | `TRIGGERS` | `condition_object TRIGGERS main_action` |
| `IR_004` | Exception / Carve-out | `UNLESS` / `EXCEPT` | `EXEMPTS` | `exception_clause EXEMPTS main_action` |
| `IR_005` | Statutory Prohibition | Negated obligation (`SHALL NOT` / `MAY NOT` / `PROHIBITED`) | `PROHIBITS` | `subject PROHIBITS action_object` |
| `IR_006` | Statutory Mandate | Mandatory obligation (`SHALL` / `MUST`) | `OBLIGATES` | `subject OBLIGATES action_object` |

---

## 6. `.ck` Canonical Seed Schema

A `.ck` file is deterministic JSON (with optional human-readable DSL block) containing:
- `ck_version`: `"0.1"`
- `document_id`, `document_role` (`"REGULATION"` or `"DRAFT"`), `source_name`, `source_sha256`
- `compiler_version`
- `paragraphs`: structured paragraph & sentence records with page/offset provenance
- `atoms`: complete immutable `Atom` list (explicit + derived)
- `relations`: resolved connector links
- `instructions`: derivation records
- `packets`: dependency-closed obligation packets
- `chains`: paragraph chains + `chain_breaks`
- `dsl_preview`: canonical uppercase Lython `.ck` statements

---

## 7. Deterministic Verdict Taxonomy & 16-Column CSV Schema

Every regulatory atom is compared against compiled draft atoms using Binary Samkhya categoricity:

- **`MATCHED`**: Subject/actor compatible, verb & core object matched, modality not weakened, polarity identical, and any required derived precedence/condition atoms (`IR_001`..`IR_004`) satisfied.
- **`PARTIAL`**: Core action/object present in draft, but weakened modality (e.g., regulation `MANDATORY` `shall` vs draft `PERMITTED` `may`), subject mismatch, or missing prerequisite/condition (e.g., `IR_001` temporal order violated or absent). Triggers LoudFail warning.
- **`GAP`**: No corresponding provision found in the compiled draft. Triggers LoudFail redline.
- **`REVIEW`**: Source or candidate clause failed clean compilation, triggered a negation conflict, or hit an ambiguous multi-candidate tie (`HUMAN_REVIEW_REQUIRED`).

### Authoritative 16-Column CSV Output
1. `RULE_ID`
2. `REG_SOURCE`
3. `REG_PARAGRAPH`
4. `REG_SENTENCE_ID`
5. `REG_SENTENCE`
6. `REG_ATOM_ID`
7. `REG_ATOM`
8. `POLICY_REFERENCE`
9. `POLICY_SENTENCE_ID`
10. `POLICY_SENTENCE`
11. `POLICY_ATOM_ID`
12. `POLICY_ATOM`
13. `MATCH_STATUS`
14. `MATCH_EXPLANATION`
15. `TRACEABILITY`
16. `REVIEW_REQUIRED`
