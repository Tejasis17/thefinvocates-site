/**
 * =========================================================
 * DOCUMENT INGESTOR (Client-Side PDF / DOCX / TXT)
 * =========================================================
 * Extracts text deterministically in-browser:
 * - TXT / MD / CK: UTF-8 File.text()
 * - DOCX: Pure-JS ZIP local-header parser + DecompressionStream
 *   + DOMParser over word/document.xml (zero external deps)
 * - PDF: pdf.js ES module (jsDelivr) with pure-JS stream fallback
 *   and loud failure for scanned/image-only PDFs.
 */

import { segmentDocumentWithGate } from "./lython_core.js";

let pdfjsLibPromise = null;

async function getPdfJs() {
  if (!pdfjsLibPromise) {
    pdfjsLibPromise = import("https://cdn.jsdelivr.net/npm/pdfjs-dist@4.8.69/build/pdf.min.mjs")
      .then((mod) => {
        if (mod.GlobalWorkerOptions) {
          mod.GlobalWorkerOptions.workerSrc =
            "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.8.69/build/pdf.worker.min.mjs";
        }
        return mod;
      })
      .catch(() => null);
  }
  return pdfjsLibPromise;
}

async function inflateRawBytes(compressedBytes) {
  if (typeof DecompressionStream === "undefined") {
    throw new Error("Browser does not support DecompressionStream for DOCX parsing. Please upload TXT or PDF.");
  }
  const ds = new DecompressionStream("deflate-raw");
  const writer = ds.writable.getWriter();
  writer.write(compressedBytes);
  writer.close();
  const outBuf = await new Response(ds.readable).arrayBuffer();
  return new Uint8Array(outBuf);
}

/**
 * Extract word/document.xml text paragraphs from a .docx ArrayBuffer
 * by locating the End-of-Central-Directory and Central Directory entries.
 */
export async function extractDocxText(arrayBuffer) {
  const bytes = new Uint8Array(arrayBuffer);
  const view = new DataView(arrayBuffer);

  // Locate EOCD signature 0x06054b50 from end of file
  let eocdOffset = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65558); i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) {
    throw new Error("LOUD_FAIL: Invalid DOCX file (ZIP End-of-Central-Directory not found).");
  }

  const cdEntries = view.getUint16(eocdOffset + 10, true);
  let cdOffset = view.getUint32(eocdOffset + 16, true);
  const decoder = new TextDecoder("utf-8");

  let docXmlBytes = null;
  for (let i = 0; i < cdEntries; i++) {
    if (view.getUint32(cdOffset, true) !== 0x02014b50) break;
    const method = view.getUint16(cdOffset + 10, true);
    const compSize = view.getUint32(cdOffset + 20, true);
    const nameLen = view.getUint16(cdOffset + 28, true);
    const extraLen = view.getUint16(cdOffset + 30, true);
    const commentLen = view.getUint16(cdOffset + 32, true);
    const localHeaderOffset = view.getUint32(cdOffset + 42, true);
    const fileName = decoder.decode(bytes.subarray(cdOffset + 46, cdOffset + 46 + nameLen));

    if (fileName === "word/document.xml") {
      const lhNameLen = view.getUint16(localHeaderOffset + 26, true);
      const lhExtraLen = view.getUint16(localHeaderOffset + 28, true);
      const dataStart = localHeaderOffset + 30 + lhNameLen + lhExtraLen;
      const slice = bytes.subarray(dataStart, dataStart + compSize);
      if (method === 0) {
        docXmlBytes = slice;
      } else if (method === 8) {
        docXmlBytes = await inflateRawBytes(slice);
      } else {
        throw new Error(`LOUD_FAIL: Unsupported DOCX compression method (${method}).`);
      }
      break;
    }
    cdOffset += 46 + nameLen + extraLen + commentLen;
  }

  if (!docXmlBytes) {
    throw new Error("LOUD_FAIL: DOCX archive does not contain word/document.xml.");
  }

  const xmlText = decoder.decode(docXmlBytes);
  const xmlDoc = new DOMParser().parseFromString(xmlText, "application/xml");
  const pNodes = Array.from(xmlDoc.getElementsByTagNameNS("*", "p"));
  const paragraphs = [];
  for (const p of pNodes) {
    const tNodes = Array.from(p.getElementsByTagNameNS("*", "t"));
    const joined = tNodes.map((t) => t.textContent || "").join("").trim();
    if (joined) paragraphs.push(joined);
  }
  if (!paragraphs.length) {
    throw new Error("LOUD_FAIL: DOCX document contained no readable text paragraphs.");
  }
  return paragraphs.join("\n\n");
}

function reconstructLinesFromPdfItems(items) {
  const lines = [];
  let currentY = null;
  let buffer = [];
  for (const item of items) {
    const str = (item.str || "").trim();
    if (!str) continue;
    const y = item.transform ? Math.round(item.transform[5]) : null;
    if (currentY !== null && y !== null && Math.abs(y - currentY) > 4) {
      if (buffer.length) lines.push(buffer.join(" "));
      buffer = [str];
    } else {
      buffer.push(str);
    }
    if (y !== null) currentY = y;
  }
  if (buffer.length) lines.push(buffer.join(" "));
  return lines.join("\n");
}

function extractPdfBasicFallback(arrayBuffer) {
  const raw = new TextDecoder("latin1").decode(new Uint8Array(arrayBuffer));
  const frags = [];
  const tjMatches = raw.matchAll(/\(([^()]*)\)\s*Tj/g);
  for (const m of tjMatches) frags.push(m[1]);
  const arrMatches = raw.matchAll(/\[(.*?)\]\s*TJ/gs);
  for (const m of arrMatches) {
    for (const inner of m[1].matchAll(/\(([^()]*)\)/g)) frags.push(inner[1]);
  }
  const text = frags.join(" ").replace(/\s+/g, " ").trim();
  if (!text) {
    throw new Error(
      "LOUD_FAIL: Unable to extract text from PDF (no embedded text layer or pdf.js offline). " +
        "Upload a text-based PDF or paste/upload TXT."
    );
  }
  return { text, pageTexts: [text] };
}

export async function extractPdfText(arrayBuffer) {
  const pdfjs = await getPdfJs();
  if (!pdfjs) {
    return extractPdfBasicFallback(arrayBuffer);
  }
  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(arrayBuffer) });
  const pdf = await loadingTask.promise;
  const pageTexts = [];
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    const pageText = reconstructLinesFromPdfItems(content.items || []);
    if (pageText.trim()) pageTexts.push(pageText.trim());
  }
  if (!pageTexts.length) {
    throw new Error(
      "LOUD_FAIL: PDF appears to be scanned/image-only (zero extractable text characters). " +
        "Lython fails closed rather than guessing text."
    );
  }
  return { text: pageTexts.join("\n\n"), pageTexts };
}

export async function ingestUploadedFile(file) {
  const ext = (file.name.split(".").pop() || "").toLowerCase();
  if (ext === "txt" || ext === "md" || ext === "ck") {
    const text = await file.text();
    if (!text.trim()) throw new Error(`LOUD_FAIL: Uploaded file '${file.name}' is empty.`);
    const seg = segmentDocumentWithGate(text, 1);
    return { text, name: file.name, units: seg.units, filteredUnits: seg.filteredUnits };
  }
  if (ext === "docx") {
    const text = await extractDocxText(await file.arrayBuffer());
    const seg = segmentDocumentWithGate(text, 1);
    return { text, name: file.name, units: seg.units, filteredUnits: seg.filteredUnits };
  }
  if (ext === "pdf") {
    const { text, pageTexts } = await extractPdfText(await file.arrayBuffer());
    const units = [];
    const filteredUnits = [];
    let pOffset = 0;
    pageTexts.forEach((pText, idx) => {
      const seg = segmentDocumentWithGate(pText, idx + 1);
      const pageUnits = seg.units.map((u) => ({
        ...u,
        paragraph_id: u.paragraph_id + pOffset,
      }));
      seg.filteredUnits.forEach((f) => filteredUnits.push({ ...f, paragraph_id: f.paragraph_id + pOffset }));
      if (pageUnits.length) {
        pOffset = pageUnits[pageUnits.length - 1].paragraph_id;
        units.push(...pageUnits);
      }
    });
    return { text, name: file.name, units, filteredUnits };
  }
  throw new Error(`LOUD_FAIL: Unsupported format '.${ext}'. Accepted: .pdf, .docx, .txt, .md`);
}
