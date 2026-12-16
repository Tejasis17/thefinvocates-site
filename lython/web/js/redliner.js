/**
 * =========================================================
 * DETERMINISTIC REDLINER & CONTEXTUAL RADIUS RENDERER v0.2
 * =========================================================
 */

import { isHeadingLine } from "./lython_core.js";

export function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function renderRedlineView(container, audit) {
  const { draft, regulation, results, summary } = audit;

  const byDraftKey = new Map();
  for (const r of results) {
    if (!r.policy_sentence_id || r.policy_reference === "NONE") continue;
    const pMatch = r.policy_reference.match(/:P(\d+)/);
    if (!pMatch) continue;
    const pId = Number(pMatch[1]);
    for (const sIdRaw of String(r.policy_sentence_id).split(",")) {
      const key = `${pId}:${sIdRaw.trim()}`;
      if (!byDraftKey.has(key)) byDraftKey.set(key, []);
      byDraftKey.get(key).push(r);
    }
  }

  const blocksHtml = draft.units
    .map((u) => {
      if (isHeadingLine(u.text)) {
        return `<h4 style="margin:18px 0 8px;color:var(--ink);font-family:var(--sans);">${escapeHtml(u.text)}</h4>`;
      }
      const key = `${u.paragraph_id}:${u.sentence_id}`;
      const linked = byDraftKey.get(key) || [];
      let topStatus = "MATCHED";
      if (linked.some((x) => x.match_status === "CONTRADICTION")) topStatus = "CONTRADICTION";
      else if (linked.some((x) => x.match_status === "REVIEW")) topStatus = "REVIEW";
      else if (linked.some((x) => x.match_status === "PARTIAL")) topStatus = "PARTIAL";
      else if (!linked.length) topStatus = "UNMAPPED";

      const badge =
        topStatus === "UNMAPPED"
          ? `<span class="badge badge-REVIEW">OUTSIDE STATUTORY CLAIMS</span>`
          : linked
              .map((x) => `<span class="badge badge-${x.match_status}">${escapeHtml(x.rule_id)}: ${escapeHtml(x.match_status)}</span>`)
              .join(" ");

      const textMarkup =
        topStatus === "CONTRADICTION" || topStatus === "PARTIAL" || topStatus === "REVIEW"
          ? `<span class="redline-strike">${escapeHtml(u.text)}</span>`
          : escapeHtml(u.text);

      const notesHtml = linked.length
        ? linked
            .map(
              (x) => `
            <div class="redline-note">
              <strong>${escapeHtml(x.rule_id)}</strong> &mdash; ${escapeHtml(x.match_explanation)}<br>
              <span>Statutory Rule: <code>${escapeHtml(x.reg_atom)}</code></span>
              ${x.reg_sentence ? `<br><span>Source Text: <em>"${escapeHtml(x.reg_sentence)}"</em></span>` : ""}
              ${x.policy_atom ? `<br><span>Compiled Draft Claim: <code>${escapeHtml(x.policy_atom)}</code></span>` : ""}
              <br><span>Traceability: <code>${escapeHtml(x.traceability)}</code></span>
            </div>`
            )
            .join("")
        : `<div class="redline-note">No statutory contradiction or direct clause match detected for this sentence.</div>`;

      const cssClass = topStatus === "CONTRADICTION" ? "status-GAP" : (topStatus === "UNMAPPED" ? "status-REVIEW" : `status-${topStatus}`);

      return `
        <article class="redline-clause ${cssClass}">
          <div><span class="mono">${escapeHtml(u.section_ref)} (P${u.paragraph_id}.S${u.sentence_id})</span> ${badge}</div>
          <div class="redline-text">${textMarkup}</div>
          ${notesHtml}
        </article>`;
    })
    .join("");

  const inRadiusGaps = results.filter((r) => r.match_status === "GAP" && r.in_radius !== false);
  const outRadiusGaps = results.filter((r) => r.match_status === "GAP" && r.in_radius === false);

  const gapHtml = inRadiusGaps.length
    ? `
      <section class="loudfail-section" aria-label="In-Radius Unaddressed Regulatory Gaps">
        <h3>LOUDFAIL ALERTS &mdash; Unaddressed Obligations in Your Topic Radius (${inRadiusGaps.length})</h3>
        <p class="hint">Because your draft addresses these regulatory topics, Lython flags these mandatory co-obligations you omitted:</p>
        ${inRadiusGaps
          .slice(0, 40)
          .map(
            (g) => `
          <div class="redline-clause status-GAP">
            <div><span class="badge badge-GAP">${escapeHtml(g.rule_id)}: GAP (IN-RADIUS)</span> <span class="mono">${escapeHtml(g.traceability)}</span></div>
            <div class="redline-text"><strong>Required by Statute:</strong> ${escapeHtml(g.reg_sentence)}</div>
            <div class="redline-note">
              Missing IR Atom: <code>${escapeHtml(g.reg_atom)}</code><br>
              Action: ${escapeHtml(g.match_explanation)}
            </div>
          </div>`
          )
          .join("")}
        ${inRadiusGaps.length > 40 ? `<p class="hint">Showing top 40 in-radius GAP alerts (${inRadiusGaps.length} total; download CSV or inspect Matrix for all).</p>` : ""}
      </section>`
    : `<div class="redline-clause status-MATCHED"><strong>Zero unmapped in-radius regulatory GAPs detected.</strong></div>`;

  const outRadiusDrawer = outRadiusGaps.length
    ? `<details class="card" style="margin-top:16px;"><summary><strong>Other Statutory Obligations Outside Draft Topic Radius (${outRadiusGaps.length})</strong> &mdash; available in Matrix &amp; CSV</summary><p class="hint" style="margin-top:8px;">These ${outRadiusGaps.length} clauses belong to chapters/entities not addressed by your draft input.</p></details>`
    : "";

  const regFiltered = regulation.filteredUnits || [];
  const filteredDrawer = regFiltered.length
    ? `<details class="card" style="margin-top:12px;"><summary><strong>Filtered Non-Sentences from Source (${regFiltered.length} TOC / Headers / Fragments skipped by Grammatical Gate)</strong></summary><div style="margin-top:10px;max-height:240px;overflow:auto;">${regFiltered
        .slice(0, 80)
        .map((f) => `<div class="mono" style="margin-bottom:4px;">[Page ${f.page_number} | ${escapeHtml(f.reason)}] ${escapeHtml(f.text)}</div>`)
        .join("")}</div></details>`
    : "";

  container.innerHTML = `
    <div class="redline-doc">
      <h3 style="margin-top:0;">Redlined Draft: ${escapeHtml(draft.ck.source_name)}</h3>
      ${blocksHtml || '<p class="hint">No grammatically complete sentences extracted from draft.</p>'}
      ${gapHtml}
      ${outRadiusDrawer}
      ${filteredDrawer}
    </div>`;
}

export function renderMatrixTable(container, results, filterStatus = "ALL") {
  let filtered;
  if (filterStatus === "ALL") filtered = results.filter((r) => r.in_radius !== false);
  else if (filterStatus === "FULL_STATUTE") filtered = results;
  else if (filterStatus === "GAP") filtered = results.filter((r) => r.match_status === "GAP" && r.in_radius !== false);
  else filtered = results.filter((r) => r.match_status === filterStatus);

  const displayRows = filtered.slice(0, 250);
  const rowsHtml = displayRows
    .map(
      (r) => `
    <tr>
      <td class="mono"><strong>${escapeHtml(r.rule_id)}</strong></td>
      <td><span class="badge badge-${escapeHtml(r.match_status)}">${escapeHtml(r.match_status)}</span>${r.in_radius === false ? ' <span class="mono">(OUT-OF-RADIUS)</span>' : ""}</td>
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
      <h3 style="margin-top:0;">Regulation Compiled IR (<code>${escapeHtml(regulation.ck.source_name)}</code>)</h3>
      <p class="hint">SHA-256: <span class="mono">${escapeHtml(regulation.ck.source_sha256)}</span> | Complete Sentences: ${regulation.units.length} | Filtered Non-Sentences: ${regulation.filteredUnits.length} | Definitions: ${regulation.definitions.length} | Atoms: ${regulation.atoms.length}</p>
      <pre class="code-block">${escapeHtml(regulation.ck.dsl_preview || "(No atoms compiled)")}</pre>
      <details>
        <summary>Inspect Extracted Document Ontology (${regulation.definitions.length} Definition / IS_A Edges)</summary>
        <pre class="code-block">${escapeHtml(JSON.stringify(regulation.definitions, null, 2))}</pre>
      </details>
    </div>
    <div class="card">
      <h3 style="margin-top:0;">Draft Compiled IR (<code>${escapeHtml(draft.ck.source_name)}</code>)</h3>
      <p class="hint">SHA-256: <span class="mono">${escapeHtml(draft.ck.source_sha256)}</span> | Complete Sentences: ${draft.units.length} | Claims: ${draft.claims.length} | Atoms: ${draft.atoms.length}</p>
      <pre class="code-block">${escapeHtml(draft.ck.dsl_preview || "(No SVO atoms; see Logical Claims below)")}</pre>
      <details>
        <summary>Inspect Draft Logical Claims (${draft.claims.length})</summary>
        <pre class="code-block">${escapeHtml(JSON.stringify(draft.claims, null, 2))}</pre>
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
      <td><span class="badge badge-${escapeHtml(e.match_status)}">${escapeHtml(e.match_status)}</span></td>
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
