/**
 * Lython — Thin Public API Client (Zero Proprietary Engine Logic)
 * Built by Chakradhar Premraj Kale / The Finvocates (thefinvocates.com)
 *
 * Routing order:
 * 1. Local Offline Mode: http://127.0.0.1:8765 (when lython.exe is running)
 * 2. Private Cloud API: ENGINE_CONFIG.CLOUD_API_URL (RAM-only FastAPI, D0)
 * 3. Offline Notice / Browser Fallback (until CLOUD_API_URL is configured)
 */

export const ENGINE_CONFIG = {
  LOCAL_URL: "http://127.0.0.1:8765",
  CLOUD_API_URL: "https://lython-engine-api.onrender.com", // RAM-only private FastAPI engine on Render Free
  TIMEOUT_MS: 30000,
  START_TIMEOUT_MS: 0,      // No client timeout when dispatching large PDF jobs
  POLL_TIMEOUT_MS: 120000,  // Per-poll dead-socket guard only (retried up to 20x)
  AUDIT_TIMEOUT_MS: 0,      // No artificial client timeout on audits/ingest/exports
  LOCAL_PING_TIMEOUT_MS: 900,
  DOWNLOAD_EXE_URL: "https://github.com/Tejasis17/thefinvocates-site/releases/latest/download/lython.exe",
};

let activeEngine = {
  mode: "DISCONNECTED", // "LOCAL" | "CLOUD" | "DISCONNECTED"
  baseUrl: "",
  health: null,
};

function normalizeBaseUrl(url) {
  return String(url || "").trim().replace(/\/+$/, "");
}

async function fetchJsonWithTimeout(url, options = {}, timeoutMs = ENGINE_CONFIG.TIMEOUT_MS, cancelSignal = null) {
  const controller = new AbortController();
  const hasTimer = Number(timeoutMs) > 0;
  let timedOut = false;
  const timer = hasTimer ? setTimeout(() => { timedOut = true; controller.abort(); }, timeoutMs) : null;
  const onExternalCancel = () => controller.abort();
  if (cancelSignal) {
    if (cancelSignal.aborted) {
      if (timer) clearTimeout(timer);
      const cancelErr = new Error("Audit cancelled by user.");
      cancelErr.name = "UserCancelledError";
      throw cancelErr;
    }
    cancelSignal.addEventListener("abort", onExternalCancel, { once: true });
  }
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    const text = await res.text();
    let json = {};
    try {
      json = text ? JSON.parse(text) : {};
    } catch {
      json = { raw: text };
    }
    if (!res.ok) {
      const msg = json.error || json.detail || `HTTP ${res.status}`;
      throw new Error(msg);
    }
    return json;
  } catch (err) {
    if (cancelSignal && cancelSignal.aborted) {
      const cancelErr = new Error("Audit cancelled by user.");
      cancelErr.name = "UserCancelledError";
      throw cancelErr;
    }
    if (timedOut || (err && (err.name === "AbortError" || /aborted/i.test(String(err.message || ""))))) {
      const isLocal = url.startsWith(normalizeBaseUrl(ENGINE_CONFIG.LOCAL_URL));
      throw new Error(
        isLocal
          ? "Connection to local lython.exe was interrupted. Check the lython.exe console window or retry."
          : "Network poll timed out waiting for the RAM-only server (connection dropped or server busy). Retry once or use offline lython.exe for unlimited local processing."
      );
    }
    throw err;
  } finally {
    if (timer) clearTimeout(timer);
    if (cancelSignal) cancelSignal.removeEventListener("abort", onExternalCancel);
  }
}

async function pingHealth(baseUrl, timeoutMs) {
  const clean = normalizeBaseUrl(baseUrl);
  if (!clean) return null;
  try {
    const data = await fetchJsonWithTimeout(`${clean}/api/health`, { method: "GET" }, timeoutMs);
    if (data && data.status === "ok") return data;
  } catch {
    return null;
  }
  return null;
}

/**
 * Resolve active verification backend with cold-start retry for free-tier hosts.
 * Optional `onStatus(message)` callback lets UI render wake-up status calmly.
 */
export async function resolveActiveEngine(onStatus = null) {
  // 1. Fast local desktop probe (900ms)
  const localHealth = await pingHealth(ENGINE_CONFIG.LOCAL_URL, ENGINE_CONFIG.LOCAL_PING_TIMEOUT_MS);
  if (localHealth) {
    activeEngine = {
      mode: "LOCAL",
      baseUrl: normalizeBaseUrl(ENGINE_CONFIG.LOCAL_URL),
      health: localHealth,
    };
    return activeEngine;
  }

  // 2. Private Cloud RAM-only FastAPI (with one cold-start retry)
  const cloudUrl = normalizeBaseUrl(ENGINE_CONFIG.CLOUD_API_URL);
  if (cloudUrl) {
    let cloudHealth = await pingHealth(cloudUrl, 6000);
    if (!cloudHealth) {
      if (typeof onStatus === "function") {
        onStatus("Waking verification engine (first request may take ~20s)...");
      }
      cloudHealth = await pingHealth(cloudUrl, ENGINE_CONFIG.TIMEOUT_MS);
    }
    if (cloudHealth) {
      activeEngine = {
        mode: "CLOUD",
        baseUrl: cloudUrl,
        health: cloudHealth,
      };
      return activeEngine;
    }
  }

  activeEngine = { mode: "DISCONNECTED", baseUrl: "", health: null };
  return activeEngine;
}

export function getActiveEngine() {
  return activeEngine;
}

function requireActiveUrl() {
  if (!activeEngine.baseUrl || activeEngine.mode === "DISCONNECTED") {
    throw new Error(
      "Engine offline — launch lython.exe locally for offline audits, or start the hosted verification API."
    );
  }
  return activeEngine.baseUrl;
}

async function postJson(path, payload, timeoutMs = ENGINE_CONFIG.TIMEOUT_MS) {
  const base = requireActiveUrl();
  return fetchJsonWithTimeout(
    `${base}${path}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload || {}),
    },
    timeoutMs
  );
}

export async function ingestFile({ filename, role = "reg", data_b64 }) {
  return postJson("/api/ingest", { filename, role, data_b64 }, ENGINE_CONFIG.AUDIT_TIMEOUT_MS);
}

export async function fetchOfficialUrl(url) {
  return postJson("/api/fetch-url", { url }, ENGINE_CONFIG.AUDIT_TIMEOUT_MS);
}

export async function discoverLaws(text) {
  return postJson("/api/discover-laws", { text });
}

export async function runAudit(payload) {
  return postJson("/api/audit", payload, ENGINE_CONFIG.AUDIT_TIMEOUT_MS);
}

/**
 * Start an async RAM-only audit job with live percentage polling (immune to proxy timeouts).
 * Falls back transparently to synchronous POST /api/audit if backend predates v7.0.3.
 */
export async function runAuditWithProgress(payload, onProgress = null, cancelSignal = null) {
  const base = requireActiveUrl();
  let startRes;
  try {
    startRes = await fetchJsonWithTimeout(
      `${base}/api/audit-start`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload || {}),
      },
      ENGINE_CONFIG.START_TIMEOUT_MS,
      cancelSignal
    );
  } catch (err) {
    if (err && err.name === "UserCancelledError") throw err;
    const msg = String((err && err.message) || "");
    if (/HTTP 404|HTTP 405|Not found/i.test(msg)) {
      if (typeof onProgress === "function") {
        onProgress({ pct: 25, stage: "Running deterministic audit...", detail: "Legacy backend mode (no client timeout)", elapsed_s: 0 });
      }
      return fetchJsonWithTimeout(
        `${base}/api/audit`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload || {}),
        },
        0,
        cancelSignal
      );
    }
    throw err;
  }

  const jobId = startRes && startRes.job_id;
  if (!jobId) {
    return fetchJsonWithTimeout(
      `${base}/api/audit`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload || {}),
      },
      0,
      cancelSignal
    );
  }
  let lastSnap = {
    pct: startRes.pct || 2,
    stage: startRes.stage || "Starting...",
    detail: startRes.detail || "",
    elapsed_s: 0,
  };
  if (typeof onProgress === "function") {
    onProgress(lastSnap);
  }

  // Unlimited total audit runtime — keeps polling until done, error, 404 (evicted), or user Cancel.
  let consecutivePollErrors = 0;
  const maxConsecutivePollErrors = 20;
  while (true) {
    if (cancelSignal && cancelSignal.aborted) {
      const cancelErr = new Error("Audit cancelled by user.");
      cancelErr.name = "UserCancelledError";
      throw cancelErr;
    }
    await new Promise((r) => setTimeout(r, 700));
    if (cancelSignal && cancelSignal.aborted) {
      const cancelErr = new Error("Audit cancelled by user.");
      cancelErr.name = "UserCancelledError";
      throw cancelErr;
    }
    let snap;
    try {
      snap = await fetchJsonWithTimeout(
        `${base}/api/audit-status/${encodeURIComponent(jobId)}`,
        { method: "GET" },
        ENGINE_CONFIG.POLL_TIMEOUT_MS,
        cancelSignal
      );
      consecutivePollErrors = 0;
    } catch (pollErr) {
      if (pollErr && pollErr.name === "UserCancelledError") {
        throw pollErr;
      }
      const pMsg = String((pollErr && pollErr.message) || "");
      // Job truly expired/evicted (e.g., server restart/OOM) -> stop loudly
      if (/HTTP 404|not found|expired/i.test(pMsg)) {
        throw new Error("Server restarted or cleared this job from RAM (likely Render Free 512 MB limit on a very large PDF). Use offline lython.exe for unlimited local RAM.");
      }
      consecutivePollErrors += 1;
      if (consecutivePollErrors >= maxConsecutivePollErrors) {
        throw pollErr;
      }
      if (typeof onProgress === "function") {
        onProgress({
          ...lastSnap,
          detail: `Server busy processing — retrying status check (${consecutivePollErrors}/${maxConsecutivePollErrors})...`,
        });
      }
      await new Promise((r) => setTimeout(r, 1500));
      continue;
    }
    if (snap.status === "error") {
      throw new Error(snap.error || "Audit execution failed.");
    }
    lastSnap = {
      pct: snap.pct ?? lastSnap.pct,
      stage: snap.stage || lastSnap.stage,
      detail: snap.detail || "",
      elapsed_s: snap.elapsed_s ?? lastSnap.elapsed_s,
    };
    if (typeof onProgress === "function") {
      onProgress(lastSnap);
    }
    if (snap.status === "done") {
      return snap.result;
    }
  }
}

export async function liveCheck(payload) {
  return postJson("/api/live-check", payload);
}

export async function exportDocx(payload) {
  return postJson("/api/export-docx", payload, ENGINE_CONFIG.AUDIT_TIMEOUT_MS);
}

export async function exportXlsx(payload) {
  return postJson("/api/export-xlsx", payload, ENGINE_CONFIG.AUDIT_TIMEOUT_MS);
}

export async function exportMapCsv(payload) {
  return postJson("/api/export-map-csv", payload, ENGINE_CONFIG.AUDIT_TIMEOUT_MS);
}

export async function exportPdf(payload) {
  return postJson("/api/export-pdf", payload, ENGINE_CONFIG.AUDIT_TIMEOUT_MS);
}

export async function diffCassettes(payload) {
  return postJson("/api/diff-cassettes", payload, ENGINE_CONFIG.AUDIT_TIMEOUT_MS);
}
