/**
 * =========================================================
 * DETERMINISTIC REDLINER & SCHEMA VIEW RENDERER
 * =========================================================
 * Renders Binary Samkhya verdicts onto the user's draft text
 * like an XBRL XML schema validation pass — highlighting
 * exact matches, modality/prerequisite failures, unaddressed
 * regulatory gaps (LoudFail), and fail-closed review flags.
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
  const { draft, results } = audit;

  // Map draft paragraph:sentence_id -> matching MappingResults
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

  const draftUnits = draft.units;
  const blocksHtml = draftUnits
    .map((u) => {
      if (isHeadingLine(u.text)) {
        return `<h4 style="margin:18px 0 8px;color:var(--accent);font-family:var(--sans);">${escapeHtml(u.text)}</h4>`;
      }
      const key = `${u.paragraph_id}:${u.sentence_id}`;
      const linked = byDraftKey.get(key) || [];
      let topStatus = "MATCHED";
      if (linked.some((x) => x.match_status === "REVIEW")) topStatus = "REVIEW";
      else if (linked.some((x) => x.match_status === "PARTIAL")) topStatus = "PARTIAL";
      else if (!linked.length) topStatus = "UNMAPPED";

      const badge =
        topStatus === "UNMAPPED"
          ? `<span class="badge badge-REVIEW">DRAFT ONLY (NO REG TARGET)</span>`
          : linked
              .map((x) => `<span class="badge badge-${x.match_status}">${x.rule_id}: ${x.match_status}</span>`)
              .join(" ");

      const textMarkup =
        topStatus === "PARTIAL" || topStatus === "REVIEW"
          ? `<span class="redline-strike">${escapeHtml(u.text)}</span>`
          : escapeHtml(u.text);

      const notesHtml = linked.length
        ? linked
            .map(
              (x) => `
            <div class="redline-note">
              <strong>${escapeHtml(x.rule_id)}</strong> &mdash; ${escapeHtml(x.match_explanation)}<br>
              <span>Expected Reg Atom: <code>${escapeHtml(x.reg_atom)}</code></span>
              ${x.policy_atom ? `<br><span>Compiled Draft Atom: <code>${escapeHtml(x.policy_atom)}</code></span>` : ""}
              <br><span>Traceability: <code>${escapeHtml(x.traceability)}</code></span>
            </div>`
            )
            .join("")
        : `<div class="redline-note">No regulatory obligation mapped directly to this draft sentence.</div>`;

      return `
        <article class="redline-clause status-${topStatus === "UNMAPPED" ? "REVIEW" : topStatus}">
          <div><span class="mono">${escapeHtml(u.section_ref)} (P${u.paragraph_id}.S${u.sentence_id})</span> ${badge}</div>
          <div class="redline-text">${textMarkup}</div>
          ${notesHtml}
        </article>`;
    })
    .join("");

  const gaps = results.filter((r) => r.match_status === "GAP");
  const gapHtml = gaps.length
    ? `
      <section class="loudfail-section" aria-label="Unaddressed Regulatory Gaps">
        <h3>LOUDFAIL ALERTS — Unaddressed Regulatory Obligations (${gaps.length})</h3>
        <p class="hint">These statutory requirements compiled from the regulation have NO matching provision in your draft:</p>
        ${gaps
          .map(
            (g) => `
          <div class="redline-clause status-GAP">
            <div><span class="badge badge-GAP">${escapeHtml(g.rule_id)}: GAP (MISSING)</span> <span class="mono">${escapeHtml(g.traceability)}</span></div>
            <div class="redline-text"><strong>Required by Statute:</strong> ${escapeHtml(g.reg_sentence)}</div>
            <div class="redline-note">
              Missing IR Atom: <code>${escapeHtml(g.reg_atom)}</code><br>
              Action: ${escapeHtml(g.match_explanation)}
            </div>
          </div>`
          )
          .join("")}
      </section>`
    : `<div class="redline-clause status-MATCHED"><strong>Zero unmapped regulatory GAPs detected.</strong></div>`;

  const chainBreaks = [...draft.chains, ...audit.regulation.chains].flatMap((c) => c.breaks);
  const breakHtml = chainBreaks.length
    ? `<section class="loudfail-section"><h3>Paragraph Chain Diagnostics (${chainBreaks.length})</h3>${chainBreaks
        .map((b) => `<div class="mono">${escapeHtml(b)}</div>`)
        .join("")}</section>`
    : "";

  container.innerHTML = `
    <div class="redline-doc">
      <h3 style="margin-top:0;">Redlined Draft: ${escapeHtml(draft.ck.source_name)}</h3>
      ${blocksHtml || '<p class="hint">No sentence units extracted from draft.</p>'}
      ${gapHtml}
      ${breakHtml}
    </div>`;
}

export function renderMatrixTable(container, results, filterStatus = "ALL") {
  const filtered = filterStatus === "ALL" ? results : results.filter((r) => r.match_status === filterStatus);
  const rowsHtml = filtered
    .map(
      (r) => `
    <tr>
      <td class="mono"><strong>${escapeHtml(r.rule_id)}</strong></td>
      <td><span class="badge badge-${r.match_status}">${escapeHtml(r.match_status)}</span></td>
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
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>RULE_ID</th>
            <th>MATCH_STATUS</th>
            <th>REG_LOC</th>
            <th>REG_SENTENCE</th>
            <th>REG_ATOM</th>
            <th>POLICY_SENTENCE</th>
            <th>POLICY_ATOM</th>
            <th>MATCH_EXPLANATION</th>
            <th>TRACEABILITY</th>
            <th>REVIEW_REQUIRED</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml || '<tr><td colspan="10">No rows match the selected filter.</td></tr>'}
        </tbody>
      </table>
    </div>`;
}

export function renderIrInspector(container, audit) {
  const { regulation, draft } = audit;
  container.innerHTML = `
    <div class="card">
      <h3 style="margin-top:0;">Regulation Compiled IR (<code>${escapeHtml(regulation.ck.source_name)}</code>)</h3>
      <p class="hint">SHA-256: <span class="mono">${escapeHtml(regulation.ck.source_sha256)}</span> | Atoms: ${regulation.atoms.length} | Packets: ${regulation.packets.length}</p>
      <pre class="code-block">${escapeHtml(regulation.ck.dsl_preview || "(No atoms compiled)")}</pre>
      <details>
        <summary>Inspect Full Regulation <code>.ck</code> JSON</summary>
        <pre class="code-block">${escapeHtml(JSON.stringify(regulation.ck, null, 2))}</pre>
      </details>
    </div>
    <div class="card">
      <h3 style="margin-top:0;">Draft Compiled IR (<code>${escapeHtml(draft.ck.source_name)}</code>)</h3>
      <p class="hint">SHA-256: <span class="mono">${escapeHtml(draft.ck.source_sha256)}</span> | Atoms: ${draft.atoms.length} | Packets: ${draft.packets.length}</p>
      <pre class="code-block">${escapeHtml(draft.ck.dsl_preview || "(No atoms compiled)")}</pre>
      <details>
        <summary>Inspect Full Draft <code>.ck</code> JSON</summary>
        <pre class="code-block">${escapeHtml(JSON.stringify(draft.ck, null, 2))}</pre>
      </details>
    </div>`;
}

export function renderLedgerView(container, ledger, verified) {
  const rows = ledger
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
      <p><strong>Audit Ledger Integrity Check:</strong> <span class="badge ${verified ? "badge-MATCHED" : "badge-GAP"}">${verified ? "SHA-256 CHAIN VERIFIED" : "TAMPER DETECTED"}</span></p>
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>#</th><th>RULE_ID</th><th>STATUS</th><th>PREV_HASH</th><th>ENTRY_HASH</th><th>TIMESTAMP</th></tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    </div>`;
}
