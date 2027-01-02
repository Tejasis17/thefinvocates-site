import {
  exportDocx as exportRemoteDocx,
  exportMapCsv as exportRemoteMapCsv,
  exportPdf as exportRemotePdf,
  generateCkCapsule as generateRemoteCk,
  getActiveEngine,
  liveCheck as remoteLiveCheck,
  resolveActiveEngine,
  runAudit as runRemoteAudit,
  runAuditWithProgress,
  verifyCkCapsule as verifyRemoteCk,
} from "./api_client.js?v=20261230v762hf";
import { DEMO_DRAFT_NAME, DEMO_DRAFT_TEXT, DEMO_REGULATION_NAME, DEMO_REGULATION_TEXT } from "./demo_data.js?v=20261222v06";
import { renderIrInspector, renderLedgerView, renderMatrixTable, renderRedlineView } from "./redliner.js?v=20270102v831";
import { fetchCircularFromUrl, ingestUploadedFile } from "./vendor_loader.js?v=20270102v831";
import {
  build5ColMappingRows,
  buildProvisoExceptionMap,
  extractMarkdownTablesAsText,
  extractOfficialDiscoveryQueries,
  MAP_5COL_HEADERS,
  render20ColCsv,
  render5ColCsv,
  renderWordRedlineHtml,
  stackCassettesByPrecedence,
} from "./v62_features.js?v=20261222v62";

const draftFileEl = document.getElementById("draft-file");
const regFileEl = document.getElementById("reg-file");
const draftParseEl = document.getElementById("draft-parse-indicator");
const regParseEl = document.getElementById("reg-parse-indicator");
const draftDictateBtn = document.getElementById("draft-dictate");
const regDictateBtn = document.getElementById("reg-dictate");
const draftStatusEl = document.getElementById("draft-status");
const regStatusEl = document.getElementById("reg-status");
const draftTextEl = document.getElementById("draft-text");
const regTextEl = document.getElementById("reg-text");

function setParseIndicator(el, mode, label = "") {
  if (!el) return;
  el.classList.remove("is-parsed", "is-error");
  if (mode === "parsing") {
    el.innerHTML = `<span class="parse-spinner" aria-hidden="true"></span><span>${escHtmlLocal(label || "Parsing...")}</span>`;
  } else if (mode === "parsed") {
    el.classList.add("is-parsed");
    el.innerHTML = `<span class="parse-tick" aria-hidden="true"><svg viewBox="0 0 16 16" width="10" height="10" fill="none" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="3,8.5 6.5,12 13,4.5"/></svg></span><span>${escHtmlLocal(label || "Parsed")}</span>`;
  } else if (mode === "error") {
    el.classList.add("is-error");
    const shortMsg = String(label || "Failed").slice(0, 48);
    el.innerHTML = `<span class="parse-err-dot" aria-hidden="true">!</span><span>${escHtmlLocal(shortMsg)}</span>`;
  } else {
    el.innerHTML = "";
  }
}

// v7.0: Temporary Circular URL Fetcher (RAM-only) + Live Typing Hint
const regUrlInput = document.getElementById("reg-url-input");
const regUrlFetchBtn = document.getElementById("reg-url-fetch");
const liveCheckBadge = document.getElementById("live-check-badge");

const loadDemoBtn = document.getElementById("btn-demo");
const runAuditBtn = document.getElementById("btn-run");
const clearBtn = document.getElementById("btn-clear");
const resultsSection = document.getElementById("results-section");
const errorBanner = document.getElementById("error-banner");
const auditProgressEl = document.getElementById("audit-progress");
const progStageEl = document.getElementById("prog-stage");
const progMetaEl = document.getElementById("prog-meta");
const progFillEl = document.getElementById("prog-fill");
const progDetailEl = document.getElementById("prog-detail");
const cancelAuditBtn = document.getElementById("btn-cancel-audit");
let activeAuditCancel = null;

if (cancelAuditBtn) {
  cancelAuditBtn.addEventListener("click", () => {
    if (activeAuditCancel) {
      activeAuditCancel.abort();
      activeAuditCancel = null;
    }
    cancelAuditBtn.classList.add("hidden");
  });
}

function showProgress(pct, stage, detail = "", indeterminate = false, elapsedSec = null) {
  if (!auditProgressEl || !progStageEl || !progMetaEl || !progFillEl || !progDetailEl) return;
  auditProgressEl.classList.remove("hidden");
  progStageEl.textContent = stage || "Working...";
  if (indeterminate) {
    progFillEl.classList.add("indeterminate");
    progFillEl.style.width = "";
  } else {
    progFillEl.classList.remove("indeterminate");
    progFillEl.style.width = `${Math.max(0, Math.min(100, Math.round(pct)))}%`;
  }
  const elStr = elapsedSec !== null ? `${Number(elapsedSec).toFixed(1)}s` : "";
  progMetaEl.textContent = indeterminate ? (elStr || "Reading...") : `${Math.round(pct)}%${elStr ? ` · ${elStr}` : ""}`;
  progDetailEl.textContent = detail || "";
}

function hideProgress() {
  if (!auditProgressEl || !progFillEl) return;
  auditProgressEl.classList.add("hidden");
  progFillEl.classList.remove("indeterminate");
}

const statMatched = document.getElementById("stat-matched");
const statPartial = document.getElementById("stat-partial");
const statContradiction = document.getElementById("stat-contradiction");
const statGap = document.getElementById("stat-gap");
const statReview = document.getElementById("stat-review");
const statCleaning = document.getElementById("stat-cleaning");
const v62MetaStrip = document.getElementById("v62-meta-strip");
const engineStatusPill = document.getElementById("engine-status-pill");
const engineStatusNote = document.getElementById("engine-status-note");
const engineStatusDl = document.getElementById("engine-status-dl");
const discoverBtn = document.getElementById("btn-discover");
const discoverBox = document.getElementById("discover-box");
const stackTierEl = document.getElementById("stack-tier");
const stackFileEl = document.getElementById("stack-file");
const stackClearBtn = document.getElementById("btn-stack-clear");
const stackStatusEl = document.getElementById("stack-status");

const redlinePanel = document.getElementById("panel-redline");
const map5ColPanel = document.getElementById("panel-5col");
const irPanel = document.getElementById("panel-ir");
const ledgerPanel = document.getElementById("panel-ledger");

const dlWordBtn = document.getElementById("dl-word");
const dl5ColCsvBtn = document.getElementById("dl-5col-csv");
const dlCsvBtn = document.getElementById("dl-csv");
const dlRegCkBtn = document.getElementById("dl-reg-ck");
const dlDraftCkBtn = document.getElementById("dl-draft-ck");
const dlLedgerBtn = document.getElementById("dl-ledger");
const printBtn = document.getElementById("btn-print");

const stackedLayers = [];

// Optional Cloudflare Worker CORS proxy URL (set in window.LYTHON_CORS_PROXY if deployed)
const CORS_PROXY_URL = typeof window !== "undefined" ? (window.LYTHON_CORS_PROXY || "") : "";

const state = {
  regName: "regulation.txt",
  draftName: "draft.txt",
  regSegmented: null,
  draftSegmented: null,
  regCassette: null,
  compiledRegCache: null,
  lastAudit: null,
  lastDraftText: "",
  lastBackendFindings: null,
  lastBackendUsed: false,
  matrixFilter: "ALL",
};

function renderEngineStatus(engine, customNote = "") {
  if (!engineStatusPill) return;
  if (engine.mode === "LOCAL") {
    engineStatusPill.textContent = "Zero-LLM · Local Offline · Zero Network Calls";
    if (engineStatusNote) engineStatusNote.textContent = customNote || "Connected to offline desktop console.";
    if (engineStatusDl) engineStatusDl.hidden = true;
  } else if (engine.mode === "CLOUD") {
    engineStatusPill.textContent = "Zero-LLM · RAM-Only Processing · Zero Data Retention";
    if (engineStatusNote) engineStatusNote.textContent = customNote || "Connected to private RAM-only API.";
    if (engineStatusDl) engineStatusDl.hidden = false;
  } else {
    engineStatusPill.textContent = "Zero-LLM · RAM-Only Processing · Zero Data Retention";
    if (engineStatusNote) engineStatusNote.textContent = customNote || "API offline or waking — retry shortly or use Desktop (.exe).";
    if (engineStatusDl) engineStatusDl.hidden = false;
  }
}

async function initEngineProbe() {
  const engine = await resolveActiveEngine((wakeMsg) => {
    if (engineStatusNote) engineStatusNote.textContent = wakeMsg;
  });
  renderEngineStatus(engine);
}
if (typeof window !== "undefined") {
  initEngineProbe();
}

function b64ToBlob(b64, mimeType) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mimeType });
}

function triggerBlobDownload(filename, blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function adaptBackendAuditResponse(apiRes, regText, draftText) {
  const results = apiRes.findings || [];
  // H1: ALWAYS build draftUnits directly from engine's canonical stitched_draft_paragraphs
  // (NEVER re-split raw textarea on \n and misalign P_k findings onto unstitched lines!)
  const stitchedParas = Array.isArray(apiRes.stitched_draft_paragraphs) ? apiRes.stitched_draft_paragraphs : [];
  let draftUnits = [];
  if (stitchedParas.length) {
    for (const p of stitchedParas) {
      const pId = Number(p.paragraph_id || String(p.para_id || "").replace(/\D+/g, "") || 1);
      const sents = Array.isArray(p.sentences) ? p.sentences : [];
      if (sents.length) {
        for (const s of sents) {
          draftUnits.push({
            paragraph_id: Number(s.paragraph_id || pId),
            sentence_id: Number(s.sentence_id || 1),
            text: String(s.text || "").trim(),
            punctuation_inferred: Boolean(s.punctuation_inferred),
            stem_expanded: Boolean(s.stem_expanded),
            list_polarity: s.list_polarity || null,
          });
        }
      } else if (p.text) {
        draftUnits.push({ paragraph_id: pId, sentence_id: 1, text: String(p.text).trim() });
      }
    }
  } else {
    // Fallback if older backend without stitched_draft_paragraphs: derive strictly from finding policy_sentence
    const seen = new Set();
    for (const f of results) {
      const refPart = String(f.policy_reference || "").split(":").slice(1).join(":");
      const pm = refPart.match(/P(\d+)/);
      if (pm && f.policy_sentence) {
        const pId = Number(pm[1]);
        const sId = Number(String(f.policy_sentence_id || "1").split(/[,+]/)[0]) || 1;
        const k = `${pId}:${sId}`;
        if (!seen.has(k)) {
          seen.add(k);
          draftUnits.push({ paragraph_id: pId, sentence_id: sId, text: String(f.policy_sentence).trim() });
        }
      }
    }
  }
  const regUnits = (apiRes.cassette && apiRes.cassette.units) || [];
  return {
    regulation: {
      source: state.regName,
      units: regUnits,
      atoms: (apiRes.cassette && apiRes.cassette.atoms) || [],
      definitions: (apiRes.cassette && apiRes.cassette.definitions) || [],
      filteredUnits: apiRes.pdf_cleaning_log || [],
      ck: apiRes.cassette || {},
    },
    draft: {
      source: state.draftName,
      units: draftUnits,
      atoms: [],
      definitions: [],
      filteredUnits: apiRes.draft_cleaning_log || [],
      ck: { source_name: state.draftName, draft_text_sha256_only: true },
    },
    stitched_draft_paragraphs: stitchedParas,
    results,
    ledger: apiRes.ledger || [],
    csv: apiRes.csv || "",
    summary: apiRes.summary || { MATCHED: 0, PARTIAL: 0, CONTRADICTION: 0, GAP: 0, REVIEW: 0, PDF_CLEANING_LOG: 0, SPELL_REPAIRS: 0 },
    pdf_cleaning_log: apiRes.pdf_cleaning_log || [],
    spell_repairs: apiRes.spell_repairs || [],
    findings_sha256: apiRes.findings_sha256 || "",
    determinism_level: apiRes.determinism_level || "D0",
    coverage_report: apiRes.coverage_report || null,
    review_questions: apiRes.review_questions || [],
    version: apiRes.version || "",
  };
}

function renderDisclosureAndQuestions(audit) {
  const discSlot = document.getElementById("panel-disclosure-slot");
  const qSlot = document.getElementById("panel-questions-slot");
  const qCountEl = document.getElementById("questions-count");
  if (discSlot) {
    const cov = audit.coverage_report || {};
    const rawWarnings = (cov.not_checked_warnings || []).filter(
      (w) => String(w || "").trim() && !/^(?:EXCLUDED_NON_NORMATIVE|S0_1_RULE_NOT_CHECKED)\b/i.test(String(w || "").trim())
    );
    const warnings = rawWarnings.length
      ? `${rawWarnings.slice(0, 5).join(" | ")}${rawWarnings.length > 5 ? ` (+${rawWarnings.length - 5} more in CSV/JSON export)` : ""}`
      : "None detected in plain text input";
    const normCount = Array.isArray(cov.aliases_and_repairs_applied)
      ? cov.aliases_and_repairs_applied.length
      : (audit.spell_repairs || []).length;
    const sha = cov.findings_sha256 || audit.findings_sha256 || "N/A";
    const det = cov.determinism_level || audit.determinism_level || "D0";
    discSlot.innerHTML = [
      `<div class="disclosure-row"><strong>Determinism Level:</strong> <span>${escHtmlLocal(det)}</span></div>`,
      `<div class="disclosure-row"><strong>Findings SHA-256:</strong> <code class="mono">${escHtmlLocal(sha)}</code></div>`,
      `<div class="disclosure-row"><strong>Regulation Paragraphs (In / Processed / Cleaning Log):</strong> ${escHtmlLocal(cov.reg_paragraphs_in ?? "N/A")} / ${escHtmlLocal(cov.reg_paragraphs_processed ?? "N/A")} / ${escHtmlLocal(cov.reg_paragraphs_cleaning_log ?? "N/A")}</div>`,
      `<div class="disclosure-row"><strong>Draft Paragraphs (In / Processed / Held REVIEW):</strong> ${escHtmlLocal(cov.draft_paragraphs_in ?? "N/A")} / ${escHtmlLocal(cov.draft_paragraphs_processed ?? "N/A")} / ${escHtmlLocal(cov.draft_paragraphs_held_review ?? "N/A")}</div>`,
      `<div class="disclosure-row"><strong>Normalizations Applied:</strong> ${normCount} deterministic kerning/spelling normalizations (full list in JSON/CSV export).</div>`,
      `<div class="disclosure-row"><strong>Not Checked / Input Warnings:</strong> ${escHtmlLocal(warnings)}</div>`,
      `<div class="disclosure-row"><strong>Scope Boundary:</strong> ${escHtmlLocal(cov.scope_boundary || "D0 strict deterministic verification only.")}</div>`,
    ].join("");
  }
  if (qSlot) {
    const qs = audit.review_questions || [];
    if (qCountEl) qCountEl.textContent = String(qs.length);
    if (!qs.length) {
      qSlot.innerHTML = '<p class="disclosure-empty">No open Q01&ndash;Q07 review questions for this audit run.</p>';
    } else {
      qSlot.innerHTML = qs
        .map((q) => {
          const allClauses = Array.isArray(q.affected_clauses) ? q.affected_clauses : [];
          const allPages = Array.isArray(q.affected_pages) ? q.affected_pages.filter((p) => Number(p) > 0) : [];
          const totalAffected = allClauses.length || allPages.length;
          let sampleRefs = "";
          if (allPages.length) {
            const shown = allPages.slice(0, 5).map((p) => `p. ${p}`).join(", ");
            const more = allPages.length > 5 ? ` · +${allPages.length - 5} more in CSV export` : "";
            sampleRefs = `e.g., ${shown}${more}`;
          } else if (allClauses.length) {
            const shownIds = (Array.isArray(q.rule_ids) && q.rule_ids.length ? q.rule_ids : allClauses)
              .slice(0, 5)
              .map((ref) => String(ref).replace(/^.*:/, ""))
              .join(", ");
            const more = allClauses.length > 5 ? ` · +${allClauses.length - 5} more in CSV export` : "";
            sampleRefs = `e.g., ${shownIds}${more}`;
          }
          const metaSuffix = totalAffected
            ? ` — ${totalAffected} clause${totalAffected === 1 ? "" : "s"} affected${sampleRefs ? ` (${sampleRefs})` : ""}`
            : "";
          return `<div class="question-row-inline">
            <span class="question-id">${escHtmlLocal(q.question_id || "")}</span>
            <span class="question-text">${escHtmlLocal(q.question || "")}</span>
            <span class="question-meta-inline">${escHtmlLocal(metaSuffix)}</span>
          </div>`;
        })
        .join("");
    }
  }
}

function showError(msg) {
  if (!errorBanner) return;
  errorBanner.textContent = msg;
  errorBanner.classList.remove("hidden");
}

function clearError() {
  if (!errorBanner) return;
  errorBanner.textContent = "";
  errorBanner.classList.add("hidden");
}

function downloadBlob(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function handleFileUpload(inputEl, textEl, statusEl, parseEl, targetKey) {
  const file = inputEl && inputEl.files?.[0];
  if (!file) return;
  clearError();
  if (statusEl) {
    statusEl.classList.remove("error");
    statusEl.textContent = `Extracting ${file.name}...`;
  }
  setParseIndicator(parseEl, "parsing", "Parsing...");
  showProgress(0, `Reading ${targetKey === "reg" ? "governing document" : "draft"}: ${file.name}`, "Extracting text in browser RAM...", true, 0);
  try {
    const ingested = await ingestUploadedFile(file, targetKey === "reg" ? "REGULATION" : "DRAFT");
    hideProgress();
    if (textEl) textEl.value = ingested.text;
    const pageCount = Array.isArray(ingested.per_page) ? ingested.per_page.length : 0;
    if (targetKey === "reg") {
      state.regName = ingested.name;
      state.regSegmented = { units: ingested.units, filteredUnits: ingested.filteredUnits || [] };
      state.regPerPage = Array.isArray(ingested.per_page) ? ingested.per_page : null;
      state.regCassette = ingested.isCassette ? ingested.cassette : null;
      state.compiledRegCache = state.regCassette || null;
    } else {
      state.draftName = ingested.name;
      state.draftSegmented = { units: ingested.units, filteredUnits: ingested.filteredUnits || [] };
      state.draftPerPage = Array.isArray(ingested.per_page) ? ingested.per_page : null;
    }
    setParseIndicator(parseEl, "parsed", pageCount > 1 ? `Parsed · ${pageCount} pp` : "Parsed");
    const skipped = (ingested.filteredUnits || []).length;
    const warnSuffix = (ingested.warnings && ingested.warnings.length) ? ` — Note: ${ingested.warnings.join("; ")}` : "";
    if (statusEl) {
      if (ingested.isCassette) {
        statusEl.textContent = `Cassette loaded: ${ingested.name} (${ingested.units.length} statutory sentences, ${(ingested.cassette.atoms || []).length} compiled atoms — zero re-parse)`;
      } else {
        statusEl.textContent = `Loaded ${ingested.name} (${ingested.units.length} complete sentences; ${skipped} lines in Cleaning Log)${warnSuffix}`;
      }
    }
  } catch (err) {
    hideProgress();
    const errMsg = err.message || String(err);
    setParseIndicator(parseEl, "error", "Parse error");
    if (statusEl) {
      statusEl.classList.add("error");
      statusEl.textContent = errMsg;
    }
    showError(errMsg);
  }
}

if (regFileEl) regFileEl.addEventListener("change", () => handleFileUpload(regFileEl, regTextEl, regStatusEl, regParseEl, "reg"));
if (draftFileEl) draftFileEl.addEventListener("change", () => handleFileUpload(draftFileEl, draftTextEl, draftStatusEl, draftParseEl, "draft"));

if (regUrlFetchBtn && regUrlInput) {
  regUrlFetchBtn.addEventListener("click", async () => {
    const rawUrl = regUrlInput.value.trim();
    if (!rawUrl) {
      showError("LOUD_FAIL: Paste an official regulator circular URL (e.g. from rbi.org.in or sebi.gov.in) first.");
      return;
    }
    clearError();
    if (regStatusEl) {
      regStatusEl.classList.remove("error");
      regStatusEl.textContent = "Fetching circular temporarily into browser RAM...";
    }
    setParseIndicator(regParseEl, "parsing", "Parsing...");
    regUrlFetchBtn.disabled = true;
    try {
      const fetched = await fetchCircularFromUrl(rawUrl, CORS_PROXY_URL);
      if (regTextEl) regTextEl.value = fetched.text;
      state.regName = fetched.name;
      state.regSegmented = { units: fetched.units, filteredUnits: fetched.filteredUnits || [] };
      state.regCassette = null;
      state.compiledRegCache = null;
      setParseIndicator(regParseEl, "parsed", "Parsed");
      const warnSuffix = fetched.warnings && fetched.warnings.length ? ` — ${fetched.warnings.join("; ")}` : "";
      if (regStatusEl) regStatusEl.textContent = `RAM Circular Loaded: ${fetched.name} (${fetched.units.length} complete sentences)${warnSuffix}`;
    } catch (err) {
      setParseIndicator(regParseEl, "error", "Fetch error");
      if (regStatusEl) {
        regStatusEl.classList.add("error");
        regStatusEl.textContent = err.message || String(err);
      }
      showError(err.message || String(err));
    } finally {
      regUrlFetchBtn.disabled = false;
    }
  });
}

if (regTextEl) {
  regTextEl.addEventListener("input", () => {
    state.regSegmented = null;
    state.regCassette = null;
    state.compiledRegCache = null;
    if (!regTextEl.value.trim()) setParseIndicator(regParseEl, "idle");
  });
}

let liveDebounceTimer = null;
let lastRenderedAuditHash = "";
if (draftTextEl) draftTextEl.addEventListener("input", () => {
  state.draftSegmented = null;
  if (!draftTextEl.value.trim()) setParseIndicator(draftParseEl, "idle");
  if (!liveCheckBadge) return;
  clearTimeout(liveDebounceTimer);
  liveDebounceTimer = setTimeout(async () => {
    const regText = regTextEl.value.trim();
    const draftVal = draftTextEl.value.trim();
    const engine = getActiveEngine();
    if (!draftVal || (!regText && !state.regCassette) || engine.mode === "DISCONNECTED") {
      liveCheckBadge.classList.add("hidden");
      return;
    }
    try {
      const lines = draftVal.split(/\n+/).map((l) => l.trim()).filter(Boolean);
      const lastSentence = lines[lines.length - 1] || draftVal;
      if (lastSentence.split(/\s+/).length < 4) return;
      const live = await remoteLiveCheck({
        sentence: lastSentence,
        reg_text: regText,
        reg_name: state.regName,
        cassette: state.regCassette && state.regCassette.schema_version === "6.0" ? state.regCassette : null,
      });
      const alerts = live.top_alerts || [];
      const hasCtr = (live.contradictions || 0) > 0;
      const hasPartial = alerts.some((a) => a.match_status === "PARTIAL");
      const hasMatch = (live.matched || 0) > 0;
      liveCheckBadge.classList.remove("hidden", "live-contradiction", "live-partial", "live-matched");
      if (hasCtr) {
        liveCheckBadge.classList.add("live-contradiction");
        liveCheckBadge.textContent = `Live Guard: Potential contradiction detected on latest sentence (${live.contradictions} alert${live.contradictions === 1 ? "" : "s"})`;
      } else if (hasPartial) {
        liveCheckBadge.classList.add("live-partial");
        liveCheckBadge.textContent = "Live Guard: Latest sentence may need tighter wording";
      } else if (hasMatch) {
        liveCheckBadge.classList.add("live-matched");
        liveCheckBadge.textContent = "Live Guard: Latest sentence aligns with loaded statute";
      } else {
        liveCheckBadge.classList.add("hidden");
      }
    } catch {
      liveCheckBadge.classList.add("hidden");
    }
  }, 450);
});

function escHtmlLocal(s) {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function render5ColMappingTab(container, audit) {
  if (!container) return;
  const rows = build5ColMappingRows(audit.draft.units, audit.results);
  if (!rows.length) {
    container.innerHTML = '<div class="card"><p class="hint">No complete draft sentences available to map.</p></div>';
    return;
  }
  const head = MAP_5COL_HEADERS.map((h) => `<th>${escHtmlLocal(h)}</th>`).join("");
  const body = rows.map((r) => `<tr>
    <td class="mono">${escHtmlLocal(r["Sr No"])}</td>
    <td>${escHtmlLocal(r["Draft Sentence"])}</td>
    <td class="mono">${escHtmlLocal(r["Source Clause"])}</td>
    <td>${escHtmlLocal(r["Verbatim of Clause"])}</td>
    <td><span class="badge badge-${escHtmlLocal(r.Verdict === "NO DIRECT RULE MATCHED" ? "REVIEW" : r.Verdict)}">${escHtmlLocal(r.Verdict)}</span></td>
  </tr>`).join("");
  container.innerHTML = `<div class="table-wrap"><table class="matrix-table"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
}

if (discoverBtn && discoverBox) {
  discoverBtn.addEventListener("click", () => {
    const combined = `${draftTextEl.value}\n${regTextEl.value}`.trim();
    if (!combined) {
      showError("Paste draft or statute text first so Lython can extract official regulator PDF search queries.");
      return;
    }
    const qs = extractOfficialDiscoveryQueries(combined);
    if (!qs.length) {
      discoverBox.innerHTML = '<span class="hint">No specific RBI/SEBI/India Code citations detected yet.</span>';
    } else {
      discoverBox.innerHTML = `<div style="font-size:0.78rem;margin-bottom:4px;"><strong>Official Domain Queries (Zero LLM):</strong></div>` +
        qs.map((q) => `<div style="margin:3px 0;font-size:0.78rem;"><a href="${escHtmlLocal(q.searchUrl)}" target="_blank" rel="noopener noreferrer">${escHtmlLocal(q.domain)} — ${escHtmlLocal(q.trigger)}</a> <span class="mono" style="color:var(--ash);">(${escHtmlLocal(q.query)})</span></div>`).join("");
    }
    discoverBox.classList.remove("hidden");
  });
}

if (stackFileEl && stackTierEl && stackClearBtn && stackStatusEl) {
  stackFileEl.addEventListener("change", async () => {
    const file = stackFileEl.files?.[0];
    if (!file) return;
    try {
      const txt = await file.text();
      let ck = null;
      let rawText = "";
      try {
        ck = JSON.parse(txt);
      } catch {
        rawText = txt;
      }
      stackedLayers.push({ tier: stackTierEl.value, name: file.name, ck, rawText });
      const stacked = stackCassettesByPrecedence(stackedLayers);
      if (regTextEl) regTextEl.value = stacked.text;
      state.regName = stacked.name;
      state.regSegmented = null;
      state.regCassette = null;
      state.compiledRegCache = null;
      setParseIndicator(regParseEl, "parsed", `Parsed · ${stacked.layerCount} stacked`);
      stackStatusEl.textContent = `Stacked ${stacked.layerCount} layer(s) by precedence: ${stacked.labels.join(" > ")}`;
      stackStatusEl.classList.remove("hidden");
      stackClearBtn.textContent = `Clear Stack (${stacked.layerCount})`;
      stackClearBtn.hidden = false;
      stackFileEl.value = "";
    } catch (err) {
      showError(`LOUD_FAIL: Could not stack cassette — ${err.message || String(err)}`);
    }
  });
  stackClearBtn.addEventListener("click", () => {
    stackedLayers.length = 0;
    stackClearBtn.textContent = "Clear Stack (0)";
    stackClearBtn.hidden = true;
    stackStatusEl.classList.add("hidden");
  });
}

async function executeAudit() {
  clearError();
  let regText = regTextEl.value.trim();
  const draftText = draftTextEl.value.trim();
  if ((!regText && !state.regCassette) || !draftText) {
    showError("LOUD_FAIL: Both Input 1 (Your Draft Document) and Input 2 (Statute / Regulation or .ck Cassette) are required.");
    return;
  }

  try {
    // v6.2: Auto-compile Markdown/pipe tables into deterministic IF-THEN rule sentences
    const tableRules = regText ? extractMarkdownTablesAsText(regText) : [];
    const effectiveRegText = tableRules.length ? `${regText}\n\n${tableRules.join("\n\n")}` : regText;
    const effectiveRegUnits = tableRules.length ? null : state.regSegmented;

    const engine = getActiveEngine();
    if (engine.mode === "DISCONNECTED") {
      // Retry engine probe once (handles cold-start wake-up on free-tier hosts)
      const retried = await resolveActiveEngine((wakeMsg) => {
        if (engineStatusNote) engineStatusNote.textContent = wakeMsg;
      });
      renderEngineStatus(retried);
      if (retried.mode === "DISCONNECTED") {
        throw new Error("Engine offline — launch lython.exe locally for offline audits, or start the hosted verification API.");
      }
    }

    const activeEngine = getActiveEngine();
    state.lastDraftText = draftText;
    state.lastBackendUsed = false;
    state.lastBackendFindings = null;
    if (runAuditBtn) {
      runAuditBtn.disabled = true;
      runAuditBtn.textContent = "Auditing...";
    }
    const t0 = performance.now();
    activeAuditCancel = new AbortController();
    if (cancelAuditBtn) cancelAuditBtn.classList.remove("hidden");
    showProgress(2, "Starting deterministic audit...", activeEngine.mode === "LOCAL" ? "Local offline lython.exe (127.0.0.1 · no timeout)" : "RAM-only verification API (no total timeout)", false, 0);
    renderEngineStatus(
      activeEngine,
      activeEngine.mode === "LOCAL"
        ? "Running deterministic audit on local lython.exe (127.0.0.1)..."
        : "Running deterministic audit on RAM-only API..."
    );

    const apiRes = await runAuditWithProgress(
      {
        reg_text: effectiveRegText,
        reg_name: state.regName,
        cassette: state.regCassette && state.regCassette.schema_version === "6.0" ? state.regCassette : null,
        draft_text: draftText,
        draft_name: state.draftName,
        reg_per_page: state.regPerPage || null,
        draft_per_page: state.draftPerPage || null,
      },
      ({ pct, stage, detail }) => {
        showProgress(pct, stage, detail, false, (performance.now() - t0) / 1000);
      },
      activeAuditCancel.signal
    );
    const totalSec = (performance.now() - t0) / 1000;
    showProgress(100, "Audit complete", `${(apiRes.findings || []).length} findings verified · SHA-256 ledger locked`, false, totalSec);
    const audit = adaptBackendAuditResponse(apiRes, effectiveRegText, draftText);
    audit.ledger_verified = Boolean(apiRes.ledger_verified);
    state.lastBackendFindings = apiRes.findings || [];
    state.lastBackendUsed = true;
    renderEngineStatus(activeEngine);
    state.lastAudit = audit;
    state.compiledRegCache = audit.regulation;

    // v6.2: Proviso & Carve-out tree count
    const provisoMap = buildProvisoExceptionMap(audit.regulation.units || []);
    const cleaningCount = (audit.regulation.filteredUnits || []).length;

    // v7.6.1: Centered enlarged 260x260 Draft-Scoped Donut, unified Draft Clause KPIs & minimalist Circular Coverage Snapshot
    const isH02Orphan = (f) => String((f && f.rule_id) || "").startsWith("H02_ORPHAN_") || String((f && f.reg_atom_id) || "") === "H02_ORPHAN";
    const apiFindings = Array.isArray(apiRes.findings) ? apiRes.findings : [];
    const covObj = apiRes.coverage_report || {};
    const sObj = apiRes.summary || {};
    const dcs = covObj.draft_clause_summary || null;
    const hasBackendH02Split = Object.prototype.hasOwnProperty.call(covObj, "h02_orphan_count");
    const h02OrphanCount = hasBackendH02Split
      ? Number(covObj.h02_orphan_count || 0)
      : apiFindings.filter((f) => f && f.match_status === "REVIEW" && isH02Orphan(f)).length;
    const fallbackReviewExec = hasBackendH02Split
      ? Number(sObj.REVIEW || 0)
      : Math.max(0, Number(sObj.REVIEW || 0) - h02OrphanCount);

    const dcAligned = dcs ? Number(dcs.MATCHED || 0) : Number(sObj.MATCHED || 0);
    const dcConflicts = dcs ? Number(dcs.CONTRADICTION || 0) : Number(sObj.CONTRADICTION || 0);
    const dcRevision = dcs ? Number(dcs.PARTIAL || 0) : Number(sObj.PARTIAL || 0);
    const dcReview = dcs ? Number(dcs.REVIEW || 0) : fallbackReviewExec;
    const dcTotal = dcAligned + dcConflicts + dcRevision + dcReview;
    const svoTotal = Number(sObj.MATCHED || 0) + Number(sObj.CONTRADICTION || 0) + Number(sObj.PARTIAL || 0) + fallbackReviewExec + Number(sObj.GAP || 0);
    const inScopeGaps = dcs ? Number(dcs.in_scope_gaps || 0) : Number(sObj.GAP || 0);
    const reconObj = covObj.reconciliation || {};
    const iosCount = dcs
      ? Number(dcs.internal_out_of_scope || 0)
      : Number(reconObj.internal_out_of_scope || 0) + (hasBackendH02Split ? 0 : h02OrphanCount);

    if (statMatched) statMatched.textContent = dcAligned;
    if (statPartial) statPartial.textContent = dcRevision;
    if (statContradiction) statContradiction.textContent = dcConflicts;
    if (statGap) statGap.textContent = inScopeGaps;
    if (statReview) statReview.textContent = dcReview;
    if (statCleaning) statCleaning.textContent = cleaningCount;

    const unitSubEl = document.getElementById("audit-unit-subheader");
    if (unitSubEl) {
      unitSubEl.textContent = `${dcTotal} draft clauses evaluated (${svoTotal.toLocaleString()} SVO checks verified)`;
    }

    const renderSig = String((covObj && covObj.findings_sha256) || (audit.ledger && audit.ledger.findings_sha256) || "");
    if (renderSig && renderSig === lastRenderedAuditHash && resultsSection && !resultsSection.classList.contains("hidden")) {
      return;
    }
    const donutEl = document.getElementById("lython-compliance-donut");
    const tooltipEl = document.getElementById("lython-donut-tooltip");
    const legendEl = document.getElementById("donut-legend-strip");
    const covStripEl = document.getElementById("circular-coverage-strip");
    if (donutEl) {
      const total = Math.max(1, dcTotal);
      const topIdsMap = (dcs && dcs.top_clause_ids) || {};
      const r = 84;
      const circ = 2 * Math.PI * r;
      const slices = [
        { key: "MATCHED", label: "Aligned", val: dcAligned, color: "#1E7E34" },
        { key: "CONTRADICTION", label: "Potential Conflicts", val: dcConflicts, color: "#9B1C1C" },
        { key: "PARTIAL", label: "Needs Revision", val: dcRevision, color: "#B45309" },
        { key: "REVIEW", label: "Needs Review", val: dcReview, color: "#475569" },
      ];
      let offset = 0;
      const arcs = slices
        .filter((sl) => sl.val > 0)
        .map((sl) => {
          const frac = sl.val / total;
          const pct = (frac * 100).toFixed(1);
          const dash = frac * circ;
          const ids = Array.isArray(topIdsMap[sl.key]) && topIdsMap[sl.key].length ? topIdsMap[sl.key].slice(0, 6).join(", ") : "";
          const tipText = `${sl.label}: ${sl.val} (${pct}%)${ids ? ` — ${ids}` : ""}`;
          const seg = `<circle class="donut-slice" cx="110" cy="110" r="${r}" fill="none" stroke="${sl.color}" stroke-width="26" stroke-dasharray="${dash.toFixed(2)} ${circ.toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 110 110)" style="cursor:pointer;" data-label="${escHtmlLocal(sl.label)}" data-count="${sl.val}" data-pct="${pct}" data-ids="${escHtmlLocal(ids)}"><title>${escHtmlLocal(tipText)}</title></circle>`;
          offset += dash;
          return seg;
        })
        .join("");
      const bgRing = (dcTotal === 0)
        ? `<circle cx="110" cy="110" r="${r}" fill="none" stroke="#E5E5E3" stroke-width="26" />`
        : "";
      const draftSvg = `<div style="display:flex;flex-direction:column;align-items:center;gap:8px;"><svg viewBox="0 0 220 220" style="width:168px;height:168px;max-height:none;flex-shrink:0;display:block;margin:0 auto;" role="img" aria-label="Draft Accuracy: ${dcAligned} of ${total} Aligned">${bgRing}${arcs}<circle cx="110" cy="110" r="62" fill="#FFFFFF" /><text x="110" y="108" text-anchor="middle" font-family="Lora, Georgia, serif" font-size="36" font-weight="700" fill="#171614">${dcAligned}/${total}</text><text x="110" y="134" text-anchor="middle" font-family="Inter, sans-serif" font-size="16" fill="#615c55">Aligned</text></svg><div style="font-family:Inter,sans-serif;font-size:0.84rem;font-weight:600;color:#171614;line-height:1.2;">Draft Accuracy</div></div>`;

      // v8.2.0 Part 5.2 + v8.3.2: Second side-by-side gauge — Circular Coverage (168x168 crisp)
      const alCirc = (covObj.accounting_ledger && covObj.accounting_ledger.circular) || null;
      let covSvg = "";
      if (alCirc) {
        const cCov = Number(alCirc.covered_rules || 0);
        const cBoard = Number(alCirc.board_policy_gaps || 0);
        const cSop = Number(alCirc.operational_sop_gaps || 0);
        const cTot = Math.max(1, cCov + cBoard + cSop);
        const cSlices = [
          { label: "Covered", val: cCov, color: "#1E7E34" },
          { label: "Board / Policy Gaps", val: cBoard, color: "#9B1C1C" },
          { label: "Operational / SOP Gaps", val: cSop, color: "#64748B" },
        ];
        let cOff = 0;
        const cArcs = cSlices
          .filter((sl) => sl.val > 0)
          .map((sl) => {
            const frac = sl.val / cTot;
            const pct = (frac * 100).toFixed(1);
            const dash = frac * circ;
            const seg = `<circle class="donut-slice" cx="110" cy="110" r="${r}" fill="none" stroke="${sl.color}" stroke-width="26" stroke-dasharray="${dash.toFixed(2)} ${circ.toFixed(2)}" stroke-dashoffset="${(-cOff).toFixed(2)}" transform="rotate(-90 110 110)" style="cursor:pointer;" data-label="${escHtmlLocal(sl.label)}" data-count="${sl.val}" data-pct="${pct}" data-ids=""><title>${escHtmlLocal(`${sl.label}: ${sl.val} (${pct}%)`)}</title></circle>`;
            cOff += dash;
            return seg;
          })
          .join("");
        const cBg = (cCov + cBoard + cSop === 0) ? `<circle cx="110" cy="110" r="${r}" fill="none" stroke="#E5E5E3" stroke-width="26" />` : "";
        covSvg = `<div style="display:flex;flex-direction:column;align-items:center;gap:8px;"><svg viewBox="0 0 220 220" style="width:168px;height:168px;max-height:none;flex-shrink:0;display:block;margin:0 auto;" role="img" aria-label="Circular Coverage: ${cCov} of ${cTot} Covered">${cBg}${cArcs}<circle cx="110" cy="110" r="62" fill="#FFFFFF" /><text x="110" y="108" text-anchor="middle" font-family="Lora, Georgia, serif" font-size="36" font-weight="700" fill="#171614">${cCov}/${cTot}</text><text x="110" y="134" text-anchor="middle" font-family="Inter, sans-serif" font-size="16" fill="#615c55">Covered</text></svg><div style="font-family:Inter,sans-serif;font-size:0.84rem;font-weight:600;color:#171614;line-height:1.2;">Circular Coverage</div></div>`;
      }
      donutEl.innerHTML = covSvg
        ? `<div class="dual-gauge-row" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:24px;align-items:center;justify-items:center;margin-bottom:20px;overflow:visible;width:100%;max-width:520px;margin-left:auto;margin-right:auto;">${draftSvg}${covSvg}</div>`
        : draftSvg;

      if (tooltipEl) {
        donutEl.querySelectorAll(".donut-slice").forEach((el) => {
          el.addEventListener("mouseenter", () => {
            const lbl = el.getAttribute("data-label") || "";
            const cnt = el.getAttribute("data-count") || "0";
            const pct = el.getAttribute("data-pct") || "0";
            const ids = el.getAttribute("data-ids") || "";
            tooltipEl.innerHTML = `<strong>${escHtmlLocal(lbl)}</strong>: ${cnt} draft clause(s) (${pct}%)${ids ? `<div style="margin-top:3px;color:#d1d5db;font-size:0.7rem;">Top IDs: ${escHtmlLocal(ids)}</div>` : ""}`;
            tooltipEl.style.display = "block";
          });
          el.addEventListener("mousemove", (ev) => {
            tooltipEl.style.left = `${ev.clientX + 12}px`;
            tooltipEl.style.top = `${ev.clientY + 12}px`;
          });
          el.addEventListener("mouseleave", () => {
            tooltipEl.style.display = "none";
          });
        });
      }

      if (legendEl) {
        const eb = covObj.excluded_by_reason || null;
        const exclCount = eb
          ? Number(eb.headings || 0) + Number(eb.definitions || 0) + Number(eb.fragments || 0) + Number(eb.background_and_notes || 0)
          : cleaningCount;
        const alD = (covObj.accounting_ledger && covObj.accounting_ledger.draft) || null;
        const alC = (covObj.accounting_ledger && covObj.accounting_ledger.circular) || null;
        const advCnt = Number(covObj.drafting_advisories || 0);
        const bits = [
          `<span><strong>Clause-Level — In-Scope Circular Gaps:</strong> ${inScopeGaps}</span>`,
          `<span><strong>Internal / Draft-Only:</strong> ${iosCount}</span>`,
          `<span><strong>Excluded:</strong> ${exclCount}</span>`,
        ];
        if (advCnt > 0) bits.push(`<span><strong>Drafting Advisories (modal normalizations):</strong> ${advCnt}</span>`);
        let extraLedger = "";
        if (alD && alC) {
          extraLedger = `<div style="margin-top:6px;font-size:0.76rem;color:#615c55;"><strong>Atomic Sentence / Rule Reconciliation:</strong> Draft ${Number(alD.sentences_in_evaluated_clauses || 0)} eval + ${Number(alD.sentences_in_internal_clauses || 0)} internal + ${Number(alD.excluded_non_normative_sentences || 0)} excl = ${Number(alD.raw_sentences || 0)} &nbsp;&middot;&nbsp; Circular ${Number(alC.covered_rules || 0)} covered + ${Number(alC.board_policy_gaps || 0)} board gaps + ${Number(alC.operational_sop_gaps || 0)} SOP gaps + ${Number(alC.excluded_circular_rules || 0)} excl = ${Number(alC.total_rules || 0)}</div>`;
        }
        legendEl.innerHTML = bits.join(" &nbsp;&middot;&nbsp; ") + extraLedger;
      }

      if (covStripEl) {
        const covChaps = (dcs && dcs.covered_circular_chapters) || {};
        const unmChaps = (dcs && (dcs.unmatched_circular_chapters || dcs.out_of_scope_circular_chapters)) || {};
        const covEntries = Object.entries(covChaps);
        const unmEntries = Object.entries(unmChaps);
        if (covEntries.length || unmEntries.length) {
          const covHtml = covEntries.slice(0, 4).map(([k, v]) => `${escHtmlLocal(k)} (${Number((v && v.in_scope_gaps) || 0)} in-scope gaps)`).join(", ") + (covEntries.length > 4 ? ` (+${covEntries.length - 4} more)` : "");
          const unmHtml = unmEntries.slice(0, 4).map(([k, v]) => `${escHtmlLocal(k)} (${Number(v || 0)})`).join(", ") + (unmEntries.length > 4 ? ` (+${unmEntries.length - 4} more)` : "");
          covStripEl.innerHTML = `<div><strong>Circular Chapters Matched:</strong> ${covEntries.length ? covHtml : "None"}</div><div><strong>Circular Chapters Not Covered:</strong> ${unmEntries.length ? unmHtml : "None"}</div>`;
          covStripEl.style.display = "grid";
        } else {
          covStripEl.style.display = "none";
        }
      }
    }

    if (v62MetaStrip) {
      const bits = [];
      bits.push(`<strong>Provisos/Carve-outs linked:</strong> ${provisoMap.size}`);
      bits.push(`<strong>Table rules compiled:</strong> ${tableRules.length}`);
      const repairs = audit.spell_repairs || [];
      bits.push(`<strong>Normalizations:</strong> ${repairs.length} deterministic advisories`);
      if (stackedLayers.length) bits.push(`<strong>Precedence stack:</strong> ${stackedLayers.length} layer(s)`);
      v62MetaStrip.innerHTML = bits.join(" &nbsp;&middot;&nbsp; ");
      v62MetaStrip.classList.remove("hidden");
    }

    renderRedlineView(redlinePanel, audit);
    render5ColMappingTab(map5ColPanel, audit);
    renderMatrixTable(document.getElementById("matrix-table-slot"), audit.results, state.matrixFilter);
    renderIrInspector(irPanel, audit);
    renderLedgerView(ledgerPanel, audit.ledger, Boolean(audit.ledger_verified));
    renderDisclosureAndQuestions(audit);

    if (resultsSection) resultsSection.classList.remove("hidden");
    [dlWordBtn, dl5ColCsvBtn, dlCsvBtn, dlRegCkBtn, dlDraftCkBtn, dlLedgerBtn, printBtn].forEach((b) => {
      if (b) b.disabled = false;
    });
    if (renderSig) lastRenderedAuditHash = renderSig;
  } catch (err) {
    hideProgress();
    renderEngineStatus(getActiveEngine());
    if (err && err.name === "UserCancelledError") {
      showError("Audit cancelled.");
    } else {
      showError(`LOUD_FAIL: Audit could not complete — ${err.message || String(err)}`);
    }
  } finally {
    if (liveDebounceTimer) {
      clearTimeout(liveDebounceTimer);
      liveDebounceTimer = null;
    }
    activeAuditCancel = null;
    if (cancelAuditBtn) cancelAuditBtn.classList.add("hidden");
    if (runAuditBtn) {
      runAuditBtn.disabled = false;
      runAuditBtn.textContent = "Run Audit";
    }
  }
}

if (loadDemoBtn) loadDemoBtn.addEventListener("click", () => {
  clearError();
  state.regName = DEMO_REGULATION_NAME;
  state.draftName = DEMO_DRAFT_NAME;
  state.regSegmented = null;
  state.draftSegmented = null;
  state.regCassette = null;
  state.compiledRegCache = null;
  if (regTextEl) regTextEl.value = DEMO_REGULATION_TEXT;
  if (draftTextEl) draftTextEl.value = DEMO_DRAFT_TEXT;
  if (regStatusEl) regStatusEl.textContent = `Demo loaded: ${DEMO_REGULATION_NAME}`;
  if (draftStatusEl) draftStatusEl.textContent = `Demo loaded: ${DEMO_DRAFT_NAME}`;
  setParseIndicator(regParseEl, "parsed", "Parsed");
  setParseIndicator(draftParseEl, "parsed", "Parsed");
  executeAudit();
});

if (runAuditBtn) runAuditBtn.addEventListener("click", executeAudit);

if (clearBtn) clearBtn.addEventListener("click", () => {
  clearError();
  stopActiveDictation();
  if (regFileEl) regFileEl.value = "";
  if (draftFileEl) draftFileEl.value = "";
  if (regUrlInput) regUrlInput.value = "";
  if (regTextEl) regTextEl.value = "";
  if (draftTextEl) draftTextEl.value = "";
  if (regStatusEl) {
    regStatusEl.classList.remove("error");
    regStatusEl.textContent = "";
  }
  if (draftStatusEl) {
    draftStatusEl.classList.remove("error");
    draftStatusEl.textContent = "";
  }
  setParseIndicator(regParseEl, "idle");
  setParseIndicator(draftParseEl, "idle");
  if (liveCheckBadge) liveCheckBadge.classList.add("hidden");
  state.regName = "regulation.txt";
  state.draftName = "draft.txt";
  state.regSegmented = null;
  state.draftSegmented = null;
  state.regCassette = null;
  state.compiledRegCache = null;
  state.lastAudit = null;
  state.matrixFilter = "ALL";
  syncFilterButtons("ALL");
  [dlWordBtn, dl5ColCsvBtn, dlCsvBtn, dlRegCkBtn, dlDraftCkBtn, dlLedgerBtn, printBtn].forEach((b) => {
    if (b) b.disabled = true;
  });
  if (v62MetaStrip) v62MetaStrip.classList.add("hidden");
  if (discoverBox) discoverBox.classList.add("hidden");
  hideProgress();
  if (resultsSection) resultsSection.classList.add("hidden");
});

// Accessible Speech-to-Text Dictation (Web Speech API, zero external deps)
const SpeechRecognitionCtor = window.SpeechRecognition || window.webkitSpeechRecognition;
let activeDictation = null;

function stopActiveDictation() {
  if (!activeDictation) return;
  const { recognition, btn, statusEl } = activeDictation;
  activeDictation = null;
  btn.classList.remove("dictating");
  btn.setAttribute("aria-pressed", "false");
  btn.textContent = "Dictate";
  try {
    recognition.stop();
  } catch {
    // Ignore stop errors if recognition already ended
  }
  if (statusEl.textContent.startsWith("Listening")) {
    statusEl.textContent = "Dictation stopped. Review or edit text before running audit.";
  }
}

function setupDictation(btn, textEl, statusEl, targetKey) {
  if (!btn) return;
  if (!SpeechRecognitionCtor) {
    btn.disabled = true;
    btn.title = "Speech-to-Text dictation requires a browser with Web Speech API (Chrome, Edge, Safari).";
    return;
  }

  btn.addEventListener("click", () => {
    clearError();
    if (activeDictation && activeDictation.btn === btn) {
      stopActiveDictation();
      return;
    }
    stopActiveDictation();

    const recognition = new SpeechRecognitionCtor();
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.lang = navigator.language || "en-IN";

    activeDictation = { recognition, btn, statusEl };
    btn.classList.add("dictating");
    btn.setAttribute("aria-pressed", "true");
    btn.textContent = "Stop Dictation";
    statusEl.classList.remove("error");
    statusEl.textContent = "Listening... speak clearly; click Stop Dictation when finished.";

    recognition.onresult = (event) => {
      let transcript = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) {
          transcript += event.results[i][0].transcript + " ";
        }
      }
      const clean = transcript.trim();
      if (!clean) return;
      const existing = textEl.value.trimEnd();
      textEl.value = existing ? `${existing} ${clean}` : clean;
      if (targetKey === "reg") {
        state.regSegmented = null;
        state.regCassette = null;
        state.compiledRegCache = null;
      } else {
        state.draftSegmented = null;
      }
    };

    recognition.onerror = (event) => {
      statusEl.classList.add("error");
      statusEl.textContent = `Dictation notice: ${event.error || "microphone unavailable"}. You can still type or upload.`;
      stopActiveDictation();
    };

    recognition.onend = () => {
      if (activeDictation && activeDictation.btn === btn) {
        stopActiveDictation();
      }
    };

    try {
      recognition.start();
    } catch (err) {
      statusEl.classList.add("error");
      statusEl.textContent = `Unable to start dictation: ${err.message || String(err)}`;
      stopActiveDictation();
    }
  });
}

setupDictation(draftDictateBtn, draftTextEl, draftStatusEl, "draft");
setupDictation(regDictateBtn, regTextEl, regStatusEl, "reg");

// Accessible Tabs (ARIA + Arrow/Home/End keyboard support)
const tabBtns = Array.from(document.querySelectorAll(".tab-btn"));
function activateTab(btn) {
  tabBtns.forEach((b) => {
    const active = b === btn;
    b.classList.toggle("active", active);
    b.setAttribute("aria-selected", String(active));
    b.tabIndex = active ? 0 : -1;
  });
  document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
  const targetPanel = btn && btn.dataset && btn.dataset.target ? document.getElementById(btn.dataset.target) : null;
  if (targetPanel) targetPanel.classList.add("active");
}
tabBtns.forEach((btn, idx) => {
  btn.addEventListener("click", () => activateTab(btn));
  btn.addEventListener("keydown", (e) => {
    let nextIdx = -1;
    if (e.key === "ArrowRight") nextIdx = (idx + 1) % tabBtns.length;
    else if (e.key === "ArrowLeft") nextIdx = (idx - 1 + tabBtns.length) % tabBtns.length;
    else if (e.key === "Home") nextIdx = 0;
    else if (e.key === "End") nextIdx = tabBtns.length - 1;
    if (nextIdx !== -1) {
      e.preventDefault();
      activateTab(tabBtns[nextIdx]);
      tabBtns[nextIdx].focus({ preventScroll: true });
    }
  });
});

// Matrix filters with active visual + aria-pressed state
const filterBtns = Array.from(document.querySelectorAll("[data-filter]"));
function syncFilterButtons(activeFilter) {
  filterBtns.forEach((b) => {
    const isActive = b.dataset.filter === activeFilter;
    b.classList.toggle("active", isActive);
    b.setAttribute("aria-pressed", String(isActive));
  });
}
filterBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    state.matrixFilter = btn.dataset.filter;
    syncFilterButtons(state.matrixFilter);
    if (state.lastAudit) {
      renderMatrixTable(document.getElementById("matrix-table-slot"), state.lastAudit.results, state.matrixFilter);
    }
  });
});

// Downloads (v6.2: Native .docx via Private/Local API or .doc fallback, 5-Col CSV, 20-Col CSV, .ck, SHA-256 Ledger)
if (dlWordBtn) {
  dlWordBtn.addEventListener("click", async () => {
    if (!state.lastAudit) return;
    if (state.lastBackendUsed && state.lastBackendFindings) {
      try {
        const res = await exportRemoteDocx({
          draft_text: state.lastDraftText,
          draft_name: state.draftName,
          reg_name: state.regName,
          findings: state.lastBackendFindings,
          ledger_verified: true,
        });
        if (res && res.docx_b64) {
          triggerBlobDownload(
            "lython_redline_v62.docx",
            b64ToBlob(res.docx_b64, "application/vnd.openxmlformats-officedocument.wordprocessingml.document")
          );
          return;
        }
      } catch (err) {
        showError(`Native .docx export unavailable (${err.message}); downloading .doc fallback.`);
      }
    }
    downloadBlob("lython_redline_v62.doc", renderWordRedlineHtml(state.lastAudit, state.draftName, state.regName), "application/msword;charset=utf-8");
  });
}
if (dl5ColCsvBtn) {
  dl5ColCsvBtn.addEventListener("click", async () => {
    if (!state.lastAudit) return;
    if (state.lastBackendUsed && state.lastBackendFindings) {
      try {
        const res = await exportRemoteMapCsv({
          draft_text: state.lastDraftText,
          draft_name: state.draftName,
          stitched_draft_paragraphs: state.lastAudit.stitched_draft_paragraphs || null,
          findings: state.lastBackendFindings,
        });
        if (res && res.csv) {
          downloadBlob("lython_5col_mapping.csv", res.csv, "text/csv;charset=utf-8");
          return;
        }
      } catch {
        // Fallback to local CSV renderer
      }
    }
    downloadBlob("lython_5col_mapping.csv", render5ColCsv(state.lastAudit.draft.units, state.lastAudit.results), "text/csv;charset=utf-8");
  });
}
if (dlCsvBtn) dlCsvBtn.addEventListener("click", () => {
  if (!state.lastAudit) return;
  downloadBlob("lython_20col_report.csv", render20ColCsv(state.lastAudit.results), "text/csv;charset=utf-8");
});
if (dlRegCkBtn) dlRegCkBtn.addEventListener("click", () => {
  if (!state.lastAudit) return;
  downloadBlob("regulation.ck", JSON.stringify(state.lastAudit.regulation.ck, null, 2) + "\n", "application/json");
});
if (dlDraftCkBtn) dlDraftCkBtn.addEventListener("click", () => {
  if (!state.lastAudit) return;
  downloadBlob("draft.ck", JSON.stringify(state.lastAudit.draft.ck, null, 2) + "\n", "application/json");
});
if (dlLedgerBtn) dlLedgerBtn.addEventListener("click", () => {
  if (!state.lastAudit) return;
  downloadBlob("audit_ledger.json", JSON.stringify(state.lastAudit.ledger, null, 2) + "\n", "application/json");
});
if (printBtn) {
  printBtn.addEventListener("click", async () => {
    if (!state.lastAudit) return;
    if (state.lastBackendUsed && state.lastBackendFindings) {
      const origLabel = printBtn.textContent;
      try {
        printBtn.disabled = true;
        printBtn.textContent = "Generating PDF...";
        const res = await exportRemotePdf({
          draft_name: state.draftName,
          reg_name: state.regName,
          findings: state.lastBackendFindings,
          summary: state.lastAudit.summary,
          coverage_report: state.lastAudit.coverage_report,
          review_questions: state.lastAudit.review_questions,
          ledger_verified: Boolean(state.lastAudit.ledger_verified),
        });
        if (res && res.pdf_b64) {
          triggerBlobDownload(
            res.filename || "lython_finvocates_redline_report.pdf",
            b64ToBlob(res.pdf_b64, "application/pdf")
          );
          return;
        }
      } catch (err) {
        showError(`PDF generation failed (${err.message || String(err)}). Please retry or export Word (.docx) / Excel (.csv).`);
      } finally {
        printBtn.disabled = false;
        printBtn.textContent = origLabel;
      }
      return;
    }
    showError("PDF export requires an active Lython engine connection (local lython.exe or API).");
  });
}

// v7.2.0 Part D: Workspace 2-tab switcher + `.ck` Capsule Generator & Verifier
const wsTabAudit = document.getElementById("ws-tab-audit");
const wsTabCk = document.getElementById("ws-tab-ck");
const wsPanelAudit = document.getElementById("ws-panel-audit");
const wsPanelCk = document.getElementById("ws-panel-ck");

function switchWorkspace(target) {
  const isCk = target === "ck";
  if (wsTabAudit) {
    wsTabAudit.classList.toggle("active", !isCk);
    wsTabAudit.setAttribute("aria-selected", String(!isCk));
  }
  if (wsTabCk) {
    wsTabCk.classList.toggle("active", isCk);
    wsTabCk.setAttribute("aria-selected", String(isCk));
  }
  if (wsPanelAudit) wsPanelAudit.classList.toggle("active", !isCk);
  if (wsPanelCk) wsPanelCk.classList.toggle("active", isCk);
}
if (wsTabAudit) wsTabAudit.addEventListener("click", () => switchWorkspace("audit"));
if (wsTabCk) wsTabCk.addEventListener("click", () => switchWorkspace("ck"));

const btnGenCk = document.getElementById("btn-generate-ck");
const ckTitleInput = document.getElementById("ck-title-input");
const ckSourceFile = document.getElementById("ck-source-file");
const ckSourceText = document.getElementById("ck-source-text");
const ckGenResult = document.getElementById("ck-gen-result");

if (btnGenCk && ckGenResult) {
  btnGenCk.addEventListener("click", async () => {
    const file = (ckSourceFile && ckSourceFile.files && ckSourceFile.files[0]) || null;
    const text = (ckSourceText && ckSourceText.value.trim()) || "";
    const title = (ckTitleInput && ckTitleInput.value.trim()) || "";
    if (!file && !text) {
      ckGenResult.className = "ck-result-box ck-err";
      ckGenResult.textContent = "Upload a PDF/TXT file or paste raw text first.";
      return;
    }
    const orig = btnGenCk.textContent;
    btnGenCk.disabled = true;
    btnGenCk.textContent = "Generating .ck...";
    try {
      const engine = getActiveEngine();
      if (engine.mode === "DISCONNECTED") {
        const retried = await resolveActiveEngine();
        renderEngineStatus(retried);
      }
      const res = await generateRemoteCk({ file, text, title });
      triggerBlobDownload(res.filename, res.blob);
      ckGenResult.className = "ck-result-box ck-ok";
      ckGenResult.innerHTML = [
        `<strong>SEALED &amp; DOWNLOADED:</strong> <code>${escHtmlLocal(res.filename)}</code>`,
        `<div><strong>Payload SHA-256:</strong> <code class="mono">${escHtmlLocal(res.payloadSha256)}</code></div>`,
        `<div><strong>Raw SHA-256:</strong> <code class="mono">${escHtmlLocal(res.rawSha256)}</code></div>`,
        res.generatedUtc ? `<div><strong>Generated:</strong> ${escHtmlLocal(res.generatedUtc)}${res.generatedIst ? ` (${escHtmlLocal(res.generatedIst)})` : ""}</div>` : "",
      ].filter(Boolean).join("");
    } catch (err) {
      ckGenResult.className = "ck-result-box ck-err";
      ckGenResult.textContent = `Generation failed: ${err.message || String(err)}`;
    } finally {
      btnGenCk.disabled = false;
      btnGenCk.textContent = orig;
    }
  });
}

const btnVerifyCk = document.getElementById("btn-verify-ck");
const ckVerifyFile = document.getElementById("ck-verify-file");
const ckVerifyResult = document.getElementById("ck-verify-result");

if (btnVerifyCk && ckVerifyResult) {
  btnVerifyCk.addEventListener("click", async () => {
    const file = (ckVerifyFile && ckVerifyFile.files && ckVerifyFile.files[0]) || null;
    if (!file) {
      ckVerifyResult.className = "ck-result-box ck-err";
      ckVerifyResult.textContent = "Select a .ck file to verify first.";
      return;
    }
    const orig = btnVerifyCk.textContent;
    btnVerifyCk.disabled = true;
    btnVerifyCk.textContent = "Verifying...";
    try {
      const engine = getActiveEngine();
      if (engine.mode === "DISCONNECTED") {
        const retried = await resolveActiveEngine();
        renderEngineStatus(retried);
      }
      const res = await verifyRemoteCk(file);
      const isOk = res.status === "VERIFIED";
      ckVerifyResult.className = `ck-result-box ${isOk ? "ck-ok" : "ck-err"}`;
      ckVerifyResult.innerHTML = [
        `<strong>${escHtmlLocal(res.status || "UNKNOWN")}</strong>${res.source_filename ? ` &middot; ${escHtmlLocal(res.source_filename)}` : ""}`,
        res.claimed_sha256 ? `<div><strong>Claimed SHA-256:</strong> <code class="mono">${escHtmlLocal(res.claimed_sha256)}</code></div>` : "",
        res.computed_sha256 ? `<div><strong>Computed SHA-256:</strong> <code class="mono">${escHtmlLocal(res.computed_sha256)}</code></div>` : "",
        res.generated_at_utc ? `<div><strong>Generated UTC:</strong> ${escHtmlLocal(res.generated_at_utc)}</div>` : "",
      ].filter(Boolean).join("");
    } catch (err) {
      ckVerifyResult.className = "ck-result-box ck-err";
      ckVerifyResult.textContent = `Verification failed: ${err.message || String(err)}`;
    } finally {
      btnVerifyCk.disabled = false;
      btnVerifyCk.textContent = orig;
    }
  });
}
