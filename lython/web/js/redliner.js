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
  if (/^CONTRADICTION\s*\[[^\]]*\]:\s*Formal\s+conflict\s+proven\s+by\s+exact\s+constraint\s+check:/i.test(raw)) {
    return "Potential conflict identified between the draft clause and the Governing Direction.";
  }
  if (/MODALITY_DOWNGRADE/i.test(raw)) {
    return "Governing Direction is MANDATORY, but the draft weakens it to PERMITTED.";
  }
  if (/MODALITY_SOFTENING/i.test(raw)) {
    return "Governing Direction is MANDATORY, but the draft softens it to RECOMMENDED.";
  }
  if (/GOVERNANCE_RANK_DOWNGRADE|REG_MIN_RANK_/i.test(raw)) {
    return "Draft delegates authority below the level required by the Governing Direction.";
  }
  if (/DURATION_BREACH|BPS_BREACH|BOUND_DIRECTION_VIOLATION|THRESHOLD_BREACH/i.test(raw)) {
    const md = raw.match(/Draft\s*\(([^)]+)\)/i);
    const mr = raw.match(/(?:statute|Governing Direction)\s*\(([^)]+)\)/i);
    if (md && mr) {
      return `Draft threshold/bound (${md[1]}) does not meet the Governing Direction (${mr[1]}).`;
    }
    return "Draft numeric bound or threshold conflicts with the Governing Direction.";
  }
  if (/\bH09\b|QUALIFIER_OMITTED/i.test(raw)) {
    return "Draft omits a mandatory restrictor or qualifier from the Governing Direction.";
  }
  if (/\bH08\b|QUANTIFIER_WEAKENED/i.test(raw)) {
    return "Draft narrows universal applicability required by the Governing Direction.";
  }
  if (/\bH17\b|SCOPE_NARROWED/i.test(raw)) {
    return "Draft adds an unapproved narrowing qualifier beyond the Governing Direction scope.";
  }
  if (/\bH07\b|DISCRETIONARY_HEDGE/i.test(raw)) {
    return "Draft adds discretionary hedging language that weakens a mandatory duty.";
  }
  if (/^CONTRADICTION\s*\[[^\]]+\]:/i.test(raw)) {
    return raw
      .split(/\r?\n\s*(?:Clause|Against|Difference|Grade|Query)\s*:/i)[0]
      .replace(/^CONTRADICTION\s*\[[^\]]+\]:\s*/i, "")
      .replace(/\[[^\]]*\]/g, "")
      .replace(/\b(?:P\d+\.S\d+|ACT_[A-Z_]+|H\d{2}|V5_FUNNEL_\d+|REG_[A-Z0-9_]+|DRAFT_[A-Z0-9_]+)\b/g, "")
      .replace(/\bFormal\s+conflict\s+proven\b/gi, "Potential conflict identified")
      .replace(/\s{2,}/g, " ")
      .trim();
  }
  if (/^CONTRADICTION:/i.test(raw)) {
    return raw
      .split(/\r?\n\s*(?:Clause|Against|Difference|Grade|Query)\s*:/i)[0]
      .replace(/^CONTRADICTION:\s*/i, "")
      .replace(/\[[^\]]*\]/g, "")
      .replace(/\b(?:P\d+\.S\d+|ACT_[A-Z_]+|H\d{2}|V5_FUNNEL_\d+|REG_[A-Z0-9_]+|DRAFT_[A-Z0-9_]+)\b/g, "")
      .replace(/\bFormal\s+conflict\s+proven\b/gi, "Potential conflict identified")
      .replace(/\s{2,}/g, " ")
      .trim();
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

function recommendedEditForFinding(r) {
  const expl = String(r.match_explanation || "");
  const wit = String(r.smt_witness || "");
  if (/MODALITY_DOWNGRADE/i.test(expl)) {
    return "Replace permissive phrasing ('may'/'can') with mandatory 'shall' to match the Governing Direction.";
  }
  if (/GOVERNANCE_RANK_DOWNGRADE/i.test(expl) || /REG_MIN_RANK_/i.test(wit)) {
    return "Escalate approval/reporting authority to match the Governing Direction authority level.";
  }
  if (/BOUND_DIRECTION_VIOLATION|DURATION_BREACH|BPS_BREACH/i.test(expl)) {
    return "Update the draft timeline or numeric bound to meet the Governing Direction threshold.";
  }
  if (/THRESHOLD_BREACH/i.test(expl)) {
    return "Align the draft reporting threshold to cover all cases required by the Governing Direction.";
  }
  if (/QUALIFIER_OMITTED|H09/i.test(expl)) {
    return "Restore the omitted mandatory restrictor/qualifier specified in the Governing Direction.";
  }
  if (/QUANTIFIER_WEAKENED|H08/i.test(expl)) {
    return "Restore universal applicability ('all'/'every') to match the Governing Direction.";
  }
  if (/SCOPE_NARROWED|H17/i.test(expl)) {
    return "Remove the unapproved narrowing qualifier so full Governing Direction scope is covered.";
  }
  if (/DISCRETIONARY_HEDGE|H07/i.test(expl)) {
    return "Remove the discretionary hedge phrase and state the mandatory obligation plainly.";
  }
  return "Align the draft obligation wording with the Governing Direction requirement.";
}

function highlightConflictTriggerHtml(escapedText, finding) {
  let t = escapedText;
  const expl = String(finding.match_explanation || "");
  const wit = String(finding.smt_witness || "");
  if (/MODALITY_DOWNGRADE/i.test(expl)) {
    t = t.replace(/\b(may|can)\b/i, '<mark class="conflict-trigger">$1</mark>');
  } else if (/GOVERNANCE_RANK_DOWNGRADE/i.test(expl) || /REG_MIN_RANK_/i.test(wit)) {
    t = t.replace(
      /\b(Senior Management|Standing Committee|Branch Controller|Branch Manager|Regional Head|Top Management|SCCS)\b/i,
      '<mark class="conflict-trigger">$1</mark>'
    );
  } else if (/BOUND|DURATION|THRESHOLD|BPS/i.test(expl) || /\b(?:rs\.?|inr|₹)\s*\d|\b\d+\s*(?:working\s+days?|days?|hours?|months?|years?|%|crore|lakh)\b/i.test(t)) {
    t = t.replace(
      /((?:rs\.?|inr|₹)\s*\d+(?:[.,]\d+)?\s*(?:crores?|lakhs?|thousand)?(?:\s+and\s+above|\s+or\s+more|\s+and\s+below)?|\b\d+(?:\.\d+)?\s*(?:working\s+days?|days?|hours?|months?|years?|%|crores?|lakhs?))/i,
      '<mark class="conflict-trigger">$1</mark>'
    );
  }
  return t;
}

function sanitizePlainExplanation(text) {
  return String(text || "")
    .replace(/\bZ3_UNSAT_CORE\b|\bZ3_SAT\b|\bVenn\s*[-+]?\d+(?:\s*\([A-Z]+\))?|\bSVO\s*\d\/\d\b/gi, "")
    .replace(/\b(?:REG_PROHIBITS|REG_MANDATES|DRAFT_ALLOWS|DRAFT_EXEMPTS_OR_FORBIDS|REG_MIN_RANK|DRAFT_RANK)_[A-Z0-9_]+\b/g, "")
    .replace(/\bFormal\s+conflict\s+proven\b/gi, "Potential conflict identified")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function renderFindingBlock(x) {
  const isSelf = x.reg_source === "INTERNAL_PREMISE_CHECK";
  const isCtr = safeStatus(x.match_status) === "CONTRADICTION";
  const label = isSelf ? "Self-consistency issue" : (isCtr ? "Potential Conflict" : (STATUS_LABELS[safeStatus(x.match_status)] || "Finding"));
  const cleanText = sanitizePlainExplanation(plainExplanation(x));
  const sourceQuote = !isSelf && x.reg_sentence
    ? `<blockquote class="quote-rule"><span class="quote-label">Governing text</span>“${escapeHtml(x.reg_sentence)}”</blockquote>`
    : "";
  const recEditHtml = isCtr
    ? `<p class="recommended-edit"><strong>Recommended Edit:</strong> ${escapeHtml(recommendedEditForFinding(x))}</p>`
    : "";

  const priorityPill = x.priority
    ? `<span class="meta-pill pill-${x.priority === "P1" ? "p1" : "p2"}">${escapeHtml(x.priority)}</span>`
    : "";
  const citePill = x.cited_clause
    ? `<span class="meta-pill pill-cite">Pinned: ${escapeHtml(x.cited_clause)}</span>`
    : "";
  const trinaryMeta = x.trinary_state && TRINARY_LABELS[x.trinary_state]
    ? `<div>Logic State: ${escapeHtml(TRINARY_LABELS[x.trinary_state])}</div>`
    : "";
  const svoMeta = x.svo_match_score
    ? `<div>SVO Match: ${escapeHtml(x.svo_match_score)}</div>`
    : "";
  const tripleProofHtml = Array.isArray(x.triple_diffs) && x.triple_diffs.length
    ? `<div class="triple-proof"><strong>SVO Triple Proof:</strong>${x.triple_diffs.map((td) => {
        const v = String(td.verdict || "");
        const sym = v.startsWith("STRICTER") || v.startsWith("NUMERIC_STRICTER") ? "&#8596;" : "&ne;";
        return `<div>${escapeHtml(td.reg_triple || "")} ${sym} ${escapeHtml(td.draft_triple || "")} [${escapeHtml(v)}]</div>`;
      }).join("")}</div>`
    : "";

  return `
    <div class="plain-finding">
      <div class="plain-finding-head">
        <span class="verdict-tag tag-${safeStatus(x.match_status)}">${escapeHtml(label)}</span>
        ${priorityPill}${citePill}
        <span class="plain-finding-msg">${escapeHtml(cleanText)}</span>
      </div>
      ${sourceQuote}
      ${recEditHtml}
      <details class="tech-trail">
        <summary>Technical audit trail (${escapeHtml(x.rule_id)})</summary>
        <div class="tech-trail-body mono">
          ${trinaryMeta}
          ${svoMeta}
          ${tripleProofHtml}
          <div>Engine Finding: ${escapeHtml(x.match_explanation || "")}</div>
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

  const dcs = (audit.coverage_report && audit.coverage_report.draft_clause_summary) || null;
  const draftConflictCount = dcs ? Number(dcs.CONTRADICTION || 0) : contradictions.length;
  const svoConflictCount = contradictions.length;
  const dcTotal = dcs
    ? Number(dcs.MATCHED || 0) + Number(dcs.CONTRADICTION || 0) + Number(dcs.PARTIAL || 0) + Number(dcs.REVIEW || 0)
    : results.filter((r) => r.match_status !== "GAP").length;

  const summaryBits = [];
  if (draftConflictCount) summaryBits.push(`${draftConflictCount} potential conflict${draftConflictCount === 1 ? "" : "s"} (${svoConflictCount} SVO trigger${svoConflictCount === 1 ? "" : "s"})`);
  if (dcs ? dcs.PARTIAL : summary.PARTIAL) {
    const pv = dcs ? Number(dcs.PARTIAL || 0) : summary.PARTIAL;
    summaryBits.push(`${pv} needing revision`);
  }
  if (dcs ? dcs.REVIEW : summary.REVIEW) {
    const rv = dcs ? Number(dcs.REVIEW || 0) : summary.REVIEW;
    summaryBits.push(`${rv} needing review`);
  }
  if (dcs ? dcs.MATCHED : summary.MATCHED) {
    const mv = dcs ? Number(dcs.MATCHED || 0) : summary.MATCHED;
    summaryBits.push(`${mv} aligned`);
  }
  const overviewLine = summaryBits.length
    ? `Checked ${dcTotal} draft clauses (from ${results.length} SVO checks) against ${regulation.units.length} complete statutory sentences: ${summaryBits.join(", ")}.`
    : `Checked ${dcTotal} draft clauses (from ${results.length} SVO checks) against ${regulation.units.length} complete statutory sentences. No conflicts found.`;

  const renderGroupCard = (r) => {
    const cssClass = r.match_status === "CONTRADICTION" ? "status-CONTRADICTION" : `status-${safeStatus(r.match_status)}`;
    const draftQuote = r.policy_sentence
      ? `<div class="redline-text">${r.match_status === "CONTRADICTION" ? highlightConflictTriggerHtml(escapeHtml(r.policy_sentence), r) : escapeHtml(r.policy_sentence)}</div>`
      : "";
    const pageBits = [];
    if (r.draft_page) pageBits.push(`Draft p. ${r.draft_page}`);
    if (r.reg_page) pageBits.push(`Governing Dir. p. ${r.reg_page}`);
    const pageBadge = pageBits.length ? `<span class="meta-pill pill-svo">${escapeHtml(pageBits.join(" | "))}</span>` : "";
    return `
      <article class="redline-clause ${cssClass}">
        <div class="clause-top">
          <span class="badge badge-${safeStatus(r.match_status)}">${escapeHtml(r.match_status === "CONTRADICTION" ? "Potential Conflict" : (STATUS_LABELS[safeStatus(r.match_status)] || r.match_status))}</span>
          <span class="clause-ref mono">${escapeHtml(r.rule_id)}</span>
          ${pageBadge}
        </div>
        ${draftQuote}
        <div class="clause-findings">${renderFindingBlock(r)}</div>
      </article>`;
  };

  // v7.6.1: Unified Draft Clause + SVO Trigger reconciliation header on Potential Conflicts drawer
  const groups = [
    { key: "ctr", title: `Potential Conflicts (${draftConflictCount} Draft Clauses · ${svoConflictCount} SVO Triggers)`, items: contradictions, open: true, cls: "grp-ctr", countLabel: `${draftConflictCount} / ${svoConflictCount}` },
    { key: "gap", title: "Missing Statutory Mandates (P1)", items: missingP1, open: false, cls: "grp-gap", countLabel: String(missingP1.length) },
    { key: "par", title: "Needs Revision (Partial)", items: partials, open: false, cls: "grp-par", countLabel: String(partials.length) },
    { key: "rev", title: "Needs Review", items: reviews, open: false, cls: "grp-rev", countLabel: String(reviews.length) },
    { key: "mat", title: "Aligned Clauses", items: aligned, open: false, cls: "grp-mat", countLabel: String(aligned.length) },
  ];

  const groupsHtml = groups
    .map(
      (g) => `
      <details class="severity-drawer ${g.cls}" data-sev-key="${g.key}" ${g.open ? "open" : ""}>
        <summary>
          <strong>${escapeHtml(g.title)}</strong>
          <span class="sev-count">${escapeHtml(g.countLabel)}</span>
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
      <strong>Coverage (Fail-Closed):</strong>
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
