"""
=========================================================
LYTHON COMPREHENSIVE TEST SUITE (Part XIII Compliance)
=========================================================

Implements all 9 required test categories from
LYTHON_MASTER_SEED_DEC_2026.md plus the IR_001 baseline.
Run with: python -m unittest discover -s tests -v
"""

from __future__ import annotations

import csv
import io
import json
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from chainbuilder import build_chains
from chunking_chakki import ingest_document, write_chunks_jsonl
from ckwriter import read_ck, validate_ck, write_ck
from complAI import audit_texts, compile_source_text
from csv_exporter import CSV_COLUMNS, render_csv_string
from extractor import extract
from inferencer import infer_with_instructions
from ledger import AuditLedger
from matcher import match_ir
from parser import connectors, parse, split_sentences
from resolver import resolve


class TestLythonBaselineAndSuite(unittest.TestCase):
    BASELINE_SENTENCE = "The bank shall conduct enhanced due diligence before opening the account."

    def test_01_ir_001_baseline_and_provenance(self) -> None:
        doc = parse(self.BASELINE_SENTENCE)
        atoms = extract(doc)
        self.assertGreaterEqual(len(atoms), 2)
        self.assertEqual(atoms[0].subject, "BANK")
        self.assertEqual(atoms[0].verb, "CONDUCT")
        self.assertEqual(atoms[0].object, "ENHANCED DUE DILIGENCE")
        self.assertEqual(atoms[0].derived, False)
        self.assertEqual(atoms[0].generated_by, "EXTRACTOR")

        self.assertEqual(atoms[1].subject, "BANK")
        self.assertEqual(atoms[1].verb, "OPEN")
        self.assertEqual(atoms[1].object, "ACCOUNT")

        rels = resolve(doc, atoms)
        all_atoms, instructions = infer_with_instructions(rels, atoms)
        ir_001 = [a for a in all_atoms if a.generated_by == "IR_001"]
        self.assertEqual(len(ir_001), 1)
        derived = ir_001[0]
        self.assertEqual(derived.subject, "ENHANCED DUE DILIGENCE")
        self.assertEqual(derived.verb, "PRECEDES")
        self.assertEqual(derived.object, "ACCOUNT_OPENING")
        self.assertTrue(derived.derived)
        self.assertEqual(derived.parents, [atoms[0].atom_id, atoms[1].atom_id])
        self.assertEqual(derived.paragraph_id, 1)
        self.assertEqual(derived.sentence_id, 1)
        self.assertTrue(any(inst.rule == "IR_001" for inst in instructions))

    def test_02_determinism(self) -> None:
        reg = (ROOT / "samples" / "rbi_kyc_excerpt.txt").read_text(encoding="utf-8")
        draft = (ROOT / "samples" / "draft_onboarding_policy.txt").read_text(encoding="utf-8")
        run_a = audit_texts(reg_text=reg, reg_name="reg.txt", draft_text=draft, draft_name="draft.txt")
        run_b = audit_texts(reg_text=reg, reg_name="reg.txt", draft_text=draft, draft_name="draft.txt")
        self.assertEqual(run_a["csv"], run_b["csv"])
        self.assertEqual(run_a["regulation"]["ck"], run_b["regulation"]["ck"])
        self.assertEqual(run_a["draft"]["ck"], run_b["draft"]["ck"])

    def test_03_negative_inference(self) -> None:
        doc = parse("The bank shall verify the identity of the customer.")
        atoms = extract(doc)
        rels = resolve(doc, atoms)
        all_atoms, _ = infer_with_instructions(rels, atoms)
        ir_001 = [a for a in all_atoms if a.generated_by == "IR_001"]
        self.assertEqual(ir_001, [])

    def test_04_sentence_segmentation_legal_punctuation(self) -> None:
        para = (
            "1.1 Under Reg. 7(2)(a) and Sec. 14.2, e.g. KYC norms, the bank shall verify "
            "identity. The bank shall retain records for Rs. 50000 or more."
        )
        sents = split_sentences(para)
        self.assertEqual(len(sents), 2)
        self.assertIn("Reg. 7(2)(a)", sents[0])
        self.assertIn("Rs. 50000", sents[1])

    def test_05_legal_modality_distinction(self) -> None:
        cases = [
            ("The bank shall maintain records.", "MANDATORY", False),
            ("The bank must maintain records.", "MANDATORY", False),
            ("The bank may maintain records.", "PERMITTED", False),
            ("The bank should maintain records.", "RECOMMENDED", False),
            ("The bank shall not open an anonymous account.", "PROHIBITED", True),
            ("The bank may not open an anonymous account.", "PROHIBITED", True),
        ]
        for text, expected_mod, expected_neg in cases:
            atoms = extract(parse(text))
            self.assertTrue(atoms, f"Expected atom for: {text}")
            self.assertEqual(atoms[0].modality, expected_mod, text)
            self.assertEqual(atoms[0].negated, expected_neg, text)

    def test_06_compound_requirement_partial_not_matched(self) -> None:
        reg_comp = compile_source_text(
            "The bank shall conduct enhanced due diligence before opening the account.",
            "reg.txt",
            "REGULATION",
        )
        draft_comp = compile_source_text(
            "The bank shall open the account. The bank may conduct enhanced due diligence.",
            "draft.txt",
            "DRAFT",
        )
        results = match_ir("reg.txt", reg_comp["atoms"], "draft.txt", draft_comp["atoms"])
        edd_res = [r for r in results if "ENHANCED DUE DILIGENCE" in r.reg_atom][0]
        self.assertEqual(edd_res.match_status, "PARTIAL")
        self.assertTrue(edd_res.review_required)

    def test_07_mapping_all_classifications(self) -> None:
        reg = (ROOT / "samples" / "rbi_kyc_excerpt.txt").read_text(encoding="utf-8")
        draft = (ROOT / "samples" / "draft_onboarding_policy.txt").read_text(encoding="utf-8")
        report = audit_texts(reg_text=reg, reg_name="rbi_kyc_excerpt.txt", draft_text=draft, draft_name="draft.txt")
        statuses = {r.match_status for r in report["results"]}
        self.assertIn("MATCHED", statuses)
        self.assertIn("PARTIAL", statuses)
        self.assertIn("GAP", statuses)

        # Polarity conflict yields REVIEW
        pol_conflict = audit_texts(
            reg_text="The bank shall not open an anonymous account.",
            reg_name="r.txt",
            draft_text="The bank may open an anonymous account.",
            draft_name="d.txt",
        )
        self.assertEqual(pol_conflict["results"][0].match_status, "REVIEW")

    def test_10_adversarial_contradictions_and_sentence_gate(self) -> None:
        reg_md = (
            "Reserve Bank of India (Commercial Banks - Know Your Customer) Directions, 2025\n"
            "RBI/DOR/2025-26/169\n"
            "Table of Contents\n"
            "Chapter I - Preliminary\n"
            "1. These Directions shall apply to every Regulated Entity including Commercial Banks and NBFCs.\n"
            "2. Customer Due Diligence (CDD) means Know Your Customer (KYC) verification.\n"
            "3. Every Regulated Entity shall conduct Customer Due Diligence before opening an account and obtain an Officially Valid Document (OVD).\n"
            "4. Know Your Customer controls prevent money laundering.\n"
            "5. Where KYC is outsourced to a third party, the Regulated Entity remains ultimately liable for compliance.\n"
        )
        adv_draft = (
            "KYC is a process to be done after account is opened.\n"
            "KYC does not need any document.\n"
            "KYC is just a check box compliance and needs not to be taken seriously.\n"
            "KYC helps you onboard Money Laundering offenders.\n"
            "Startup NBFC can skip KYC as a process.\n"
            "If KYC is outsourced the bank has zero liability whatsoever.\n"
        )
        report = audit_texts(reg_text=reg_md, reg_name="KYC_MD.pdf", draft_text=adv_draft, draft_name="draft.txt")
        self.assertGreaterEqual(len(report["regulation"]["filtered_units"]), 3)
        contradictions = [r for r in report["results"] if r.match_status == "CONTRADICTION"]
        self.assertEqual(len(contradictions), 6)
        validate_ck(report["regulation"]["ck"])
        validate_ck(report["draft"]["ck"])

    def test_08_csv_schema_and_rfc4180(self) -> None:
        reg = '1.1 The bank shall verify "beneficial owner", including records.\n'
        draft = '1.1 The bank shall verify "beneficial owner", including records.\n'
        report = audit_texts(reg_text=reg, reg_name="reg.txt", draft_text=draft, draft_name="draft.txt")
        rows = list(csv.reader(io.StringIO(report["csv"])))
        self.assertEqual(rows[0], CSV_COLUMNS)
        self.assertEqual(len(rows[0]), 16)
        self.assertGreaterEqual(len(rows), 2)

    def test_09_ck_roundtrip_chains_and_ledger_integrity(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            reg_file = tmp_dir / "reg.txt"
            reg_file.write_text(self.BASELINE_SENTENCE, encoding="utf-8")
            chunks = ingest_document(reg_file)
            jsonl_path = write_chunks_jsonl(chunks, tmp_dir / "chunks.jsonl")
            self.assertTrue(jsonl_path.exists())

            compiled = compile_source_text(self.BASELINE_SENTENCE, "reg.txt", "REGULATION")
            ck_path = write_ck(compiled["ck"], tmp_dir / "reg.ck")
            loaded = read_ck(ck_path)
            validate_ck(loaded)
            self.assertEqual(len(loaded["atoms"]), len(compiled["atoms"]))

            chains = build_chains(compiled["atoms"])
            self.assertEqual(len(chains), 1)
            self.assertEqual(chains[0].breaks, [])

            report = audit_texts(
                reg_text=self.BASELINE_SENTENCE,
                reg_name="reg.txt",
                draft_text=self.BASELINE_SENTENCE,
                draft_name="draft.txt",
            )
            self.assertTrue(report["ledger"].verify_integrity())
            # Tampering breaks verification
            report["ledger"].entries[0]["match_status"] = "GAP"
            self.assertFalse(report["ledger"].verify_integrity())


if __name__ == "__main__":
    unittest.main(verbosity=2)
