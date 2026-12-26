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

  const byDraftKey = new Map();
  for (const r of results) {
    if (!r.policy_sentence_id || r.policy_reference === "NONE") continue;
    const refPart = String(r.policy_reference).split(":").slice(1).join(":");
    const pIds = Array.from(refPart.matchAll(/P(\d+)/g), (m) => Number(m[1]));
    if (!pIds.length) continue;
    const sIds = String(r.policy_sentence_id).split(/[,+]/).map((x) => x.trim()).filter(Boolean);
    sIds.forEach((sId, idx) => {
      const pId = pIds[idx] ?? pIds[0];
      const key = `${pId}:${sId}`;
      if (!byDraftKey.has(key)) byDraftKey.set(key, []);
      byDraftKey.get(key).push(r);
    });
  }

  const summaryBits = [];
  if (summary.CONTRADICTION) summaryBits.push(`${summary.CONTRADICTION} contradiction${summary.CONTRADICTION === 1 ? "" : "s"}`);
  if (summary.REVIEW) summaryBits.push(`${summary.REVIEW} item${summary.REVIEW === 1 ? "" : "s"} needing review`);
  if (summary.PARTIAL) summaryBits.push(`${summary.PARTIAL} clause${summary.PARTIAL === 1 ? "" : "s"} needing revision`);
  if (summary.GAP) summaryBits.push(`${summary.GAP} missing obligation${summary.GAP === 1 ? "" : "s"} in this topic`);
  if (summary.MATCHED) summaryBits.push(`${summary.MATCHED} aligned rule${summary.MATCHED === 1 ? "" : "s"}`);
  const overviewLine = summaryBits.length
    ? `Checked ${draft.units.length} draft sentence${draft.units.length === 1 ? "" : "s"} against ${regulation.units.length} complete statutory sentence${regulation.units.length === 1 ? "" : "s"}: found ${summaryBits.join(", ")}.`
    : `Checked ${draft.units.length} draft sentence${draft.units.length === 1 ? "" : "s"} against ${regulation.units.length} complete statutory sentence${regulation.units.length === 1 ? "" : "s"}. No conflicts found.`;

  const blocksHtml = draft.units
    .map((u) => {
      const key = `${u.paragraph_id}:${u.sentence_id}`;
      const linked = (byDraftKey.get(key) || [])
        .slice()
        .sort((a, b) => (STATUS_ORDER[a.match_status] ?? 9) - (STATUS_ORDER[b.match_status] ?? 9));
      if (isHeadingLine(u.text) && !linked.length) {
        return `<h4 class="redline-heading">${escapeHtml(u.text)}</h4>`;
      }

      let topStatus = "MATCHED";
      if (linked.some((x) => x.match_status === "CONTRADICTION")) topStatus = "CONTRADICTION";
      else if (linked.some((x) => x.match_status === "REVIEW")) topStatus = "REVIEW";
      else if (linked.some((x) => x.match_status === "PARTIAL")) topStatus = "PARTIAL";
      else if (!linked.length) topStatus = "UNMAPPED";

      const primaryPillLabel = topStatus === "UNMAPPED"
        ? "No direct rule matched"
        : (STATUS_LABELS[topStatus] || "Review");
      const badgeClass = topStatus === "UNMAPPED" ? "REVIEW" : safeStatus(topStatus);
      const countNote = linked.length > 1 ? `<span class="issue-count">${linked.length} findings</span>` : "";
      const inferredPill = u.punctuation_inferred
        ? `<span class="meta-pill pill-svo">Punctuation-inferred</span>`
        : (u.stem_expanded ? `<span class="meta-pill pill-svo">Stem-expanded (${escapeHtml(u.list_polarity || "AND")})</span>` : "");

      const textMarkup =
        topStatus === "CONTRADICTION"
          ? `<span class="redline-strike">${escapeHtml(u.text)}</span>`
          : escapeHtml(u.text);

      const primaryFindings = linked.slice(0, 3);
      const extraFindings = linked.slice(3);
      const notesHtml = linked.length
        ? primaryFindings.map(renderFindingBlock).join("") +
          (extraFindings.length
            ? `<details class="more-findings"><summary>Show ${extraFindings.length} additional related finding${extraFindings.length === 1 ? "" : "s"}</summary>${extraFindings.map(renderFindingBlock).join("")}</details>`
            : "")
        : `<p class="plain-quiet">No contradiction, self-consistency defect, or direct clause match was found for this sentence. If this addresses a regulated activity, double-check the missing obligations list below.</p>`;

      const cssClass = topStatus === "CONTRADICTION" ? "status-GAP" : (topStatus === "UNMAPPED" ? "status-REVIEW" : `status-${topStatus}`);

      return `
        <article class="redline-clause ${cssClass}">
          <div class="clause-top">
            <span class="clause-ref">Draft sentence ${u.paragraph_id}.${u.sentence_id}</span>
            <span class="badge badge-${badgeClass}">${escapeHtml(primaryPillLabel)}</span>
            ${inferredPill}
            ${countNote}
          </div>
          <div class="redline-text">${textMarkup}</div>
          <div class="clause-findings">${notesHtml}</div>
        </article>`;
    })
    .join("");

  const inRadiusGaps = results.filter((r) => r.match_status === "GAP" && r.in_radius !== false);
  const outRadiusGaps = results.filter((r) => r.match_status === "GAP" && r.in_radius === false);

  const GAP_DISPLAY_CAP = 25;
  const visibleGaps = inRadiusGaps.slice(0, GAP_DISPLAY_CAP);
  const extraGaps = inRadiusGaps.slice(GAP_DISPLAY_CAP);
  const renderGapItem = (g) => `
          <div class="gap-item">
            <blockquote class="quote-rule">“${escapeHtml(g.reg_sentence)}”</blockquote>
            <details class="tech-trail">
              <summary>Technical audit trail (${escapeHtml(g.rule_id)})</summary>
              <div class="tech-trail-body mono">
                <div>Statutory IR: ${escapeHtml(g.reg_atom)}</div>
                <div>Trace: ${escapeHtml(g.traceability)}</div>
              </div>
            </details>
          </div>`;

  const gapHtml = inRadiusGaps.length
    ? `
      <section class="loudfail-section" aria-label="Priority 1 Missing Obligations in Your Topic">
        <h3>Priority 1 — Missing Obligations Related to Your Draft (${inRadiusGaps.length})</h3>
        <p class="hint" style="margin-bottom:14px;">These binding mandatory/prohibited clauses from the governing text intersect your draft’s perimeter and were not addressed:</p>
        ${visibleGaps.map(renderGapItem).join("")}
        ${extraGaps.length
          ? `<details class="gap-more-drawer"><summary><strong>Show ${extraGaps.length} more missing obligation${extraGaps.length === 1 ? "" : "s"}</strong></summary><div style="margin-top:10px;">${extraGaps.map(renderGapItem).join("")}</div></details>`
          : ""}
      </section>`
    : `<div class="redline-clause status-MATCHED"><strong>No missing obligations were flagged within this draft’s topic radius.</strong></div>`;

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
      <strong>Coverage (Fail-Closed v${escapeHtml(audit.version || "7.0.0")}):</strong>
      Parsed <strong>${cov.parsed_count} / ${cov.total_reg_sentences}</strong> complete statutory sentences;
      <strong>${cov.unparsed_review_count}</strong> unparsed substantive rule${cov.unparsed_review_count === 1 ? "" : "s"} routed to Manual Review;
      <strong>${cov.pdf_cleaning_count ?? cleaningLog.length}</strong> PDF fragments isolated in Cleaning Log.
      ${cov.stem_expanded_count ? ` <strong>${cov.stem_expanded_count}</strong> bullet sentences stem-expanded.` : ""}
      ${cov.punctuation_inferred_count ? ` <strong>${cov.punctuation_inferred_count}</strong> punctuation-blind clauses recovered.` : ""}
      <div class="hint" style="margin-top:4px;font-size:0.78rem;">Constraints checked: ${escapeHtml(cov.constraints_checked)}.</div>
    </div>`;

  const unparsedRows = results.filter((r) => String(r.rule_id || "").startsWith("UNPARSED_") || String(r.rule_id || "").startsWith("HOMOGLYPH_"));
  const unparsedSection = unparsedRows.length
    ? `<details class="card" style="margin-top:16px;" open>
         <summary><strong>Manual Review Queue (${unparsedRows.length})</strong> — unparsed substantive governing rules &amp; homoglyph warnings</summary>
         <div style="margin-top:10px;">${unparsedRows.map(renderFindingBlock).join("")}</div>
       </details>`
    : "";

  container.innerHTML = `
    <div class="redline-doc">
      <div class="redline-header">
        <h3 style="margin:0 0 6px;">Priority 1 — Deterministic Draft Redline</h3>
        <p class="audit-overview">${escapeHtml(overviewLine)}</p>
        ${coverageBannerHtml}
      </div>
      ${blocksHtml || '<p class="hint">No complete sentences were found in your draft.</p>'}
      ${unparsedSection}
      ${gapHtml}
      ${outRadiusDrawer}
      ${filteredDrawer}
    </div>`;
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
