/**
 * =========================================================
 * LYTHON WEB v6.2 CAPABILITIES (Pure Client-Side ES Module)
 * =========================================================
 * Full browser parity with Lython Desktop v6.2:
 * - Proviso, Carve-Out & 'Notwithstanding' Exception Tree (proviso_engine.py)
 * - Markdown / Pipe Table-to-Rule Compiler (table_compiler.py)
 * - Multi-Cassette Precedence Stacker (ACT > RULES > MD > CIRCULAR > POLICY)
 * - Official Law & Circular Discovery Query Generator (law_discovery.py)
 * - 5-Column Draft-to-Clause Verbatim Mapping Matrix & CSV (excel_mapping.py)
 * - Word-Openable Redline Export (.doc with inline strikethrough & Lython notes)
 * - 20-Column RFC 4180 Audit CSV Export
 */

export const PRECEDENCE_RANKS = {
  ACT: 1,
  RULES: 2,
  MASTER_DIRECTION: 3,
  CIRCULAR: 4,
  INTERNAL_POLICY: 5,
};

// ---------------------------------------------------------
// 1. PROVISO, CARVE-OUT & 'NOTWITHSTANDING' EXCEPTION TREE
// ---------------------------------------------------------
const PROVISO_RE = /^\s*(?:provided\s+(?:further\s+)?that|subject\s+to|except\s+(?:where|in\s+the\s+case\s+of)|save\s+as\s+otherwise\s+provided|notwithstanding\s+anything\s+contained\s+in)\b/i;
const CARVE_OUT_TARGET_RE = /\b(small\s+accounts?|low[- ]risk\s+customers?|simplified\s+(?:cdd|due\s+diligence|measures)|e-?kyc\s+accounts?|otp[- ]based\s+e-?kyc|walk-?in\s+customers?|existing\s+customers?|government\s+departments?|statutory\s+bodies|listed\s+companies)\b/gi;
const NOTWITHSTANDING_REF_RE = /\bnotwithstanding\s+anything\s+contained\s+in\s+(?:clause|para(?:graph)?|section|rule)\s*(\d+(?:\.\d+)*)/i;

export function buildProvisoExceptionMap(units) {
  const excMap = new Map();
  let lastMainPara = null;
  for (const u of units || []) {
    const text = String(u.text || "");
    if (PROVISO_RE.test(text)) {
      const targets = Array.from(text.matchAll(CARVE_OUT_TARGET_RE), (m) => m[1].toLowerCase());
      const ov = text.match(NOTWITHSTANDING_REF_RE);
      const parentId = lastMainPara !== null ? lastMainPara : u.paragraph_id;
      const entry = {
        proviso_paragraph_id: u.paragraph_id,
        text,
        carve_out_targets: Array.from(new Set(targets)).sort(),
        overrides_clause: ov ? ov[1].toLowerCase() : null,
      };
      if (!excMap.has(parentId)) excMap.set(parentId, []);
      excMap.get(parentId).push(entry);
      if (u.paragraph_id !== parentId) {
        if (!excMap.has(u.paragraph_id)) excMap.set(u.paragraph_id, []);
        excMap.get(u.paragraph_id).push(entry);
      }
    } else {
      lastMainPara = u.paragraph_id;
    }
  }
  return excMap;
}

export function findMatchingProvisoCarveOut(regParaId, draftSentence, provisoMap) {
  const list = provisoMap.get(regParaId);
  if (!list || !list.length) return null;
  const dLower = String(draftSentence || "").toLowerCase();
  for (const p of list) {
    for (const t of p.carve_out_targets) {
      const stem = t.replace(/s$/, "");
      if (stem && dLower.includes(stem)) return p.text;
    }
  }
  return null;
}

// ---------------------------------------------------------
// 2. MARKDOWN / PIPE TABLE-TO-RULE COMPILER
// ---------------------------------------------------------
export function extractMarkdownTablesAsText(rawText) {
  const lines = String(rawText || "").split(/\r?\n/);
  const generated = [];
  let i = 0;
  let tblCount = 0;
  while (i < lines.length - 2) {
    if (lines[i].includes("|") && /^\s*\|?[\s:\-|]+\|?\s*$/.test(lines[i + 1])) {
      tblCount++;
      const headers = lines[i].trim().replace(/^\|+|\|+$/g, "").split("|").map((c) => c.trim());
      i += 2;
      let rIdx = 0;
      while (i < lines.length && lines[i].includes("|") && lines[i].trim()) {
        rIdx++;
        const cells = lines[i].trim().replace(/^\|+|\|+$/g, "").split("|").map((c) => c.trim());
        if (headers.length >= 2 && cells.length >= 2 && cells[0]) {
          const obligations = [];
          for (let c = 1; c < headers.length; c++) {
            if (cells[c]) obligations.push(headers[c] ? `${headers[c]}: ${cells[c]}` : cells[c]);
          }
          if (obligations.length) {
            generated.push(`T${tblCount}.${rIdx} For ${headers[0] || "Category"} '${cells[0]}', the bank shall comply with ${obligations.join("; ")}.`);
          }
        }
        i++;
      }
    } else {
      i++;
    }
  }
  return generated;
}

// ---------------------------------------------------------
// 3. MULTI-CASSETTE PRECEDENCE STACKER
// ---------------------------------------------------------
export function stackCassettesByPrecedence(layers) {
  if (!Array.isArray(layers) || !layers.length) {
    throw new Error("LOUD_FAIL: At least one .ck cassette is required for stacking.");
  }
  const ordered = layers
    .slice()
    .sort((a, b) => (PRECEDENCE_RANKS[String(a.tier || "").toUpperCase()] || 99) - (PRECEDENCE_RANKS[String(b.tier || "").toUpperCase()] || 99));

  const mergedTextParts = [];
  const summaryLabels = [];
  for (const layer of ordered) {
    const tier = String(layer.tier || "CIRCULAR").toUpperCase();
    const rank = PRECEDENCE_RANKS[tier] || 99;
    const label = `[${tier}:R${rank}] ${layer.name}`;
    summaryLabels.push(label);
    const ck = layer.ck || {};
    const paras = Array.isArray(ck.paragraphs) ? ck.paragraphs : (Array.isArray(ck.units) ? ck.units : []);
    if (paras.length) {
      mergedTextParts.push(`=== ${label} ===`);
      for (const p of paras) {
        const ref = p.section_ref ? `${p.section_ref} ` : "";
        mergedTextParts.push(`${ref}${p.text || ""}`.trim());
      }
    } else if (layer.rawText) {
      mergedTextParts.push(`=== ${label} ===`, layer.rawText);
    }
  }
  return {
    name: summaryLabels.join(" + "),
    text: mergedTextParts.join("\n\n"),
    layerCount: ordered.length,
    labels: summaryLabels,
  };
}

// ---------------------------------------------------------
// 4. OFFICIAL LAW & CIRCULAR DISCOVERY (DOMAIN-LOCKED)
// ---------------------------------------------------------
const CIRCULAR_ID_RE = /\b((?:RBI|SEBI|IRDAI|PFRDA|NPCI)\/[A-Z0-9.\-/]{4,45}|DOR\.[A-Z0-9.\-/]{4,45})\b/gi;
const STATUTE_REF_RE = /\b((?:Prevention\s+of\s+Money[- ]Laundering\s+Act(?:,\s*\d{4})?|PMLA(?:,\s*\d{4})?|PML\s+Rules(?:,\s*\d{4})?|Banking\s+Regulation\s+Act(?:,\s*\d{4})?|Reserve\s+Bank\s+of\s+India\s+Act(?:,\s*\d{4})?|Foreign\s+Exchange\s+Management\s+Act(?:,\s*\d{4})?|FEMA|SEBI\s+(?:LODR|ICDR|PIT|AIF)\s+Regulations?(?:,\s*\d{4})?|Master\s+Direction\s*[-—]?\s*[A-Za-z\s()]{3,50}(?:20\d{2})?|Know\s+Your\s+Customer\s+(?:Master\s+)?Directions?(?:,\s*\d{4})?|Digital\s+Personal\s+Data\s+Protection\s+Act(?:,\s*\d{4})?|DPDP\s+Act))\b/gi;
const TOPIC_DOMAINS = [
  { re: /\b(kyc|cdd|edd|ckycr|cersai|ovd|v-cip|pep|small\s+account)\b/i, domain: "rbi.org.in", desc: "RBI Master Direction Know Your Customer KYC PDF" },
  { re: /\b(irac|npa|asset\s+classification|income\s+recognition|provisioning)\b/i, domain: "rbi.org.in", desc: "RBI Master Circular Prudential Norms IRAC PDF" },
  { re: /\b(fmr|fraud\s+risk|fraud\s+classification|red\s+flagged\s+account)\b/i, domain: "rbi.org.in", desc: "RBI Master Directions Fraud Risk Management PDF" },
  { re: /\b(str|ctr|fiu-ind|suspicious\s+transaction|pmla|pml\s+rules|money\s+laundering)\b/i, domain: "fiuindia.gov.in", desc: "PMLA PML Rules FIU-IND reporting PDF" },
  { re: /\b(sebi|lodr|insider\s+trading|listed\s+entity|mutual\s+fund|aif)\b/i, domain: "sebi.gov.in", desc: "SEBI Master Circular Regulations PDF" },
  { re: /\b(irdai|insurer|policyholder|solvency\s+margin)\b/i, domain: "irdai.gov.in", desc: "IRDAI Master Circular Regulations PDF" },
];

export function extractOfficialDiscoveryQueries(text, maxQueries = 6) {
  const src = String(text || "");
  const out = [];
  const seen = new Set();

  for (const m of src.matchAll(CIRCULAR_ID_RE)) {
    const cid = m[1].trim();
    const k = cid.toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    const domain = cid.toUpperCase().startsWith("SEBI") ? "sebi.gov.in" : "rbi.org.in";
    const query = `site:${domain} "${cid}" filetype:pdf`;
    out.push({ trigger: cid, domain, query, searchUrl: `https://duckduckgo.com/?q=${encodeURIComponent(query)}` });
  }
  for (const m of src.matchAll(STATUTE_REF_RE)) {
    const ref = m[1].replace(/\s+/g, " ").trim();
    const k = ref.toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    const domain = /\b(act|pmla|fema|dpdp)\b/i.test(ref) ? "indiacode.nic.in" : (/\bsebi\b/i.test(ref) ? "sebi.gov.in" : "rbi.org.in");
    const query = `site:${domain} "${ref}" filetype:pdf`;
    out.push({ trigger: ref, domain, query, searchUrl: `https://duckduckgo.com/?q=${encodeURIComponent(query)}` });
  }
  for (const t of TOPIC_DOMAINS) {
    if (out.length >= maxQueries) break;
    if (!t.re.test(src)) continue;
    const k = t.desc.toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    const query = `site:${t.domain} ${t.desc}`;
    out.push({ trigger: t.domain, domain: t.domain, query, searchUrl: `https://duckduckgo.com/?q=${encodeURIComponent(query)}` });
  }
  return out.slice(0, maxQueries);
}

// ---------------------------------------------------------
// 5. 5-COLUMN DRAFT-TO-CLAUSE VERBATIM MAPPING & CSV
// ---------------------------------------------------------
export const MAP_5COL_HEADERS = ["Sr No", "Draft Sentence", "Source Clause", "Verbatim of Clause", "Verdict"];
const STATUS_PRI = { CONTRADICTION: 0, PARTIAL: 1, REVIEW: 2, MATCHED: 3, GAP: 4 };

function csvSafeCell(val) {
  let s = String(val ?? "");
  if (/^[\s]*[=+\-@\t\r]/.test(s) && !/^\s*-?\d+(?:\.\d+)?\s*$/.test(s)) s = "'" + s;
  s = s.replace(/([\r\n]+)([ \t]*[=+\-@])/g, "$1'$2");
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function build5ColMappingRows(draftUnits, results) {
  const bySent = new Map();
  for (const r of results || []) {
    const ps = String(r.policy_sentence || "").trim();
    if (!ps) continue;
    if (!bySent.has(ps)) bySent.set(ps, []);
    bySent.get(ps).push(r);
  }
  const rows = [];
  let sr = 0;
  for (const u of draftUnits || []) {
    const text = String(u.text || "").trim();
    if (!text) continue;
    let matched = (bySent.get(text) || []).slice();
    if (!matched.length) {
      matched = (results || []).filter((r) => r.policy_sentence && r.policy_sentence.includes(text));
    }
    matched.sort((a, b) => (STATUS_PRI[a.match_status] ?? 9) - (STATUS_PRI[b.match_status] ?? 9));
    sr++;
    if (!matched.length) {
      rows.push({
        "Sr No": String(sr),
        "Draft Sentence": text,
        "Source Clause": "—",
        "Verbatim of Clause": "No direct governing clause matched in loaded statute.",
        "Verdict": "NO DIRECT RULE MATCHED",
      });
      continue;
    }
    const top = matched[0];
    const srcClause = top.reg_source === "INTERNAL_PREMISE_CHECK"
      ? `Internal Logic (${top.rule_id})`
      : `${top.reg_source} — P${top.reg_paragraph}.S${top.reg_sentence_id}`;
    rows.push({
      "Sr No": String(sr),
      "Draft Sentence": text,
      "Source Clause": srcClause,
      "Verbatim of Clause": top.reg_sentence || top.match_explanation,
      "Verdict": top.match_status,
    });
  }
  return rows;
}

export function render5ColCsv(draftUnits, results) {
  const rows = build5ColMappingRows(draftUnits, results);
  const lines = [MAP_5COL_HEADERS.map(csvSafeCell).join(",")];
  for (const r of rows) lines.push(MAP_5COL_HEADERS.map((h) => csvSafeCell(r[h])).join(","));
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ---------------------------------------------------------
// 6. 20-COLUMN RFC 4180 CSV EXPORT (v6.2 PARITY)
// ---------------------------------------------------------
export const CSV_20_COLUMNS = [
  "RULE_ID", "REG_SOURCE", "REG_PARAGRAPH", "REG_SENTENCE_ID", "REG_SENTENCE",
  "REG_ATOM_ID", "REG_ATOM", "POLICY_REFERENCE", "POLICY_SENTENCE_ID", "POLICY_SENTENCE",
  "POLICY_ATOM_ID", "POLICY_ATOM", "MATCH_STATUS", "MATCH_EXPLANATION",
  "TRACEABILITY", "REVIEW_REQUIRED",
  "DERIVATION_PROOF", "DERIVATION_DEPTH", "EXPLOIT_WITNESS", "EFFECTIVE_WINDOW",
];

export function render20ColCsv(results) {
  const lines = [CSV_20_COLUMNS.map(csvSafeCell).join(",")];
  for (const r of results || []) {
    lines.push([
      r.rule_id, r.reg_source, r.reg_paragraph, r.reg_sentence_id, r.reg_sentence,
      r.reg_atom_id, r.reg_atom, r.policy_reference, r.policy_sentence_id, r.policy_sentence,
      r.policy_atom_id, r.policy_atom, r.match_status, r.match_explanation,
      r.traceability, r.review_required ? "TRUE" : "FALSE",
      r.derivation_proof || r.match_status, r.derivation_depth ?? 0,
      r.exploit_witness || "", r.effective_window || "[OPEN..OPEN]",
    ].map(csvSafeCell).join(","));
  }
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ---------------------------------------------------------
// 7. WORD-OPENABLE REDLINE DOCUMENT (.doc)
// ---------------------------------------------------------
function escHtml(s) {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function renderWordRedlineHtml(audit, draftName, regName) {
  const rows = build5ColMappingRows(audit.draft.units, audit.results);
  const bodyRows = rows.map((r) => {
    const isCtr = r.Verdict === "CONTRADICTION";
    const bg = isCtr ? "#fbf0ef" : (r.Verdict === "MATCHED" ? "#eef5ef" : (r.Verdict === "PARTIAL" || r.Verdict === "REVIEW" ? "#fcf6ea" : "#ffffff"));
    const draftHtml = isCtr
      ? `<span style="color:#8b1a1a;text-decoration:line-through;">${escHtml(r["Draft Sentence"])}</span>`
      : escHtml(r["Draft Sentence"]);
    return `<tr style="background:${bg};vertical-align:top;">
      <td style="padding:6px 8px;border:1px solid #d4d0c8;">${escHtml(r["Sr No"])}</td>
      <td style="padding:6px 8px;border:1px solid #d4d0c8;">${draftHtml}</td>
      <td style="padding:6px 8px;border:1px solid #d4d0c8;font-family:Consolas,monospace;font-size:9.5pt;">${escHtml(r["Source Clause"])}</td>
      <td style="padding:6px 8px;border:1px solid #d4d0c8;">${escHtml(r["Verbatim of Clause"])}</td>
      <td style="padding:6px 8px;border:1px solid #d4d0c8;font-weight:bold;">${escHtml(r.Verdict)}</td>
    </tr>`;
  }).join("");

  return `<!DOCTYPE html><html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>Lython Redline Report</title></head>
<body style="font-family:Calibri,Arial,sans-serif;font-size:10.5pt;color:#171614;">
  <h1 style="font-family:Georgia,serif;border-bottom:2px solid #171614;padding-bottom:6px;">Lython v6.2 — Deterministic Regulatory Redline</h1>
  <p><strong>Draft:</strong> ${escHtml(draftName)} &nbsp;|&nbsp; <strong>Governing Authority:</strong> ${escHtml(regName)}<br>
  <strong>Summary:</strong> Contradictions: ${audit.summary.CONTRADICTION} &middot; Aligned: ${audit.summary.MATCHED} &middot; Needs Revision: ${audit.summary.PARTIAL} &middot; Missing: ${audit.summary.GAP} &middot; Review: ${audit.summary.REVIEW}</p>
  <table style="border-collapse:collapse;width:100%;font-size:9.5pt;">
    <thead><tr style="background:#171614;color:#fafaf8;">
      <th style="padding:6px 8px;border:1px solid #171614;">#</th>
      <th style="padding:6px 8px;border:1px solid #171614;">Draft Sentence</th>
      <th style="padding:6px 8px;border:1px solid #171614;">Source Clause</th>
      <th style="padding:6px 8px;border:1px solid #171614;">Verbatim of Clause</th>
      <th style="padding:6px 8px;border:1px solid #171614;">Verdict</th>
    </tr></thead>
    <tbody>${bodyRows}</tbody>
  </table>
  <p style="font-size:8.5pt;color:#615c55;margin-top:16px;">Generated locally by Lython (The Finvocates). For native OOXML margin comment balloons (.docx), use the standalone Windows desktop app (lython.exe).</p>
</body></html>`;
}
