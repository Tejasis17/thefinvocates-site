/**
 * =========================================================
 * DOCUMENT INGESTOR v0.6 (Client-Side PDF / DOCX / TXT / .CK / URL)
 * =========================================================
 * Extracts text deterministically in-browser:
 * - TXT / MD: UTF-8 File.text()
 * - .CK Cassette: Parses pre-compiled Lython JSON IR directly (zero re-parse)
 * - DOCX: Pure-JS ZIP parser + DecompressionStream + DOMParser (zip-bomb safe)
 * - PDF: pdf.js ES module with layout-aware header/footer stripping,
 *   footnote quarantine, soft-hyphen repair, column ordering, and loud fail
 *   on image-only/scanned PDFs.
 * - Live Circular URL: Temporary in-RAM fetch via configurable allowlisted
 *   CORS proxy (never stored in Git or disk).
 */

/**
 * Lightweight client-side line/paragraph preview splitter for uploaded text.
 * All deterministic legal parsing & Z3 verification run inside the private API
 * or local lython.exe console.
 */
function segmentDocumentWithGate(text, pageNumber = 1) {
  const paras = String(text || "")
    .replace(/\r\n/g, "\n")
    .split(/\n{2,}|\n(?=\s*(?:\d+(?:\.\d+)*|\([a-z0-9]+\)|[-•*])\s+)/)
    .map((p) => p.trim())
    .filter(Boolean);
  const units = paras.map((p, idx) => ({
    paragraph_id: idx + 1,
    sentence_id: 1,
    page_number: pageNumber,
    text: p,
  }));
  return { units, filteredUnits: [] };
}

let pdfjsLibPromise = null;

async function getPdfJs() {
  if (!pdfjsLibPromise) {
    // Load vendored local pdf.js (zero external CDN, works offline & behind corporate firewalls)
    pdfjsLibPromise = import("../vendor/pdfjs/pdf.min.mjs")
      .then((mod) => {
        if (mod.GlobalWorkerOptions) {
          mod.GlobalWorkerOptions.workerSrc = new URL("../vendor/pdfjs/pdf.worker.min.mjs", import.meta.url).href;
        }
        return mod;
      })
      .catch(() => null);
  }
  return pdfjsLibPromise;
}

const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;       // 25 MB raw file upload cap
const MAX_DECOMPRESSED_BYTES = 50 * 1024 * 1024; // 50 MB zip-bomb guard

export const ALLOWED_REGULATORY_HOSTS = [
  "rbi.org.in", "www.rbi.org.in", "rbidocs.rbi.org.in",
  "sebi.gov.in", "www.sebi.gov.in",
  "egazette.gov.in", "fiuindia.gov.in", "irdai.gov.in", "pfrda.org.in",
  "mca.gov.in", "npci.org.in", "cersai.org.in", "ckycindia.in",
  "mas.gov.sg", "www.mas.gov.sg", "fca.org.uk", "www.fca.org.uk",
  "bankofengland.co.uk", "fsb.org", "bis.org", "fatf-gafi.org",
  "thefinvocates.com", "www.thefinvocates.com",
];

const HYPHEN_WHITELIST = new Set([
  "anti-money", "high-risk", "low-risk", "medium-risk", "non-banking",
  "co-operative", "cross-border", "sub-section", "sub-clause", "self-regulatory",
  "third-party", "video-based", "walk-in", "beneficial-owner", "e-kyc", "v-cip", "e-pan",
]);

async function inflateRawBytes(compressedBytes) {
  if (typeof DecompressionStream === "undefined") {
    throw new Error("Browser does not support DecompressionStream for DOCX parsing. Please upload TXT or PDF.");
  }
  const ds = new DecompressionStream("deflate-raw");
  const writer = ds.writable.getWriter();
  writer.write(compressedBytes);
  writer.close();
  const reader = ds.readable.getReader();
  const chunks = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_DECOMPRESSED_BYTES) {
      try { await reader.cancel(); } catch {}
      throw new Error("LOUD_FAIL: DOCX decompressed payload exceeds 50 MB safety limit (possible zip bomb).");
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return out;
}

function extractXmlParagraphs(xmlText) {
  const xmlDoc = new DOMParser().parseFromString(xmlText, "application/xml");
  if (xmlDoc.getElementsByTagName("parsererror").length) {
    throw new Error("LOUD_FAIL: Malformed XML inside DOCX archive.");
  }
  const hasTables = xmlDoc.getElementsByTagNameNS("*", "tbl").length > 0;
  const hasTracked =
    xmlDoc.getElementsByTagNameNS("*", "ins").length > 0 ||
    xmlDoc.getElementsByTagNameNS("*", "del").length > 0;
  const pNodes = Array.from(xmlDoc.getElementsByTagNameNS("*", "p"));
  const paragraphs = [];
  for (const p of pNodes) {
    let line = "";
    const walk = (node) => {
      const local = node.localName || "";
      if (local === "del") return; // Never silently merge unaccepted deletions
      if (local === "t") {
        line += node.textContent || "";
      } else if (local === "tab") {
        line += " ";
      } else if (local === "br" || local === "cr") {
        line += "\n";
      } else if (node.childNodes) {
        for (const ch of node.childNodes) walk(ch);
      }
    };
    walk(p);
    const cleaned = line.replace(/[ \t]+/g, " ").trim();
    if (cleaned) paragraphs.push(cleaned);
  }
  return { paragraphs, hasTables, hasTracked };
}

export async function extractDocxText(arrayBuffer) {
  const bytes = new Uint8Array(arrayBuffer);
  const view = new DataView(arrayBuffer);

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

  const wanted = {
    "word/document.xml": null,
    "word/footnotes.xml": null,
    "word/endnotes.xml": null,
  };
  for (let i = 0; i < cdEntries; i++) {
    if (cdOffset + 46 > bytes.length || view.getUint32(cdOffset, true) !== 0x02014b50) break;
    const method = view.getUint16(cdOffset + 10, true);
    const compSize = view.getUint32(cdOffset + 20, true);
    const nameLen = view.getUint16(cdOffset + 28, true);
    const extraLen = view.getUint16(cdOffset + 30, true);
    const commentLen = view.getUint16(cdOffset + 32, true);
    const localHeaderOffset = view.getUint32(cdOffset + 42, true);
    if (cdOffset + 46 + nameLen > bytes.length) {
      throw new Error("LOUD_FAIL: Corrupted DOCX central directory entry.");
    }
    const fileName = decoder.decode(bytes.subarray(cdOffset + 46, cdOffset + 46 + nameLen));

    if (Object.prototype.hasOwnProperty.call(wanted, fileName)) {
      if (localHeaderOffset + 30 > bytes.length) {
        throw new Error("LOUD_FAIL: Corrupted DOCX local file header.");
      }
      const lhNameLen = view.getUint16(localHeaderOffset + 26, true);
      const lhExtraLen = view.getUint16(localHeaderOffset + 28, true);
      const dataStart = localHeaderOffset + 30 + lhNameLen + lhExtraLen;
      if (dataStart + compSize > bytes.length) {
        throw new Error("LOUD_FAIL: Truncated DOCX document payload.");
      }
      const slice = bytes.subarray(dataStart, dataStart + compSize);
      if (method === 0) {
        if (slice.byteLength > MAX_DECOMPRESSED_BYTES) {
          throw new Error("LOUD_FAIL: DOCX entry exceeds 50 MB safety limit.");
        }
        wanted[fileName] = slice;
      } else if (method === 8) {
        wanted[fileName] = await inflateRawBytes(slice);
      } else {
        throw new Error(`LOUD_FAIL: Unsupported DOCX compression method (${method}).`);
      }
    }
    cdOffset += 46 + nameLen + extraLen + commentLen;
  }

  if (!wanted["word/document.xml"]) {
    throw new Error("LOUD_FAIL: DOCX archive does not contain word/document.xml.");
  }

  const mainDoc = extractXmlParagraphs(decoder.decode(wanted["word/document.xml"]));
  const allParagraphs = [...mainDoc.paragraphs];
  const warnings = [];
  if (mainDoc.hasTables) warnings.push("tables detected — verify cell boundaries");
  if (mainDoc.hasTracked) warnings.push("tracked changes (<w:ins>/<w:del>) detected — deleted text excluded");

  if (wanted["word/footnotes.xml"]) {
    const fn = extractXmlParagraphs(decoder.decode(wanted["word/footnotes.xml"]));
    if (fn.paragraphs.length) allParagraphs.push("[FOOTNOTES]", ...fn.paragraphs);
  }
  if (wanted["word/endnotes.xml"]) {
    const en = extractXmlParagraphs(decoder.decode(wanted["word/endnotes.xml"]));
    if (en.paragraphs.length) allParagraphs.push("[ENDNOTES]", ...en.paragraphs);
  }
  if (!allParagraphs.length) {
    throw new Error("LOUD_FAIL: DOCX document contained no readable text paragraphs.");
  }
  return { text: allParagraphs.join("\n\n"), warnings };
}

function repairSoftHyphens(text) {
  return String(text || "").replace(/([A-Za-z]+)-\n([a-z]+)/g, (m, left, right) => {
    const combined = `${left.toLowerCase()}-${right.toLowerCase()}`;
    if (HYPHEN_WHITELIST.has(combined)) return `${left}-${right}`;
    return `${left}${right}`;
  });
}

function maskDigitsTemplate(line) {
  return String(line || "").replace(/\d+/g, "#").replace(/\s+/g, " ").trim().toLowerCase();
}

function reconstructStructuredLines(items, pageHeight) {
  const valid = (items || [])
    .map((it) => {
      const h = it.transform ? Math.hypot(Number(it.transform[0] || 0), Number(it.transform[1] || 0)) || 10 : 10;
      return {
        str: String(it.str || ""),
        x: it.transform ? Number(it.transform[4]) : 0,
        y: it.transform ? Number(it.transform[5]) : 0,
        w: Number(it.width || 0),
        h: h > 0 ? h : 10,
      };
    })
    .filter((it) => it.str.trim().length > 0);

  if (!valid.length) return { lines: [], modalFontSize: 10 };

  // Compute modal body font size
  const fontHist = new Map();
  for (const it of valid) {
    const bucket = Math.round(it.h * 2) / 2;
    fontHist.set(bucket, (fontHist.get(bucket) || 0) + it.str.trim().length);
  }
  let modalFontSize = 10;
  let bestWeight = -1;
  for (const [sz, w] of fontHist.entries()) {
    if (w > bestWeight) { bestWeight = w; modalFontSize = sz; }
  }

  // Cluster items into horizontal lines using |y_a - y_b| <= max(2.5, 0.35 * h)
  valid.sort((a, b) => (Math.abs(b.y - a.y) > Math.max(2.5, 0.35 * Math.min(a.h, b.h)) ? b.y - a.y : a.x - b.x));

  const lines = [];
  let curLine = null;
  for (const it of valid) {
    const tol = Math.max(2.5, 0.35 * (curLine ? curLine.fontSize : it.h));
    if (!curLine || Math.abs(it.y - curLine.y) > tol) {
      if (curLine) lines.push(curLine);
      curLine = { y: it.y, x: it.x, fontSize: it.h, items: [it], pageHeight };
    } else {
      curLine.items.push(it);
      curLine.fontSize = Math.max(curLine.fontSize, it.h);
    }
  }
  if (curLine) lines.push(curLine);

  // Detect aligned multi-column grid lines (gutter dx > 1.8 * h across >= 3 lines)
  let wideGapLineCount = 0;
  for (const ln of lines) {
    ln.items.sort((a, b) => a.x - b.x);
    let hasWide = false;
    for (let i = 1; i < ln.items.length; i++) {
      const prev = ln.items[i - 1];
      const next = ln.items[i];
      const dx = next.x - (prev.x + prev.w);
      if (dx > 2.2 * prev.h) { hasWide = true; break; }
    }
    if (hasWide) wideGapLineCount++;
  }
  const hasGridTable = wideGapLineCount >= 3;

  // Glyph-join kerning repair using dx = next.x - (prev.x + prev.w)
  return {
    modalFontSize,
    lines: lines.map((ln) => {
      let text = "";
      let prev = null;
      for (const it of ln.items) {
        const piece = it.str;
        if (!prev) {
          text = piece.replace(/^\s+/, "");
        } else {
          const dx = it.x - (prev.x + prev.w);
          if (dx < 0.06 * prev.h) {
            text += piece.replace(/^\s+/, "");
          } else if (dx > 1.8 * prev.h && hasGridTable) {
            text += "\t" + piece.replace(/^\s+/, "");
          } else {
            text += " " + piece.replace(/^\s+/, "");
          }
        }
        prev = it;
      }
      const cleaned = text.replace(/[ ]{2,}/g, " ").trim();
      return {
        text: cleaned,
        y: ln.y,
        x: ln.x,
        fontSize: ln.fontSize,
        relY: pageHeight > 0 ? 1 - ln.y / pageHeight : 0.5, // 0 = top, 1 = bottom
      };
    }),
  };
}

function unescapePdfString(s) {
  return s
    .replace(/\\n/g, "\n").replace(/\\r/g, "\r").replace(/\\t/g, "\t")
    .replace(/\\\(/g, "(").replace(/\\\)/g, ")").replace(/\\\\/g, "\\");
}

function extractPdfBasicFallback(arrayBuffer) {
  const raw = new TextDecoder("latin1").decode(new Uint8Array(arrayBuffer));
  const frags = [];
  for (const m of raw.matchAll(/\(((?:\\.|[^\\()])*)\)\s*Tj/g)) frags.push(unescapePdfString(m[1]));
  for (const m of raw.matchAll(/\[(.*?)\]\s*TJ/gs)) {
    for (const inner of m[1].matchAll(/\(((?:\\.|[^\\()])*)\)/g)) frags.push(unescapePdfString(inner[1]));
  }
  const text = frags.join(" ").replace(/\s+/g, " ").trim();
  if (!text) {
    throw new Error(
      "LOUD_FAIL: Unable to extract text from PDF (no embedded text layer or pdf.js offline). " +
      "Upload a text-based PDF or paste/upload TXT."
    );
  }
  return { text, pageTexts: [text], footnotes: [], strippedHeaders: [] };
}

export async function extractPdfText(arrayBuffer) {
  const pdfjs = await getPdfJs();
  if (!pdfjs) return extractPdfBasicFallback(arrayBuffer);

  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(arrayBuffer) });
  const pdf = await loadingTask.promise;
  const rawPages = [];
  const headerFooterCounts = new Map();

  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const viewport = page.getViewport({ scale: 1.0 });
    const content = await page.getTextContent();
    const structured = reconstructStructuredLines(content.items || [], viewport.height || 842);
    rawPages.push({ pageNumber: p, ...structured });
    for (const ln of structured.lines) {
      if (ln.relY < 0.06 || ln.relY > 0.94) {
        const tmpl = maskDigitsTemplate(ln.text);
        if (tmpl) headerFooterCounts.set(tmpl, (headerFooterCounts.get(tmpl) || 0) + 1);
      }
    }
  }

  const pageTexts = [];
  const footnotes = [];
  const strippedHeaders = [];

  for (const pg of rawPages) {
    const bodyLines = [];
    for (const ln of pg.lines) {
      const tmpl = maskDigitsTemplate(ln.text);
      const isBand = ln.relY < 0.06 || ln.relY > 0.94;
      const isRepeatingHeader = isBand && (headerFooterCounts.get(tmpl) || 0) >= 3;
      const isPageNum = isBand && /^(?:page\s*)?\d+(?:\s*(?:of|\/)\s*\d+)?$/i.test(ln.text);
      if (isRepeatingHeader || isPageNum) {
        strippedHeaders.push({ page: pg.pageNumber, text: ln.text });
        continue;
      }
      // Quarantine bottom-zone small-font footnotes so they never slice sentences across pages
      if (ln.relY > 0.72 && ln.fontSize <= pg.modalFontSize * 0.85 && /^\d+\s+[A-Za-z]/.test(ln.text)) {
        footnotes.push({ page: pg.pageNumber, text: ln.text });
        continue;
      }
      bodyLines.push(ln.text);
    }
    // H1: Stitch intra-page soft line wraps (lines not ending in .:;?! followed by continuation line)
    const stitchedBody = [];
    for (const rawLn of bodyLines) {
      const ln = rawLn.trim();
      if (!ln) continue;
      if (!stitchedBody.length) {
        stitchedBody.push(ln);
        continue;
      }
      const prev = stitchedBody[stitchedBody.length - 1];
      const prevEndsTerm = /[.!?:;]["”’)]*$/.test(prev);
      const nextStartsMarker = /^(?:\d+(?:\.\d+)*\.?|\([a-zA-Z0-9ivx]+\)|[A-Z]\.|Chapter\b|Annex(?:ure)?\b|Section\b|Part\b|Schedule\b|Appendix\b|[•\-*–—]\s+)/i.test(ln);
      const prevIsAllCaps = prev === prev.toUpperCase() && /[A-Z]/.test(prev) && prev.split(/\s+/).length <= 12;
      if ((!prevEndsTerm && !prevIsAllCaps && !nextStartsMarker) || /^[a-z,;)]/.test(ln)) {
        stitchedBody[stitchedBody.length - 1] = `${prev} ${ln}`;
      } else {
        stitchedBody.push(ln);
      }
    }
    const pageText = repairSoftHyphens(stitchedBody.join("\n")).trim();
    if (pageText) pageTexts.push(pageText);
  }

  if (!pageTexts.length) {
    throw new Error(
      "LOUD_FAIL: PDF appears to be scanned/image-only (zero extractable text characters). " +
      "Lython fails closed rather than guessing text."
    );
  }

  // Stitch sentences split across PDF page breaks
  const stitchedPages = [];
  for (let i = 0; i < pageTexts.length; i++) {
    let cur = pageTexts[i].replace(/\.{2}(?!\.)/g, ".").trim();
    if (stitchedPages.length > 0) {
      const prev = stitchedPages[stitchedPages.length - 1];
      const prevLines = prev.split("\n");
      const lastLine = prevLines[prevLines.length - 1].trim();
      const curLines = cur.split("\n");
      const firstLine = curLines[0].trim();
      const endsIncomplete = lastLine && !/[.!?:;]["”’)]*$/.test(lastLine);
      const startsContinuation = firstLine && /^[a-z,;)]/.test(firstLine);
      if (endsIncomplete && startsContinuation) {
        stitchedPages[stitchedPages.length - 1] = `${prev} ${firstLine}`;
        curLines.shift();
        cur = curLines.join("\n").trim();
      }
    }
    if (cur) stitchedPages.push(cur);
  }
  return { text: stitchedPages.join("\n\n"), pageTexts: stitchedPages, footnotes, strippedHeaders };
}

export function parseCkCassette(rawText, fileName) {
  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error(`LOUD_FAIL: '${fileName}' is not valid .ck JSON cassette data.`);
  }
  if (!parsed || !Array.isArray(parsed.paragraphs) || !Array.isArray(parsed.atoms)) {
    throw new Error(`LOUD_FAIL: '${fileName}' is missing required .ck cassette fields (paragraphs, atoms).`);
  }
  const reconstructedText = parsed.paragraphs.map((p) => p.text).join("\n\n");
  return {
    isCassette: true,
    ck: parsed,
    text: reconstructedText,
    name: parsed.source_name || fileName,
    units: parsed.paragraphs.map((p) => ({
      paragraph_id: p.paragraph_id,
      sentence_id: p.sentence_id,
      text: p.text,
      page_number: p.page_number || 1,
      section_ref: p.section_ref || `P${p.paragraph_id}`,
      char_start: 0,
      char_end: p.text.length,
      source_hash: p.source_hash || "",
      list_op: p.list_op || null,
      punctuation_inferred: Boolean(p.punctuation_inferred),
    })),
    filteredUnits: parsed.filtered_non_sentences || [],
    warnings: [`Loaded pre-compiled .ck cassette (schema ${parsed.ck_version || "legacy"}, SHA-256 ${(parsed.source_sha256 || "").slice(0, 12)}...)`],
  };
}

export async function fetchCircularFromUrl(rawUrl, proxyBaseUrl = "") {
  let urlObj;
  try {
    urlObj = new URL(String(rawUrl || "").trim());
  } catch {
    throw new Error("LOUD_FAIL: Invalid circular URL.");
  }
  if (urlObj.protocol !== "https:") {
    throw new Error("LOUD_FAIL: Only HTTPS regulatory URLs are permitted.");
  }
  const host = urlObj.hostname.toLowerCase();
  const allowed = ALLOWED_REGULATORY_HOSTS.some((h) => host === h || host.endsWith(`.${h}`));
  if (!allowed) {
    throw new Error(`LOUD_FAIL: Host '${host}' is not on the allowlisted regulatory domain list.`);
  }
  const target = proxyBaseUrl
    ? `${proxyBaseUrl.replace(/\/$/, "")}?url=${encodeURIComponent(urlObj.toString())}`
    : urlObj.toString();

  let resp;
  try {
    resp = await fetch(target, { method: "GET" });
  } catch {
    throw new Error(
      "LOUD_FAIL: Browser blocked cross-origin fetch (CORS) for this regulator URL. " +
      "Configure a stateless Cloudflare Worker CORS proxy, use Lython Desktop (.exe), or download and upload the PDF locally."
    );
  }
  if (!resp.ok) {
    throw new Error(`LOUD_FAIL: Regulator URL returned HTTP ${resp.status}.`);
  }
  const buf = await resp.arrayBuffer();
  if (buf.byteLength > MAX_UPLOAD_BYTES) {
    throw new Error("LOUD_FAIL: Remote circular exceeds 25 MB limit.");
  }
  const contentType = (resp.headers.get("content-type") || "").toLowerCase();
  const fileName = urlObj.pathname.split("/").pop() || "remote_circular.pdf";
  const fetchedAt = new Date().toISOString();

  if (contentType.includes("pdf") || fileName.toLowerCase().endsWith(".pdf")) {
    const { text, pageTexts, footnotes, strippedHeaders } = await extractPdfText(buf);
    const units = [];
    const filteredUnits = [];
    let pOffset = 0;
    pageTexts.forEach((pText, idx) => {
      const seg = segmentDocumentWithGate(pText, idx + 1);
      const pageUnits = seg.units.map((u) => ({ ...u, paragraph_id: u.paragraph_id + pOffset }));
      const pageFiltered = seg.filteredUnits.map((f) => ({ ...f, paragraph_id: f.paragraph_id + pOffset }));
      filteredUnits.push(...pageFiltered);
      units.push(...pageUnits);
      const maxU = pageUnits.length ? pageUnits[pageUnits.length - 1].paragraph_id : pOffset;
      const maxF = pageFiltered.length ? pageFiltered[pageFiltered.length - 1].paragraph_id : pOffset;
      pOffset = Math.max(pOffset, maxU, maxF);
    });
    return {
      text, name: fileName, units, filteredUnits,
      source_url: urlObj.toString(), fetched_at_utc: fetchedAt,
      warnings: [
        `Temporary in-RAM fetch from ${host} (${fetchedAt})`,
        ...(strippedHeaders.length ? [`${strippedHeaders.length} repeating headers/page-nums stripped`] : []),
        ...(footnotes.length ? [`${footnotes.length} footnotes quarantined`] : []),
      ],
    };
  }
  const text = new TextDecoder("utf-8").decode(buf);
  if (/<html/i.test(text) && !text.trim().startsWith("{")) {
    throw new Error("LOUD_FAIL: URL returned an HTML webpage or bot-wall rather than a direct PDF/TXT circular.");
  }
  const seg = segmentDocumentWithGate(text, 1);
  return {
    text, name: fileName, units: seg.units, filteredUnits: seg.filteredUnits,
    source_url: urlObj.toString(), fetched_at_utc: fetchedAt,
    warnings: [`Temporary in-RAM fetch from ${host} (${fetchedAt})`],
  };
}

export async function ingestUploadedFile(file, role = "REGULATION") {
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error(`LOUD_FAIL: File '${file.name}' (${(file.size / (1024 * 1024)).toFixed(1)} MB) exceeds the 25 MB client-side upload limit.`);
  }
  const ext = (file.name.split(".").pop() || "").toLowerCase();
  if (ext === "ck") {
    const raw = await file.text();
    return parseCkCassette(raw, file.name);
  }
  if (ext === "txt" || ext === "md") {
    const text = await file.text();
    if (!text.trim()) throw new Error(`LOUD_FAIL: Uploaded file '${file.name}' is empty.`);
    const seg = segmentDocumentWithGate(text, 1, { allowShortDirectives: role === "DRAFT" });
    return { text, name: file.name, units: seg.units, filteredUnits: seg.filteredUnits, warnings: [] };
  }
  if (ext === "docx") {
    const { text, warnings } = await extractDocxText(await file.arrayBuffer());
    const seg = segmentDocumentWithGate(text, 1, { allowShortDirectives: role === "DRAFT" });
    return { text, name: file.name, units: seg.units, filteredUnits: seg.filteredUnits, warnings };
  }
  if (ext === "pdf") {
    const { text, pageTexts, footnotes, strippedHeaders } = await extractPdfText(await file.arrayBuffer());
    const units = [];
    const filteredUnits = [];
    let pOffset = 0;
    pageTexts.forEach((pText, idx) => {
      const seg = segmentDocumentWithGate(pText, idx + 1, { allowShortDirectives: role === "DRAFT" });
      const pageUnits = seg.units.map((u) => ({ ...u, paragraph_id: u.paragraph_id + pOffset }));
      const pageFiltered = seg.filteredUnits.map((f) => ({ ...f, paragraph_id: f.paragraph_id + pOffset }));
      filteredUnits.push(...pageFiltered);
      units.push(...pageUnits);
      const maxU = pageUnits.length ? pageUnits[pageUnits.length - 1].paragraph_id : pOffset;
      const maxF = pageFiltered.length ? pageFiltered[pageFiltered.length - 1].paragraph_id : pOffset;
      pOffset = Math.max(pOffset, maxU, maxF);
    });
    const warnings = [];
    if (strippedHeaders && strippedHeaders.length) warnings.push(`${strippedHeaders.length} repeating headers/page numbers stripped`);
    if (footnotes && footnotes.length) warnings.push(`${footnotes.length} footnotes quarantined`);
    return { text, name: file.name, units, filteredUnits, warnings, per_page: pageTexts.map((t, idx) => [idx + 1, t]) };
  }
  throw new Error(`LOUD_FAIL: Unsupported format '.${ext}'. Accepted: .pdf, .docx, .txt, .md, .ck`);
}
