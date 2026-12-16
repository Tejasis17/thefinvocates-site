"""
=========================================================
server.py — ZERO-DEPENDENCY LOCAL WEB & API SERVER
=========================================================

Serves the static Finvocates Lython web application
(`index.html` + `web/`) and exposes `POST /api/audit` for
server-side Python compilation when self-hosting.
"""

from __future__ import annotations

import json
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any, Dict

from complAI import audit_texts

ROOT_DIR = Path(__file__).resolve().parent


class LythonRequestHandler(SimpleHTTPRequestHandler):
    """Serves static web assets and deterministic `/api/audit` JSON endpoint."""

    def do_POST(self) -> None:
        if self.path != "/api/audit":
            self.send_error(404, "Endpoint not found")
            return

        try:
            length = int(self.headers.get("Content-Length", "0"))
            raw = self.rfile.read(length)
            payload: Dict[str, Any] = json.loads(raw.decode("utf-8"))
            reg_text = str(payload.get("reg_text", "")).strip()
            draft_text = str(payload.get("draft_text", "")).strip()
            reg_name = str(payload.get("reg_name", "regulation.txt"))
            draft_name = str(payload.get("draft_name", "draft.txt"))

            if not reg_text or not draft_text:
                self._send_json(400, {"error": "Both reg_text and draft_text are required."})
                return

            report = audit_texts(
                reg_text=reg_text,
                reg_name=reg_name,
                draft_text=draft_text,
                draft_name=draft_name,
            )
            response = {
                "summary": report["summary"],
                "csv": report["csv"],
                "regulation_ck": report["regulation"]["ck"],
                "draft_ck": report["draft"]["ck"],
                "ledger": report["ledger"].entries,
                "results": [
                    {
                        "rule_id": r.rule_id,
                        "reg_paragraph": r.reg_paragraph,
                        "reg_sentence_id": r.reg_sentence_id,
                        "reg_sentence": r.reg_sentence,
                        "reg_atom_id": r.reg_atom_id,
                        "reg_atom": r.reg_atom,
                        "policy_reference": r.policy_reference,
                        "policy_sentence_id": r.policy_sentence_id,
                        "policy_sentence": r.policy_sentence,
                        "policy_atom_id": r.policy_atom_id,
                        "policy_atom": r.policy_atom,
                        "match_status": r.match_status,
                        "match_explanation": r.match_explanation,
                        "traceability": r.traceability,
                        "review_required": r.review_required,
                        "missing_components": r.missing_components,
                    }
                    for r in report["results"]
                ],
            }
            self._send_json(200, response)
        except Exception as exc:
            self._send_json(500, {"error": str(exc)})

    def _send_json(self, status: int, data: Dict[str, Any]) -> None:
        body = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


def run_server(host: str = "127.0.0.1", port: int = 8000) -> None:
    handler = partial(LythonRequestHandler, directory=str(ROOT_DIR))
    server = ThreadingHTTPServer((host, port), handler)
    print(f"The Finvocates — Lython server listening on http://{host}:{port}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "8000"))
    run_server(host="0.0.0.0" if "PORT" in os.environ else "127.0.0.1", port=port)
