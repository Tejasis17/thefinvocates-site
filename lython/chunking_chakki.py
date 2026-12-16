"""
=========================================================
CHAKKI — DOCUMENT INGESTION & STRUCTURAL CHUNKING LAYER
=========================================================

Prepares regulatory PDFs and draft TXT/DOCX documents for
Lython compilation while preserving page numbers, paragraph
boundaries, and source provenance. Uses `pypdf` / `pdfplumber`
when available and provides pure-Python DOCX (ZIP+XML) and
basic PDF stream extraction fallbacks with loud failure for
scanned/image-only PDFs.
"""

from __future__ import annotations

import json
import re
import xml.etree.ElementTree as ET
import zlib
from dataclasses import dataclass
from pathlib import Path
from typing import Dict, List, Optional
from zipfile import ZipFile

from parser import sha256_short, split_paragraphs


@dataclass(frozen=True)
class ChakkiChunk:
    chunk_id: str
    source_name: str
    page_number: int
    paragraph_index: int
    text: str
    source_hash: str

    def to_dict(self) -> Dict[str, object]:
        return {
            "chunk_id": self.chunk_id,
            "source_name": self.source_name,
            "page_number": self.page_number,
            "paragraph_index": self.paragraph_index,
            "text": self.text,
            "source_hash": self.source_hash,
        }


def extract_text_from_docx(path: Path) -> List[str]:
    """Extract paragraph strings from a `.docx` file using Python stdlib only."""
    with ZipFile(path, "r") as zf:
        if "word/document.xml" not in zf.namelist():
            raise ValueError(f"Invalid DOCX archive (missing word/document.xml): {path}")
        xml_bytes = zf.read("word/document.xml")

    root = ET.fromstring(xml_bytes)
    ns = {"w": "http://schemas.openxmlformats.org/wordprocessingml/2006/main"}
    paragraphs: List[str] = []
    for p_el in root.findall(".//w:body/w:p", ns):
        texts = [t_el.text for t_el in p_el.findall(".//w:t", ns) if t_el.text]
        joined = "".join(texts).strip()
        if joined:
            paragraphs.append(joined)
    return ["\n\n".join(paragraphs)]


def _extract_pdf_basic_streams(raw_bytes: bytes) -> List[str]:
    """
    Lightweight pure-Python PDF text stream extractor for uncompressed
    or FlateDecode text streams when `pypdf`/`pdfplumber` are absent.
    Fails loudly if no text operators are recoverable (e.g., scanned PDF).
    """
    text_fragments: List[str] = []
    # Scan FlateDecode streams and direct BT..ET blocks
    for match in re.finditer(rb"stream\r?\n(.*?)\r?\nendstream", raw_bytes, flags=re.DOTALL):
        stream_data = match.group(1)
        decoded: Optional[bytes] = None
        try:
            decoded = zlib.decompress(stream_data)
        except Exception:
            decoded = stream_data
        decoded_str = decoded.decode("latin-1", errors="ignore")
        for tj in re.findall(r"\(([^()]*)\)\s*Tj", decoded_str):
            text_fragments.append(tj)
        for tj_arr in re.findall(r"\[(.*?)\]\s*TJ", decoded_str, flags=re.DOTALL):
            inner = "".join(re.findall(r"\(([^()]*)\)", tj_arr))
            if inner:
                text_fragments.append(inner)

    joined = re.sub(r"\s+", " ", " ".join(text_fragments)).strip()
    if not joined:
        raise RuntimeError(
            "LOUD_FAIL: PDF contains no extractable text layer (likely scanned/compressed streams "
            "requiring pypdf/pdfplumber or OCR). Supply a text-based PDF, install pypdf, or provide TXT."
        )
    return [joined]


def extract_pages_from_pdf(path: Path) -> List[str]:
    """Extract per-page text from PDF via pypdf/pdfplumber/pymupdf, or pure-Python fallback."""
    try:
        import pypdf  # type: ignore

        reader = pypdf.PdfReader(str(path))
        pages = [(page.extract_text() or "").strip() for page in reader.pages]
        if any(pages):
            return pages
    except ImportError:
        pass

    try:
        import pdfplumber  # type: ignore

        with pdfplumber.open(str(path)) as pdf:
            pages = [(page.extract_text() or "").strip() for page in pdf.pages]
            if any(pages):
                return pages
    except ImportError:
        pass

    return _extract_pdf_basic_streams(path.read_bytes())


def ingest_document(path: str | Path) -> List[ChakkiChunk]:
    """Ingest TXT, MD, DOCX, or PDF into structured ChakkiChunks with provenance."""
    doc_path = Path(path)
    if not doc_path.exists():
        raise FileNotFoundError(f"Document not found: {doc_path}")

    suffix = doc_path.suffix.lower()
    if suffix in (".txt", ".md", ".ck"):
        pages = [doc_path.read_text(encoding="utf-8")]
    elif suffix == ".docx":
        pages = extract_text_from_docx(doc_path)
    elif suffix == ".pdf":
        pages = extract_pages_from_pdf(doc_path)
    else:
        raise ValueError(f"Unsupported file format '{suffix}'. Supported: .pdf, .docx, .txt, .md")

    chunks: List[ChakkiChunk] = []
    para_counter = 1
    for page_num, page_text in enumerate(pages, start=1):
        for para in split_paragraphs(page_text):
            chunks.append(
                ChakkiChunk(
                    chunk_id=f"CHK_{page_num:03d}_{para_counter:04d}",
                    source_name=doc_path.name,
                    page_number=page_num,
                    paragraph_index=para_counter,
                    text=para,
                    source_hash=sha256_short(para),
                )
            )
            para_counter += 1
    return chunks


def write_chunks_jsonl(chunks: List[ChakkiChunk], output_path: str | Path) -> Path:
    """Persist Chakki chunks as deterministic JSONL (`chunks.jsonl`)."""
    out = Path(output_path)
    out.parent.mkdir(parents=True, exist_ok=True)
    lines = [json.dumps(c.to_dict(), ensure_ascii=False) for c in chunks]
    out.write_text("\n".join(lines) + ("\n" if lines else ""), encoding="utf-8")
    return out
