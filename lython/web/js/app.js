import { DEMO_DRAFT_NAME, DEMO_DRAFT_TEXT, DEMO_REGULATION_NAME, DEMO_REGULATION_TEXT } from "./demo_data.js";
import { runAudit, verifyAuditLedger } from "./lython_core.js";
import { renderIrInspector, renderLedgerView, renderMatrixTable, renderRedlineView } from "./redliner.js";
import { ingestUploadedFile } from "./vendor_loader.js";

const draftFileEl = document.getElementById("draft-file");
const regFileEl = document.getElementById("reg-file");
const draftDictateBtn = document.getElementById("draft-dictate");
const regDictateBtn = document.getElementById("reg-dictate");
const draftStatusEl = document.getElementById("draft-status");
const regStatusEl = document.getElementById("reg-status");
const draftTextEl = document.getElementById("draft-text");
const regTextEl = document.getElementById("reg-text");

const loadDemoBtn = document.getElementById("btn-demo");
const runAuditBtn = document.getElementById("btn-run");
const clearBtn = document.getElementById("btn-clear");
const resultsSection = document.getElementById("results-section");
const errorBanner = document.getElementById("error-banner");

const statMatched = document.getElementById("stat-matched");
const statPartial = document.getElementById("stat-partial");
const statContradiction = document.getElementById("stat-contradiction");
const statGap = document.getElementById("stat-gap");
const statReview = document.getElementById("stat-review");

const redlinePanel = document.getElementById("panel-redline");
const matrixPanel = document.getElementById("panel-matrix");
const irPanel = document.getElementById("panel-ir");
const ledgerPanel = document.getElementById("panel-ledger");

const dlCsvBtn = document.getElementById("dl-csv");
const dlRegCkBtn = document.getElementById("dl-reg-ck");
const dlDraftCkBtn = document.getElementById("dl-draft-ck");
const dlLedgerBtn = document.getElementById("dl-ledger");
const printBtn = document.getElementById("btn-print");

const state = {
  regName: "regulation.txt",
  draftName: "draft.txt",
  regSegmented: null,
  draftSegmented: null,
  lastAudit: null,
  matrixFilter: "ALL",
};

function showError(msg) {
  errorBanner.textContent = msg;
  errorBanner.classList.remove("hidden");
}

function clearError() {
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

async function handleFileUpload(inputEl, textEl, statusEl, targetKey) {
  const file = inputEl.files?.[0];
  if (!file) return;
  clearError();
  statusEl.classList.remove("error");
  statusEl.textContent = `Extracting ${file.name}...`;
  try {
    const ingested = await ingestUploadedFile(file);
    textEl.value = ingested.text;
    if (targetKey === "reg") {
      state.regName = ingested.name;
      state.regSegmented = { units: ingested.units, filteredUnits: ingested.filteredUnits || [] };
    } else {
      state.draftName = ingested.name;
      state.draftSegmented = { units: ingested.units, filteredUnits: ingested.filteredUnits || [] };
    }
    const skipped = (ingested.filteredUnits || []).length;
    statusEl.textContent = `Loaded ${ingested.name} (${ingested.units.length} complete sentences; ${skipped} non-sentences filtered)`;
  } catch (err) {
    statusEl.classList.add("error");
    statusEl.textContent = err.message || String(err);
    showError(err.message || String(err));
  }
}

regFileEl.addEventListener("change", () => handleFileUpload(regFileEl, regTextEl, regStatusEl, "reg"));
draftFileEl.addEventListener("change", () => handleFileUpload(draftFileEl, draftTextEl, draftStatusEl, "draft"));

regTextEl.addEventListener("input", () => {
  state.regSegmented = null;
});
draftTextEl.addEventListener("input", () => {
  state.draftSegmented = null;
});

function executeAudit() {
  clearError();
  const regText = regTextEl.value.trim();
  const draftText = draftTextEl.value.trim();
  if (!regText || !draftText) {
    showError("LOUD_FAIL: Both Input 1 (Your Draft Document) and Input 2 (Statute / Regulation) are required.");
    return;
  }

  const audit = runAudit({
    regText,
    regName: state.regName,
    draftText,
    draftName: state.draftName,
    regUnits: state.regSegmented,
    draftUnits: state.draftSegmented,
  });
  state.lastAudit = audit;

  statMatched.textContent = audit.summary.MATCHED;
  statPartial.textContent = audit.summary.PARTIAL;
  if (statContradiction) statContradiction.textContent = audit.summary.CONTRADICTION;
  statGap.textContent = audit.summary.GAP;
  statReview.textContent = audit.summary.REVIEW;

  renderRedlineView(redlinePanel, audit);
  renderMatrixTable(document.getElementById("matrix-table-slot"), audit.results, state.matrixFilter);
  renderIrInspector(irPanel, audit);
  renderLedgerView(ledgerPanel, audit.ledger, verifyAuditLedger(audit.ledger));

  resultsSection.classList.remove("hidden");
  [dlCsvBtn, dlRegCkBtn, dlDraftCkBtn, dlLedgerBtn, printBtn].forEach((b) => (b.disabled = false));
}

loadDemoBtn.addEventListener("click", () => {
  clearError();
  state.regName = DEMO_REGULATION_NAME;
  state.draftName = DEMO_DRAFT_NAME;
  state.regSegmented = null;
  state.draftSegmented = null;
  regTextEl.value = DEMO_REGULATION_TEXT;
  draftTextEl.value = DEMO_DRAFT_TEXT;
  regStatusEl.textContent = `Demo loaded: ${DEMO_REGULATION_NAME}`;
  draftStatusEl.textContent = `Demo loaded: ${DEMO_DRAFT_NAME}`;
  executeAudit();
});

runAuditBtn.addEventListener("click", executeAudit);

clearBtn.addEventListener("click", () => {
  clearError();
  stopActiveDictation();
  regFileEl.value = "";
  draftFileEl.value = "";
  regTextEl.value = "";
  draftTextEl.value = "";
  regStatusEl.textContent = "Awaiting PDF / TXT upload, paste, or voice dictation";
  draftStatusEl.textContent = "Awaiting TXT / DOCX / PDF upload, paste, or voice dictation";
  state.regSegmented = null;
  state.draftSegmented = null;
  state.lastAudit = null;
  resultsSection.classList.add("hidden");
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
      if (targetKey === "reg") state.regSegmented = null;
      else state.draftSegmented = null;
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

// Tabs
document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById(btn.dataset.target).classList.add("active");
  });
});

// Matrix filters
document.querySelectorAll("[data-filter]").forEach((btn) => {
  btn.addEventListener("click", () => {
    state.matrixFilter = btn.dataset.filter;
    if (state.lastAudit) {
      renderMatrixTable(document.getElementById("matrix-table-slot"), state.lastAudit.results, state.matrixFilter);
    }
  });
});

// Downloads
dlCsvBtn.addEventListener("click", () => {
  if (!state.lastAudit) return;
  downloadBlob("lython_mapping_report.csv", "\uFEFF" + state.lastAudit.csv, "text/csv;charset=utf-8");
});
dlRegCkBtn.addEventListener("click", () => {
  if (!state.lastAudit) return;
  downloadBlob("regulation.ck", JSON.stringify(state.lastAudit.regulation.ck, null, 2) + "\n", "application/json");
});
dlDraftCkBtn.addEventListener("click", () => {
  if (!state.lastAudit) return;
  downloadBlob("draft.ck", JSON.stringify(state.lastAudit.draft.ck, null, 2) + "\n", "application/json");
});
dlLedgerBtn.addEventListener("click", () => {
  if (!state.lastAudit) return;
  downloadBlob("audit_ledger.json", JSON.stringify(state.lastAudit.ledger, null, 2) + "\n", "application/json");
});
printBtn.addEventListener("click", () => window.print());
