/**
 * =========================================================
 * DETERMINISTIC REDLINER & CONTEXTUAL RADIUS RENDERER v7.0
 * =========================================================
 * Priority 1 / Priority 2 Triage + Two-Bit Trinary Venn Badges
 * + Exact Clause-Citation Pins + Separate PDF_CLEANING_LOG Drawer
 */

/**
 * Minimal heading heuristic for visual grouping (no proprietary compiler code).
 */
function isHeadingLine(text) {
  const stripped = String(text || "").trim();
  if (!stripped || /[.!?]$/.test(stripped)) return false;
  if (stripped.split(/\s+/).length > 14) return false;
  if (/\b(?:shall|must|may|should|will|cannot|is|are|was|were|be|been|has|have|had|means|includes|required|prohibited|exempt)\b/i.test(stripped)) return false;
  return true;
}

export function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const ALLOWED_STATUSES = new Set(["MATCHED", "PARTIAL", "CONTRADICTION", "GAP", "REVIEW"]);

function safeStatus(status) {
  return ALLOWED_STATUSES.has(status) ? status : "REVIEW";
}

const STATUS_ORDER = { CONTRADICTION: 0, REVIEW: 1, PARTIAL: 2, GAP: 3, MATCHED: 4 };
const STATUS_LABELS = {
  CONTRADICTION: "Contradiction",
  REVIEW: "Needs Review",
  PARTIAL: "Needs Revision",
  GAP: "Missing Duty",
  MATCHED: "Aligned",
};

const TRINARY_LABELS = {
  "+1": "Venn +1 (IS)",
  "0": "Venn 0 (PARTLY)",
  "-1": "Venn -1 (NOT)",
};

function plainExplanation(r) {
  const raw = String(r.match_explanation || "").trim();
  if (r.reg_source === "INTERNAL_PREMISE_CHECK") {
    return raw
      .replace(/^(INTERNAL CONTRADICTION|INTERNAL MODALITY CLASH|TEMPORAL SELF-CONTRADICTION|INTERNAL TEMPORAL INVERSION|PREMISE EXCEEDED \/ BLANKET ABSOLUTISM|PREMISE EXCEEDED \/ SCOPE ESCALATION|UNSUPPORTED INFERENTIAL LEAP|CIRCULAR DEFINITION|INTERNAL MANDATE-EXEMPTION COLLISION|AMBIGUOUS DOUBLE NEGATION|SELF-NULLIFYING MANDATE|IMPOSSIBLE QUANTITATIVE BOUND|CONFLICTING NUMERIC BOUNDS)\s*\[INT_\d+\]:\s*/i, "");
  }
  if (/^CATEGORICAL_MATCH\s*\(ALIGNED_STRICTER\):/i.test(raw)) {
    return "Your draft is stricter than the governing permission — this is compliant.";
  }
  if (/^CATEGORICAL_MATCH:/i.test(raw)) {
    return "This sentence aligns with the governing rule in action, subject, strength of obligation, and checked quantitative/governance constraints.";
  }
  if (/^UNPARSED_RULE:/i.test(raw)) {
    return "Lython could not deterministically structure this governing sentence. Manual legal/compliance review is required (fail-closed safeguard).";
  }
  if (/^SUSPICIOUS_HOMOGLYPH:/i.test(raw)) {
    return raw.replace(/^SUSPICIOUS_HOMOGLYPH:\s*/i, "");
  }
  if (/^CONTRADICTION\s*\[[^\]]+\]:/i.test(raw)) {
    return raw.replace(/^CONTRADICTION\s*\[[^\]]+\]:\s*/i, "");
  }
  if (/^CONTRADICTION:/i.test(raw)) {
    return raw.replace(/^CONTRADICTION:\s*/i, "");
  }
  if (/^PINNED_CITATION:/i.test(raw)) {
    return raw.replace(/^PINNED_CITATION:\s*/i, "");
  }
  if (/^POLARITY_CONFLICT:/i.test(raw)) {
    return "Your draft appears to allow or require something that the governing rule restricts or forbids (or vice versa). Please verify wording carefully.";
  }
  if (/^FAIL_CLOSED:/i.test(raw)) {
    return "More than one sentence in your draft conflicts on this point. Please resolve the contradiction.";
  }
  if (/^PARTIAL_MATCH:/i.test(raw)) {
    const body = raw.replace(/^PARTIAL_MATCH:\s*/i, "");
    const parts = [];
    if (/Modality weakened/i.test(body)) {
      parts.push("The governing rule is mandatory, but your draft softens it (for example, using 'may' or 'should' instead of 'shall' or 'must').");
    }
    if (/Missing derived constraint/i.test(body)) {
      parts.push("A required sequence or condition from the governing rule (such as completing verification before opening an account) is missing.");
    }
    if (/Partial object scope/i.test(body)) {
      parts.push("Your draft covers only part of what the governing rule requires.");
    }
    if (/Actor mismatch/i.test(body)) {
      parts.push("The responsible party named in your draft differs from the governing rule.");
    }
    return parts.length ? parts.join(" ") : "Your draft partially addresses this rule and needs tighter wording.";
  }
  return raw.replace(/^LOUD_FAIL:\s*/i, "");
}

function renderFindingBlock(x) {
  const isSelf = x.reg_source === "INTERNAL_PREMISE_CHECK";
  const label = isSelf ? "Self-consistency issue" : (STATUS_LABELS[safeStatus(x.match_status)] || "Finding");
  const cleanText = plainExplanation(x);
  const sourceQuote = !isSelf && x.reg_sentence
    ? `<blockquote class="quote-rule"><span class="quote-label">Governing text</span>“${escapeHtml(x.reg_sentence)}”</blockquote>`
    : "";

  const priorityPill = x.priority
    ? `<span class="meta-pill pill-${x.priority === "P1" ? "p1" : "p2"}">${escapeHtml(x.priority)}</span>`
    : "";
  const trinaryPill = x.trinary_state && TRINARY_LABELS[x.trinary_state]
    ? `<span class="meta-pill pill-trinary">${escapeHtml(TRINARY_LABELS[x.trinary_state])}</span>`
    : "";
  const citePill = x.cited_clause
    ? `<span class="meta-pill pill-cite">Pinned: ${escapeHtml(x.cited_clause)}</span>`
    : "";
  const svoPill = x.svo_match_score
    ? `<span class="meta-pill pill-svo">SVO ${escapeHtml(x.svo_match_score)}</span>`
    : "";

  return `
    <div class="plain-finding">
      <div class="plain-finding-head">
        <span class="verdict-tag tag-${safeStatus(x.match_status)}">${escapeHtml(label)}</span>
        ${priorityPill}${trinaryPill}${citePill}${svoPill}
        <span class="plain-finding-msg">${escapeHtml(cleanText)}</span>
      </div>
      ${sourceQuote}
      <details class="tech-trail">
        <summary>Technical audit trail (${escapeHtml(x.rule_id)})</summary>
        <div class="tech-trail-body mono">
          <div>${isSelf ? "Rule" : "Statutory IR"}: ${escapeHtml(x.reg_atom)}</div>
          ${x.policy_atom ? `<div>Draft Claim: ${escapeHtml(x.policy_atom)}</div>` : ""}
          <div>Trace: ${escapeHtml(x.traceability)}</div>
        </div>
      </details>
    </div>`;
}

export function renderRedlineView(container, audit) {
  const { draft, regulation, results, summary } = audit;

  const contradictions = results.filter((r) => r.match_status === "CONTRADICTION");
  const missingP1 = results.filter((r) => r.match_status === "GAP" && r.in_radius !== false);
  const partials = results.filter((r) => r.match_status === "PARTIAL");
  const reviews = results.filter((r) => r.match_status === "REVIEW");
  const aligned = results.filter((r) => r.match_status === "MATCHED");
  const outRadiusGaps = results.filter((r) => r.match_status === "GAP" && r.in_radius === false);

  const summaryBits = [];
  if (summary.CONTRADICTION) summaryBits.push(`${summary.CONTRADICTION} contradiction${summary.CONTRADICTION === 1 ? "" : "s"}`);
  if (summary.GAP) summaryBits.push(`${summary.GAP} missing obligation${summary.GAP === 1 ? "" : "s"}`);
  if (summary.PARTIAL) summaryBits.push(`${summary.PARTIAL} needing revision`);
  if (summary.REVIEW) summaryBits.push(`${summary.REVIEW} needing review`);
  if (summary.MATCHED) summaryBits.push(`${summary.MATCHED} aligned`);
  const overviewLine = summaryBits.length
    ? `Checked ${draft.units.length} draft sentence${draft.units.length === 1 ? "" : "s"} against ${regulation.units.length} complete statutory sentence${regulation.units.length === 1 ? "" : "s"}: ${summaryBits.join(", ")}.`
    : `Checked ${draft.units.length} draft sentence${draft.units.length === 1 ? "" : "s"} against ${regulation.units.length} complete statutory sentence${regulation.units.length === 1 ? "" : "s"}. No conflicts found.`;

  const renderGroupCard = (r) => {
    const cssClass = r.match_status === "CONTRADICTION" ? "status-GAP" : `status-${safeStatus(r.match_status)}`;
    const draftQuote = r.policy_sentence
      ? `<div class="redline-text">${r.match_status === "CONTRADICTION" ? `<span class="redline-strike">${escapeHtml(r.policy_sentence)}</span>` : escapeHtml(r.policy_sentence)}</div>`
      : "";
    return `
      <article class="redline-clause ${cssClass}">
        <div class="clause-top">
          <span class="badge badge-${safeStatus(r.match_status)}">${escapeHtml(STATUS_LABELS[safeStatus(r.match_status)] || r.match_status)}</span>
          <span class="clause-ref mono">${escapeHtml(r.rule_id)}</span>
          ${r.policy_reference && r.policy_reference !== "NONE" ? `<span class="meta-pill pill-svo">${escapeHtml(r.policy_reference)}</span>` : ""}
        </div>
        ${draftQuote}
        <div class="clause-findings">${renderFindingBlock(r)}</div>
      </article>`;
  };

  // v7.2.0 B2: Strict severity grouping — ONLY Contradictions expanded by default;
  // all other buckets collapsed with lazy DOM rendering on toggle event.
  const groups = [
    { key: "ctr", title: "Categorical Contradictions", items: contradictions, open: true, cls: "grp-ctr" },
    { key: "gap", title: "Missing Statutory Mandates (P1)", items: missingP1, open: false, cls: "grp-gap" },
    { key: "par", title: "Needs Revision (Partial)", items: partials, open: false, cls: "grp-par" },
    { key: "rev", title: "Needs Review", items: reviews, open: false, cls: "grp-rev" },
    { key: "mat", title: "Aligned Clauses", items: aligned, open: false, cls: "grp-mat" },
  ];

  const groupsHtml = groups
    .map(
      (g) => `
      <details class="severity-drawer ${g.cls}" data-sev-key="${g.key}" ${g.open ? "open" : ""}>
        <summary>
          <strong>${escapeHtml(g.title)}</strong>
          <span class="sev-count">${g.items.length}</span>
        </summary>
        <div class="severity-drawer-body" data-sev-body="${g.key}"></div>
      </details>`
    )
    .join("");

  const outRadiusDrawer = outRadiusGaps.length
    ? `<details class="card" style="margin-top:16px;"><summary><strong>Priority 2 — Background clauses outside this draft’s perimeter (${outRadiusGaps.length})</strong> — low/no intersection with your draft; available in the Matrix &amp; CSV</summary><p class="hint" style="margin-top:8px;">Lython separates unrelated statutory chapters into Priority 2 so you can focus strictly on active breaches and intersecting obligations.</p></details>`
    : "";

  const cleaningLog = audit.pdf_cleaning_log || regulation.filteredUnits || [];
  const filteredDrawer = cleaningLog.length
    ? `<details class="card" style="margin-top:12px;"><summary><strong>PDF Cleaning Log (${cleaningLog.length})</strong> — headers, page numbers, table-of-contents lines, and non-sentence fragments quarantined separately from Needs Review</summary><div style="margin-top:10px;max-height:240px;overflow:auto;">${cleaningLog
        .slice(0, 100)
        .map((f) => `<div class="mono" style="margin-bottom:4px;">[Page ${f.page_number} | ${escapeHtml(f.reason)}] ${escapeHtml(f.text)}</div>`)
        .join("")}</div></details>`
    : "";

  const cov = audit.coverage || {
    total_reg_sentences: regulation.units.length,
    parsed_count: regulation.units.length,
    unparsed_review_count: 0,
    pdf_cleaning_count: cleaningLog.length,
    constraints_checked: "amounts, durations, %, comparators, temporal order, approvers, jurisdiction",
  };
  const coverageBannerHtml = `
    <div class="card" style="margin:12px 0 16px;padding:12px 14px;border-left:3px solid ${cov.unparsed_review_count ? "#b45309" : "#15803d"};background:var(--fog,#f0efec);font-size:0.88rem;">
      <strong>Coverage (Fail-Closed v${escapeHtml(audit.version || "7.2.0")}):</strong>
      Parsed <strong>${cov.parsed_count} / ${cov.total_reg_sentences}</strong> complete statutory sentences;
      <strong>${cov.unparsed_review_count}</strong> unparsed substantive rule${cov.unparsed_review_count === 1 ? "" : "s"} routed to Manual Review;
      <strong>${cov.pdf_cleaning_count ?? cleaningLog.length}</strong> PDF fragments isolated in Cleaning Log.
      <div class="hint" style="margin-top:4px;font-size:0.78rem;">Ordered strictly by severity. Non-contradiction sections are collapsed by default to keep large audits fast.</div>
    </div>`;

  container.innerHTML = `
    <div class="redline-doc">
      <div class="redline-header">
        <h3 style="margin:0 0 6px;">Examiner Audit Findings — Severity Ordered</h3>
        <p class="audit-overview">${escapeHtml(overviewLine)}</p>
        ${coverageBannerHtml}
      </div>
      ${groupsHtml}
      ${outRadiusDrawer}
      ${filteredDrawer}
    </div>`;

  // Wire lazy DOM rendering on toggle so 2,000+ findings never lag the browser
  const byKey = new Map(groups.map((g) => [g.key, g]));
  const CAP = 50;
  const renderBucket = (bodyEl, items) => {
    if (!items.length) {
      bodyEl.innerHTML = '<p class="hint" style="padding:8px 0;">None in this audit run.</p>';
      return;
    }
    let shown = Math.min(items.length, CAP);
    const draw = () => {
      const more = shown < items.length
        ? `<div style="text-align:center;margin:10px 0;"><button type="button" class="subtle btn-sev-more">Show more (${items.length - shown} remaining of ${items.length})</button></div>`
        : "";
      bodyEl.innerHTML = items.slice(0, shown).map(renderGroupCard).join("") + more;
      const btn = bodyEl.querySelector(".btn-sev-more");
      if (btn) {
        btn.addEventListener("click", () => {
          shown = Math.min(items.length, shown + CAP);
          draw();
        });
      }
    };
    draw();
  };

  container.querySelectorAll("details.severity-drawer").forEach((det) => {
    const k = det.getAttribute("data-sev-key");
    const grp = byKey.get(k);
    const bodyEl = det.querySelector(`[data-sev-body="${k}"]`);
    if (!grp || !bodyEl) return;
    let loaded = false;
    const ensure = () => {
      if (!loaded) {
        loaded = true;
        renderBucket(bodyEl, grp.items);
      }
    };
    if (grp.open) ensure();
    det.addEventListener("toggle", () => {
      if (det.open) ensure();
    });
  });
}

export function renderMatrixTable(container, results, filterStatus = "ALL") {
  let filtered;
  if (filterStatus === "ALL") filtered = results.filter((r) => r.in_radius !== false);
  else if (filterStatus === "FULL_STATUTE") filtered = results;
  else if (filterStatus === "P1") filtered = results.filter((r) => r.priority === "P1");
  else if (filterStatus === "P2") filtered = results.filter((r) => r.priority === "P2");
  else if (filterStatus === "GAP") filtered = results.filter((r) => r.match_status === "GAP" && r.in_radius !== false);
  else filtered = results.filter((r) => r.match_status === filterStatus);

  const displayRows = filtered.slice(0, 250);
  const rowsHtml = displayRows
    .map(
      (r) => `
    <tr>
      <td class="mono"><strong>${escapeHtml(r.rule_id)}</strong><div class="mono" style="font-size:0.72rem;">${escapeHtml(r.priority || "P1")} | ${escapeHtml(r.trinary_state || "0")}</div></td>
      <td><span class="badge badge-${safeStatus(r.match_status)}">${escapeHtml(r.match_status)}</span>${r.in_radius === false ? ' <span class="mono">(P2)</span>' : ""}</td>
      <td class="mono">P${escapeHtml(r.reg_paragraph)}.S${escapeHtml(r.reg_sentence_id)}</td>
      <td>${escapeHtml(r.reg_sentence)}</td>
      <td class="mono">${escapeHtml(r.reg_atom)}</td>
      <td>${escapeHtml(r.policy_sentence || "—")}</td>
      <td class="mono">${escapeHtml(r.policy_atom || "—")}</td>
      <td>${escapeHtml(r.match_explanation)}</td>
      <td class="mono">${escapeHtml(r.traceability)}</td>
      <td class="mono">${r.review_required ? "TRUE" : "FALSE"}</td>
    </tr>`
    )
    .join("");

  container.innerHTML = `
    ${filtered.length > 250 ? `<p class="hint">Showing first 250 of ${filtered.length} rows in browser table (download CSV for complete ${filtered.length}-row report).</p>` : ""}
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>RULE_ID</th><th>MATCH_STATUS</th><th>REG_LOC</th><th>REG_SENTENCE</th>
            <th>REG_ATOM</th><th>POLICY_SENTENCE</th><th>POLICY_ATOM</th>
            <th>MATCH_EXPLANATION</th><th>TRACEABILITY</th><th>REVIEW_REQUIRED</th>
          </tr>
        </thead>
        <tbody>${rowsHtml || '<tr><td colspan="10">No rows match the selected filter.</td></tr>'}</tbody>
      </table>
    </div>`;
}

export function renderIrInspector(container, audit) {
  const { regulation, draft } = audit;
  container.innerHTML = `
    <div class="card">
      <h3 style="margin-top:0;">Regulation Compiled Cassette IR (<code>${escapeHtml(regulation.ck.source_name)}</code>)</h3>
      <p class="hint">Schema: v${escapeHtml(regulation.ck.schema_version || "0.6")} | SHA-256: <span class="mono">${escapeHtml(regulation.ck.source_sha256)}</span> | Complete Sentences: ${regulation.units.length} | Cleaning Log: ${(regulation.filteredUnits || []).length} | Definitions: ${(regulation.definitions || []).length} | Atoms: ${(regulation.atoms || []).length}</p>
      <pre class="code-block">${escapeHtml(regulation.ck.dsl_preview || "(No atoms compiled)")}</pre>
      <details>
        <summary>Inspect Extracted Document Ontology (${(regulation.definitions || []).length} Definition / IS_A Edges)</summary>
        <pre class="code-block">${escapeHtml(JSON.stringify(regulation.definitions || [], null, 2))}</pre>
      </details>
    </div>
    <div class="card">
      <h3 style="margin-top:0;">Draft Compiled IR (<code>${escapeHtml(draft.ck.source_name)}</code>)</h3>
      <p class="hint">SHA-256: <span class="mono">${escapeHtml(draft.ck.source_sha256)}</span> | Complete Sentences: ${draft.units.length} | Claims: ${(draft.claims || []).length} | Atoms: ${(draft.atoms || []).length}</p>
      <pre class="code-block">${escapeHtml(draft.ck.dsl_preview || "(No SVO atoms; see Logical Claims below)")}</pre>
      <details>
        <summary>Inspect Draft Logical Claims (${(draft.claims || []).length})</summary>
        <pre class="code-block">${escapeHtml(JSON.stringify(draft.claims || [], null, 2))}</pre>
      </details>
    </div>`;
}

export function renderLedgerView(container, ledger, verified) {
  const rows = ledger
    .slice(0, 200)
    .map(
      (e) => `
    <tr>
      <td class="mono">${e.index}</td>
      <td class="mono">${escapeHtml(e.rule_id)}</td>
      <td><span class="badge badge-${safeStatus(e.match_status)}">${escapeHtml(e.match_status)}</span></td>
      <td class="mono">${escapeHtml(e.prev_hash.slice(0, 12))}...</td>
      <td class="mono">${escapeHtml(e.entry_hash.slice(0, 16))}...</td>
      <td class="mono">${escapeHtml(e.timestamp)}</td>
    </tr>`
    )
    .join("");

  container.innerHTML = `
    <div class="card">
      <p><strong>Audit Ledger Integrity Check:</strong> <span class="badge ${verified ? "badge-MATCHED" : "badge-GAP"}">${verified ? "SHA-256 CHAIN VERIFIED" : "TAMPER DETECTED"}</span> (${ledger.length} entries)</p>
      <div class="table-wrap">
        <table>
          <thead><tr><th>#</th><th>RULE_ID</th><th>STATUS</th><th>PREV_HASH</th><th>ENTRY_HASH</th><th>TIMESTAMP</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    </div>`;
}
