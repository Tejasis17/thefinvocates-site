/**
 * =========================================================
 * LYTHON CORE ENGINE v0.2 (JavaScript ES Module)
 * =========================================================
 * Deterministic parity with the Python v0.2 compiler:
 * - Pass 0: Grammatical Completeness Gate & Stem Stitcher
 * - Pass 1: Document-Local Ontology / Definition Extractor
 * - Pass 2: SVO Atoms + 5 Universal Logical Frames
 * - Pass 3: Fixed-Point Logical Closure (IR_001 .. IR_011)
 * - Pass 4: Bidirectional Matching + Contextual Radius Scoping
 * - Pass 5: 16-Col RFC 4180 CSV + SHA-256 Audit Ledger
 */

export const COMPILER_VERSION = "lython-beta-0.2.0";
export const CK_SCHEMA_VERSION = "0.2";

export const CONNECTOR_WORDS = [
  "before", "after", "if", "unless", "when", "where", "until",
  "while", "during", "except", "provided", "subject", "notwithstanding", "without",
];

export const RULES = {
  IR_001: { id: "IR_001", version: "1.0", name: "Temporal Precedence", trigger: ["BEFORE"], output: "PRECEDES" },
  IR_002: { id: "IR_002", version: "1.0", name: "Sequential Follow-On", trigger: ["AFTER"], output: "FOLLOWS" },
  IR_003: { id: "IR_003", version: "1.0", name: "Conditional Trigger", trigger: ["IF", "WHEN", "WHERE", "PROVIDED"], output: "TRIGGERS" },
  IR_004: { id: "IR_004", version: "1.0", name: "Statutory Exception", trigger: ["UNLESS", "EXCEPT"], output: "EXEMPTS" },
  IR_005: { id: "IR_005", version: "1.0", name: "Statutory Prohibition", trigger: ["NEGATED_OBLIGATION"], output: "PROHIBITS" },
  IR_006: { id: "IR_006", version: "1.0", name: "Statutory Mandate", trigger: ["MANDATORY_OBLIGATION"], output: "OBLIGATES" },
  IR_007: { id: "IR_007", version: "1.0", name: "Taxonomy Universal Scope Inheritance", trigger: ["IS_A"], output: "FORBIDS_EXEMPTION" },
  IR_008: { id: "IR_008", version: "1.0", name: "Temporal Antisymmetry", trigger: ["PRECEDES"], output: "FORBIDS_AFTER" },
  IR_009: { id: "IR_009", version: "1.0", name: "Mandate vs. Negated Necessity", trigger: ["OBLIGATES"], output: "FORBIDS_NEGATED_NEED" },
  IR_010: { id: "IR_010", version: "1.0", name: "Non-Delegable Responsibility", trigger: ["RETAINS_LIABILITY"], output: "FORBIDS_ZERO_LIABILITY" },
  IR_011: { id: "IR_011", version: "1.0", name: "Normative Purpose Inversion", trigger: ["PREVENTS_HARM"], output: "FORBIDS_FACILITATION" },
};

export const CSV_COLUMNS = [
  "RULE_ID", "REG_SOURCE", "REG_PARAGRAPH", "REG_SENTENCE_ID", "REG_SENTENCE",
  "REG_ATOM_ID", "REG_ATOM", "POLICY_REFERENCE", "POLICY_SENTENCE_ID", "POLICY_SENTENCE",
  "POLICY_ATOM_ID", "POLICY_ATOM", "MATCH_STATUS", "MATCH_EXPLANATION",
  "TRACEABILITY", "REVIEW_REQUIRED",
];

const LEGAL_MULTIWORD_TERMS = [
  "enhanced due diligence", "customer due diligence", "simplified due diligence",
  "politically exposed person", "politically exposed persons",
  "suspicious transaction report", "suspicious transaction reports",
  "cash transaction report", "financial intelligence unit", "know your customer",
  "beneficial owner", "beneficial ownership", "senior management",
  "high risk customer", "high-risk customer", "reliable independent source documents",
  "independent source documents", "officially valid document", "officially valid documents",
  "regulated entity", "regulated entities", "commercial banks",
  "anonymous account", "fictitious name", "transaction records", "account opening",
  "basic application forms", "risk categorization", "anti money laundering",
  "anti-money laundering", "reserve bank of india", "master direction",
].sort((a, b) => b.length - a.length);

const VERB_LEMMAS = {
  opening: "OPEN", opens: "OPEN", opened: "OPEN",
  conducting: "CONDUCT", conducts: "CONDUCT", conducted: "CONDUCT",
  verifying: "VERIFY", verifies: "VERIFY", verified: "VERIFY",
  maintaining: "MAINTAIN", maintains: "MAINTAIN", maintained: "MAINTAIN",
  filing: "FILE", files: "FILE", filed: "FILE",
  collecting: "COLLECT", collects: "COLLECT", collected: "COLLECT",
  identifying: "IDENTIFY", identifies: "IDENTIFY", identified: "IDENTIFY",
  reporting: "REPORT", reports: "REPORT", reported: "REPORT",
  screening: "SCREEN", screens: "SCREEN", screened: "SCREEN",
  retaining: "RETAIN", retains: "RETAIN", retained: "RETAIN",
  preserving: "PRESERVE", preserves: "PRESERVE", preserved: "PRESERVE",
  establishing: "ESTABLISH", establishes: "ESTABLISH", established: "ESTABLISH",
  updating: "UPDATE", updates: "UPDATE", updated: "UPDATE",
  monitoring: "MONITOR", monitors: "MONITOR", monitored: "MONITOR",
  appears: "APPEAR", appeared: "APPEAR", appearing: "APPEAR",
  requires: "REQUIRE", required: "REQUIRE", requiring: "REQUIRE",
  prohibits: "PROHIBIT", prohibited: "PROHIBIT",
  permits: "PERMIT", permitted: "PERMIT",
  obtaining: "OBTAIN", obtains: "OBTAIN", obtained: "OBTAIN",
  needs: "NEED", needed: "NEED", skips: "SKIP", skipped: "SKIP",
  helps: "HELP", helped: "HELP", onboarded: "ONBOARD",
};

const KNOWN_VERBS = [
  "conduct", "open", "verify", "maintain", "file", "collect", "identify",
  "report", "screen", "retain", "preserve", "establish", "update", "monitor",
  "appear", "appears", "require", "requires", "prohibit", "permit", "assess",
  "submit", "obtain", "record", "disclose", "notify", "ensure", "review",
  "approve", "reject", "terminate", "close", "need", "skip", "outsource",
  "undertake", "complete", "help", "onboard",
];

const ABBREVIATIONS = [
  "Reg.", "Sec.", "Para.", "No.", "Nos.", "Art.", "Cl.", "e.g.", "i.e.",
  "v.", "vs.", "Rs.", "Sr.", "Dr.", "Mr.", "Ms.", "Ltd.", "Pvt.", "Inc.",
  "etc.", "u/s", "w.e.f.",
];

const STOP_PREFIXES = ["the ", "a ", "an ", "any ", "such ", "each ", "every "];
const TAIL_PREPOSITIONS = [" for ", " using ", " with ", " from ", " in ", " on ", " at ", " to ", " by "];

const FINITE_OR_MODAL_RE = /\b(shall|must|may|should|can|cannot|could|would|will|is|are|was|were|be|been|being|has|have|had|do|does|did|means|mean|includes|include|applies|apply|requires|require|prohibits|prohibit|permits|permit|needs|need|skips|skip|helps|help|enables|enable|facilitates|facilitate|prevents|prevent|combats|combat|detects|detect|deters|deter|forbids|forbid|conducts|conduct|opens|open|verifies|verify|maintains|maintain|files|file|collects|collect|identifies|identify|reports|report|retains|retain|preserves|preserve|establishes|establish|updates|update|monitors|monitor|obtains|obtain|ensures|ensure|remains|remain|outsources|outsource|outsourced|undertakes|undertake|carries|carry|records|record|assesses|assess|determines|determine|adheres|adhere|complies|comply|completes|complete|reviews|review|approves|approve|onboards|onboard)\b/i;

const MODALITY_PATTERNS = [
  { re: /\bshall\s+not\b/i, modality: "PROHIBITED", negated: true },
  { re: /\bmust\s+not\b/i, modality: "PROHIBITED", negated: true },
  { re: /\bmay\s+not\b/i, modality: "PROHIBITED", negated: true },
  { re: /\bis\s+prohibited\s+from\b/i, modality: "PROHIBITED", negated: true },
  { re: /\bare\s+prohibited\s+from\b/i, modality: "PROHIBITED", negated: true },
  { re: /\bshall\b/i, modality: "MANDATORY", negated: false },
  { re: /\bmust\b/i, modality: "MANDATORY", negated: false },
  { re: /\bis\s+required\s+to\b/i, modality: "MANDATORY", negated: false },
  { re: /\bare\s+required\s+to\b/i, modality: "MANDATORY", negated: false },
  { re: /\bshould\s+not\b/i, modality: "PROHIBITED", negated: true },
  { re: /\bshould\b/i, modality: "RECOMMENDED", negated: false },
  { re: /\bmay\b/i, modality: "PERMITTED", negated: false },
  { re: /\bdo\s+not\b|\bdoes\s+not\b|\bcannot\b|\bnot\b/i, modality: "DECLARATIVE", negated: true },
];

const MODALITY_RANK = { PROHIBITED: 4, MANDATORY: 3, RECOMMENDED: 2, PERMITTED: 1, DECLARATIVE: 1 };

export function sha256Hex(input) {
  const bytes = new TextEncoder().encode(input);
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);
  const H = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);
  const bitLen = bytes.length * 8;
  const padLen = ((bytes.length + 8) >> 6) * 64 + 64;
  const padded = new Uint8Array(padLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const dv = new DataView(padded.buffer);
  dv.setUint32(padLen - 8, Math.floor(bitLen / 0x100000000), false);
  dv.setUint32(padLen - 4, bitLen >>> 0, false);

  const w = new Uint32Array(64);
  const rotr = (x, n) => (x >>> n) | (x << (32 - n));

  for (let offset = 0; offset < padLen; offset += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(offset + i * 4, false);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + temp1) >>> 0;
      d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
    }
    H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
  }
  return Array.from(H).map((x) => x.toString(16).padStart(8, "0")).join("");
}

export function sha256Short(text) {
  return sha256Hex(text).slice(0, 16);
}

export function normalizePhrase(phrase) {
  let cleaned = phrase.replace(/^[\s,.;:()\[\]{}"']+|[\s,.;:()\[\]{}"']+$/g, "").replace(/\s+/g, " ");
  let lowered = cleaned.toLowerCase();
  let changed = true;
  while (changed) {
    changed = false;
    for (const prefix of STOP_PREFIXES) {
      if (lowered.startsWith(prefix)) {
        cleaned = cleaned.slice(prefix.length).trim();
        lowered = cleaned.toLowerCase();
        changed = true;
        break;
      }
    }
  }
  return cleaned.toUpperCase();
}

export function normalizeVerb(verb) {
  const token = verb.replace(/[^a-zA-Z_-]/g, "").toLowerCase();
  if (VERB_LEMMAS[token]) return VERB_LEMMAS[token];
  if (token.endsWith("ies") && token.length > 4) return (token.slice(0, -3) + "y").toUpperCase();
  if (token.endsWith("ing") && token.length > 5) {
    const stem = token.slice(0, -3);
    if (["conduct", "open", "maintain", "collect", "verify", "report", "obtain"].some((s) => stem.endsWith(s))) {
      return stem.toUpperCase();
    }
  }
  if (token.endsWith("s") && !token.endsWith("ss") && lenCheck(token)) return token.slice(0, -1).toUpperCase();
  return token.toUpperCase();
}

function lenCheck(t) {
  return t.length > 3;
}

export function actionNounToken(verb, obj) {
  const normObj = normalizePhrase(obj).replace(/\s+/g, "_");
  const v = normalizeVerb(verb);
  if (v === "OPEN") return `${normObj}_OPENING`;
  const gerund = v.endsWith("E") && v.length > 3 ? `${v.slice(0, -1)}ING` : `${v}ING`;
  return `${normObj}_${gerund}`;
}

export function splitParagraphs(text) {
  const normalized = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const rawBlocks = normalized.split(/\n\s*\n+/);
  const paragraphs = [];
  for (const block of rawBlocks) {
    const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
    if (!lines.length) continue;
    let current = [];
    for (const ln of lines) {
      const startsNew = /^(?:\d+(?:\.\d+)*\.?|\([a-zA-Z0-9]+\)|[•\-*])\s+/.test(ln);
      const prevIsHeaderOrComplete = current.length > 0 && !/[,;:]$/.test(current[current.length - 1]) && (current[current.length - 1].split(/\s+/).length <= 12 || /[.!?]$/.test(current[current.length - 1]));
      if (current.length && (startsNew || prevIsHeaderOrComplete)) {
        paragraphs.push(current.join(" "));
        current = [ln];
      } else {
        current.push(ln);
      }
    }
    if (current.length) paragraphs.push(current.join(" "));
  }
  return paragraphs;
}

export function splitSentences(paragraph) {
  let protectedText = paragraph.replace(
    /^\s*(?:\d+(?:\.\d+)*\.?|\([a-zA-Z0-9]+\))(?=\s+)/,
    (m) => m.replace(/\./g, "__DOT__")
  );
  for (const abbr of ABBREVIATIONS) {
    if (protectedText.includes(abbr)) {
      protectedText = protectedText.split(abbr).join(abbr.replace(/\./g, "__DOT__"));
    }
  }
  protectedText = protectedText.replace(/(\d)\.(\d)/g, "$1__DOT__$2");
  const parts = protectedText.split(/(?<=[.!?])\s+(?=[A-Z0-9("])/);
  return parts.map((p) => p.replace(/__DOT__/g, ".").trim()).filter(Boolean);
}

/**
 * Pass 0: Grammatical Completeness Gate
 * Filters non-sentences (TOC dot leaders, circular headers, garbled Devanagari/PDF glyphs,
 * verb-less headings) while keeping every rejected line logged for provenance.
 */
export function checkSentenceCompleteness(text) {
  const s = String(text || "").trim();
  if (!s) return { ok: false, reason: "EMPTY" };

  const asciiLetters = (s.match(/[A-Za-z]/g) || []).length;
  const nonAscii = (s.match(/[^\x00-\x7F]/g) || []).length;
  if (s.includes("\uFFFD") || (nonAscii > 3 && asciiLetters < nonAscii * 2)) {
    return { ok: false, reason: "ENCODING_NOISE" };
  }
  if (/\.{4,}\s*\d*\s*$/.test(s)) {
    return { ok: false, reason: "TOC_LINE" };
  }
  if (/^(?:Table of Contents|Chapter\s+[IVXLC0-9]+|Section\s+\d+|Part\s+[IVXLC0-9]+|Annexure|Schedule|Appendix)\b/i.test(s) && !/[.;]$/.test(s)) {
    return { ok: false, reason: "HEADING_OR_TOC" };
  }
  if (/^(?:RBI\/[A-Z0-9/.-]+|DOR\.[A-Z0-9.]+|Page\s+\d+(?:\s+of\s+\d+)?)\b/i.test(s) && asciiLetters < 35) {
    return { ok: false, reason: "CIRCULAR_HEADER" };
  }
  if (/^(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},\s+\d{4}\.?$/i.test(s)) {
    return { ok: false, reason: "DATE_HEADER" };
  }

  const words = s.match(/[A-Za-z]+/g) || [];
  if (words.length < 4) return { ok: false, reason: "TOO_SHORT_FRAGMENT" };
  if (!FINITE_OR_MODAL_RE.test(s)) return { ok: false, reason: "NO_FINITE_VERB" };
  if (!/[.;!?]$/.test(s) && words.length <= 12 && !/\b(shall|must|may|should|is|are|does|do|can|has|have)\b/i.test(s)) {
    return { ok: false, reason: "HEADING_FRAGMENT" };
  }

  return { ok: true, reason: "COMPLETE" };
}

export function segmentDocumentWithGate(text, pageNumber = 1) {
  const units = [];
  const filteredUnits = [];
  let offset = 0;
  const paragraphs = splitParagraphs(text);
  let pendingStem = "";

  paragraphs.forEach((para, idx) => {
    const pId = idx + 1;
    const secMatch = para.match(/^\s*((?:\d+(?:\.\d+)*\.?|\([a-zA-Z0-9]+\)))\s+(.*)$/);
    const sectionRef = secMatch ? secMatch[1].replace(/\.$/, "") : `P${pId}`;
    const body = secMatch ? secMatch[2] : para;

    if (body.trimEnd().endsWith(":") && body.split(/\s+/).length >= 3) {
      pendingStem = body.trimEnd().replace(/:$/, "").trim();
      filteredUnits.push({ paragraph_id: pId, page_number: pageNumber, reason: "PARENT_STEM_STITCHED", text: para });
      return;
    }

    const isSubclause = /^\([a-zA-Z0-9]+\)/.test(para.trim());
    let candidatePara = body;
    if (pendingStem && isSubclause) {
      const cleanSub = body.trim().replace(/^(?:and|or)\s+/i, "").replace(/;$/, "");
      candidatePara = `${pendingStem} ${cleanSub}.`;
      if (body.trimEnd().endsWith(".")) pendingStem = "";
    } else if (!isSubclause) {
      pendingStem = "";
    }

    const sents = splitSentences(candidatePara);
    sents.forEach((sent, sIdx) => {
      const gate = checkSentenceCompleteness(sent);
      if (!gate.ok) {
        filteredUnits.push({ paragraph_id: pId, page_number: pageNumber, reason: gate.reason, text: sent });
        return;
      }
      const found = text.indexOf(sent, offset);
      const charStart = found === -1 ? offset : found;
      const charEnd = charStart + sent.length;
      offset = charEnd;
      units.push({
        paragraph_id: pId,
        sentence_id: sIdx + 1,
        text: sent,
        page_number: pageNumber,
        section_ref: sectionRef,
        char_start: charStart,
        char_end: charEnd,
        source_hash: sha256Short(sent),
      });
    });
  });

  return { units, filteredUnits };
}

export function segmentDocument(text, pageNumber = 1) {
  return segmentDocumentWithGate(text, pageNumber).units;
}

export function isHeadingLine(text) {
  const stripped = String(text || "").trim();
  if (!stripped || /[.!?]$/.test(stripped)) return false;
  if (stripped.split(/\s+/).length > 14) return false;
  if (/\b(shall|must|may|should|is\s+prohibited\s+from|are\s+prohibited\s+from|is\s+required\s+to|are\s+required\s+to)\b/i.test(stripped)) return false;
  return true;
}

export function detectModalityAndPolarity(clause) {
  for (const pat of MODALITY_PATTERNS) {
    if (pat.re.test(clause)) return { modality: pat.modality, negated: pat.negated };
  }
  return { modality: "DECLARATIVE", negated: false };
}

function stripModalityWords(text) {
  return text
    .replace(/\b(shall\s+not|must\s+not|may\s+not|should\s+not|shall|must|may|should|is\s+required\s+to|are\s+required\s+to|do\s+not|does\s+not)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function trimObjectModifiers(objText) {
  const text = objText.replace(/^[\s,.;:]+|[\s,.;:]+$/g, "");
  const lower = text.toLowerCase();
  for (const term of LEGAL_MULTIWORD_TERMS) {
    if (lower.startsWith(term)) return term;
  }
  for (const prep of TAIL_PREPOSITIONS) {
    const idx = lower.indexOf(prep);
    if (idx > 0) {
      const candidate = text.slice(0, idx).replace(/^[\s,.;:]+|[\s,.;:]+$/g, "");
      if (candidate) return candidate;
    }
  }
  const orSplit = text.split(/\s+\bor\b\s+/i);
  if (orSplit.length > 1 && orSplit[0].trim().split(/\s+/).length <= 4) {
    return orSplit[0].trim();
  }
  return text;
}

function splitClausesWithConnectors(sentence) {
  const re = new RegExp(`\\b(${CONNECTOR_WORDS.join("|")})\\b(?:\\s+that|\\s+to)?`, "gi");
  const clauses = [];
  let lastIndex = 0;
  let pendingConn = null;
  let match;
  while ((match = re.exec(sentence)) !== null) {
    const chunk = sentence.slice(lastIndex, match.index).replace(/^[\s,.;:]+|[\s,.;:]+$/g, "");
    if (chunk) clauses.push({ connector: pendingConn, text: chunk });
    pendingConn = match[1].toUpperCase();
    lastIndex = match.index + match[0].length;
  }
  const tail = sentence.slice(lastIndex).replace(/^[\s,.;:]+|[\s,.;:]+$/g, "");
  if (tail) clauses.push({ connector: pendingConn, text: tail });
  return clauses;
}

function extractClauseSVO(clause, inheritedSubject) {
  const stripped = stripModalityWords(clause);
  if (!stripped) return null;
  const verbRe = new RegExp(`\\b(${KNOWN_VERBS.join("|")})(?:s|ed|ing)?\\b`, "i");
  const match = stripped.match(verbRe);
  if (!match) {
    const generic = stripped.match(
      /^(?:the\s+|a\s+|an\s+)?([A-Za-z][A-Za-z\s-]{1,40}?)\s+([a-z]+(?:ing|s|ed)?)\s+(?:the\s+|a\s+|an\s+)?([A-Za-z][A-Za-z\s-]{1,60})$/i
    );
    if (!generic) return null;
    const subj = normalizePhrase(generic[1]) || inheritedSubject || "";
    const verb = normalizeVerb(generic[2]);
    const obj = normalizePhrase(trimObjectModifiers(generic[3]));
    return subj && verb && obj ? { subject: subj, verb, object: obj } : null;
  }
  const before = stripped.slice(0, match.index).replace(/^[\s,.;:]+|[\s,.;:]+$/g, "");
  const after = stripped.slice(match.index + match[0].length).replace(/^[\s,.;:]+|[\s,.;:]+$/g, "");
  if (!after) return null;
  const subject = before ? normalizePhrase(before) : inheritedSubject || "";
  if (!subject) return null;
  const verb = normalizeVerb(match[0]);
  const object = normalizePhrase(trimObjectModifiers(after));
  if (!object) return null;
  return { subject, verb, object };
}

export function extractDefinitions(units) {
  const edges = [];
  const seen = new Set();
  const add = (child, relation, parent, u) => {
    const c = normalizePhrase(child);
    const p = normalizePhrase(parent);
    if (!c || !p || c === p) return;
    const key = `${c}|${relation}|${p}`;
    if (!seen.has(key)) {
      seen.add(key);
      edges.push({ child: c, relation, parent: p, source_text: u.text, paragraph_id: u.paragraph_id });
    }
  };

  for (const u of units) {
    for (const m of u.text.matchAll(/([A-Z][A-Za-z\s-]{3,50}?)\s*\(([A-Z][A-Z0-9-]{1,10})s?\)/g)) {
      add(m[2], "ALIAS_OF", m[1], u);
    }
    const mDef = u.text.match(/^["\u201c]?([A-Za-z][A-Za-z\s()-]{2,45}?)["\u201d]?\s+(?:means|includes|shall\s+mean)\s+(.+)$/i);
    if (mDef) {
      for (const item of mDef[2].split(/;|\band\b|\bor\b|\([a-z0-9]+\)/i)) {
        const clean = item.replace(/^[\s,.;:"']+|[\s,.;:"']+$/g, "");
        const wc = clean.split(/\s+/).filter(Boolean).length;
        if (wc >= 2 && wc <= 6) add(clean, "IS_A", mDef[1], u);
      }
    }
    if (/\bapply\s+to\b/i.test(u.text) && /\bRegulated\s+Entit/i.test(u.text)) {
      for (const m of u.text.matchAll(/\b(Commercial\s+Banks?|Banks?|NBFCs?|Non-Banking\s+Financial\s+Companies?)\b/gi)) {
        add(m[1].replace(/s$/i, ""), "IS_A", "REGULATED ENTITY", u);
      }
    }
  }
  return edges;
}

export function extractLogicalClaims(units) {
  const claims = [];
  let cid = 1;

  for (const u of units) {
    if (isHeadingLine(u.text)) continue;
    const t = u.text;
    const tl = t.toLowerCase();
    const { modality } = detectModalityAndPolarity(t);

    let mTemp = tl.match(
      /^(.*?)\b(?:is\s+a\s+process\s+to\s+be\s+done|must\s+be\s+(?:done|completed|carried\s+out)|shall\s+be\s+(?:done|completed|conducted)|shall\s+conduct.*?|shall\s+carry\s+out.*?)\s*\b(before|prior\s+to|preceding|after|subsequent\s+to|following|once)\b\s+(.*)$/
    );
    if (!mTemp && /\b(before|prior\s+to)\b.*\b(open|opening|establish|establishing|commenc)/.test(tl)) {
      mTemp = tl.match(/^(.*?)\b(before|prior\s+to)\b\s+(.*)$/);
    }
    if (mTemp) {
      const [, leftTxt, connTxt, rightTxt] = mTemp;
      const polarity = ["before", "prior to", "preceding"].includes(connTxt) ? "BEFORE" : "AFTER";
      const subjMatch = leftTxt.match(/^\s*(?:the\s+)?([A-Za-z][A-Za-z\s-]{1,40})/);
      const actor = subjMatch ? normalizePhrase(subjMatch[1]) : "PROCESS";
      const targetEvent = /\baccount\b|\bopen(?:ing)?\b|\bcommenc|\bestablish/.test(rightTxt)
        ? "ACCOUNT_OPENING"
        : normalizePhrase(rightTxt);
      claims.push({
        claim_id: cid++,
        frame_type: "TEMPORAL",
        actor,
        predicate: "TEMPORAL_ORDER",
        target: targetEvent,
        modality,
        polarity,
        condition: "",
        anchor: targetEvent,
        paragraph_id: u.paragraph_id,
        sentence_id: u.sentence_id,
        section_ref: u.section_ref,
        source_text: t,
        source_hash: u.source_hash,
      });
    }

    const mEx = tl.match(
      /^(.*?)\b(does\s+not\s+need|do\s+not\s+need|needs?\s+not(?:\s+to\s+be)?|not\s+required(?:\s+to)?|can\s+skip|may\s+skip|exempt\s+from|just\s+a\s+check\s*box)\b(.*)$/
    );
    if (mEx) {
      const actor = normalizePhrase(mEx[1]) || "ENTITY";
      let target = normalizePhrase(trimObjectModifiers(mEx[3])) || actor;
      if (tl.includes("needs not") || tl.includes("check box")) {
        target = normalizePhrase(mEx[1]) || target;
      }
      claims.push({
        claim_id: cid++,
        frame_type: "EXEMPTION",
        actor,
        predicate: "EXEMPT_OR_UNNEEDED",
        target,
        modality: "EXEMPT",
        polarity: "EXEMPT",
        condition: "",
        anchor: "",
        paragraph_id: u.paragraph_id,
        sentence_id: u.sentence_id,
        section_ref: u.section_ref,
        source_text: t,
        source_hash: u.source_hash,
      });
    }

    if (/\b(?:liabilit|liable|responsib|accountab)[a-z]*\b/.test(tl)) {
      const cond = /\b(?:outsourc|third\s*part|agent|bc|business\s+correspondent|rely|reliance)[a-z]*\b/.test(tl) ? "OUTSOURCED" : "";
      const noLiab = /\b(?:zero\s+liabilit|no\s+liabilit|not\s+liable|not\s+responsible|disclaims?\s+liabilit|free\s+from\s+liabilit)[a-z]*\b/.test(tl);
      const liab = /\b(remains?\s+(?:ultimately\s+)?(?:responsible|liable|accountable)|(?:ultimate\s+)?responsibility\b.*?\b(?:remain|lie|rest|vest)s?\s+with|sole\s+responsibility|full\s+liability|shall\s+be\s+(?:responsible|liable))\b/.test(tl);
      if (noLiab || liab) {
        const actor = tl.includes("bank") ? "BANK" : (/\bre\b|regulated\s+entity/.test(tl) ? "RE" : "ENTITY");
        claims.push({
          claim_id: cid++,
          frame_type: "LIABILITY",
          actor,
          predicate: "LIABILITY_STATUS",
          target: cond || "COMPLIANCE",
          modality,
          polarity: noLiab ? "NO_LIABILITY" : "LIABLE",
          condition: cond,
          anchor: "",
          paragraph_id: u.paragraph_id,
          sentence_id: u.sentence_id,
          section_ref: u.section_ref,
          source_text: t,
          source_hash: u.source_hash,
        });
      }
    }

    if (/\b(?:money[\s-]+launder|pmla|aml|cft|terroris|fraud|offender|illicit|anonymous|fictitious)[a-z]*\b/.test(tl)) {
      const facilitates = /\b(helps?|enables?|facilitates?|assists?|allows?)\b.*\b(?:onboard|offender|launder|fraud)[a-z]*\b/.test(tl);
      const prevents = /\b(?:prevent|prevention|combat|detect|deter|prohibit|shall\s+not|must\s+not|against)[a-z]*\b/.test(tl);
      if (facilitates || prevents) {
        claims.push({
          claim_id: cid++,
          frame_type: "PURPOSE",
          actor: tl.includes("kyc") ? "KYC" : "CONTROL",
          predicate: "HARM_EFFECT",
          target: "MONEY LAUNDERING",
          modality,
          polarity: facilitates ? "FACILITATE" : "PREVENT",
          condition: "",
          anchor: "",
          paragraph_id: u.paragraph_id,
          sentence_id: u.sentence_id,
          section_ref: u.section_ref,
          source_text: t,
          source_hash: u.source_hash,
        });
      }
    }
  }
  return claims;
}

export function extractAtoms(units) {
  const atoms = [];
  const unparsedUnits = [];
  let nextId = 1;

  for (const unit of units) {
    if (isHeadingLine(unit.text)) continue;

    const { modality, negated } = detectModalityAndPolarity(unit.text);
    const clauses = splitClausesWithConnectors(unit.text);
    let inheritedSubject = null;
    let unitExtracted = 0;

    for (const clause of clauses) {
      const cMod = detectModalityAndPolarity(clause.text);
      const effMod = cMod.modality !== "DECLARATIVE" ? cMod.modality : modality;
      const effNeg = cMod.negated || negated;
      const svo = extractClauseSVO(clause.text, inheritedSubject);
      if (!svo) continue;
      if (!inheritedSubject) inheritedSubject = svo.subject;

      atoms.push(
        Object.freeze({
          atom_id: nextId++,
          subject: svo.subject,
          verb: svo.verb,
          object: svo.object,
          derived: false,
          generated_by: "EXTRACTOR",
          parents: Object.freeze([]),
          paragraph_id: unit.paragraph_id,
          sentence_id: unit.sentence_id,
          section_ref: unit.section_ref,
          modality: effMod,
          negated: effNeg,
          source_text: unit.text,
          source_hash: unit.source_hash,
        })
      );
      unitExtracted++;
    }

    if (unitExtracted === 0) unparsedUnits.push(unit);
  }

  return { atoms, unparsedUnits };
}

export function resolveRelations(units, atoms) {
  if (atoms.length < 2) return [];
  const grouped = new Map();
  for (const atom of atoms) {
    const key = `${atom.paragraph_id}:${atom.sentence_id}`;
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(atom);
  }
  const unitTextMap = new Map(units.map((u) => [`${u.paragraph_id}:${u.sentence_id}`, u.text]));
  const connRe = new RegExp(`\\b(${CONNECTOR_WORDS.join("|")})\\b`, "gi");
  const relations = [];

  for (const [key, sentAtoms] of grouped.entries()) {
    if (sentAtoms.length < 2) continue;
    const text = unitTextMap.get(key) || sentAtoms[0].source_text;
    const found = [];
    let m;
    while ((m = connRe.exec(text)) !== null) found.push(m[1].toUpperCase());
    found.forEach((conn, idx) => {
      const leftIdx = Math.min(idx, sentAtoms.length - 2);
      relations.push({ connector: conn, left: sentAtoms[leftIdx], right: sentAtoms[leftIdx + 1] });
    });
  }
  return relations;
}

export function inferClosure(relations, atoms, claims = [], definitions = []) {
  const inferred = [...atoms];
  const instructions = [];
  const sig = (a) => `${a.subject}|${a.verb}|${a.object}|${a.generated_by}|${a.parents.join(",")}`;
  const seen = new Set(inferred.map(sig));
  let nextId = inferred.reduce((mx, a) => Math.max(mx, a.atom_id), 0) + 1;

  function emit(sourceAtoms, subject, verb, object, ruleId, modality, negated, anchorOverride = null) {
    const parents = sourceAtoms.map((a) => a.atom_id);
    const anchor = anchorOverride || sourceAtoms[0];
    const candidate = Object.freeze({
      atom_id: nextId,
      subject,
      verb,
      object,
      derived: true,
      generated_by: ruleId,
      parents: Object.freeze(parents),
      paragraph_id: anchor.paragraph_id,
      sentence_id: anchor.sentence_id,
      section_ref: anchor.section_ref,
      modality,
      negated,
      source_text: anchor.source_text,
      source_hash: anchor.source_hash,
    });
    const s = sig(candidate);
    if (seen.has(s)) return false;
    seen.add(s);
    inferred.push(candidate);
    if (sourceAtoms.length) {
      instructions.push({ rule: ruleId, source_atom_ids: parents, output_atom_id: candidate.atom_id });
    }
    nextId++;
    return true;
  }

  let changed = true;
  while (changed) {
    changed = false;
    for (const rel of relations) {
      const { connector, left, right } = rel;
      if (connector === "BEFORE") {
        if (emit([left, right], left.object, "PRECEDES", actionNounToken(right.verb, right.object), "IR_001", left.modality, false)) changed = true;
      } else if (connector === "AFTER") {
        if (emit([left, right], left.object, "FOLLOWS", actionNounToken(right.verb, right.object), "IR_002", left.modality, false)) changed = true;
      } else if (RULES.IR_003.trigger.includes(connector)) {
        if (emit([right, left], `${right.verb}_${right.object}`.replace(/\s+/g, "_"), "TRIGGERS", `${left.verb}_${left.object}`.replace(/\s+/g, "_"), "IR_003", left.modality, false)) changed = true;
      } else if (RULES.IR_004.trigger.includes(connector)) {
        if (emit([right, left], `${right.verb}_${right.object}`.replace(/\s+/g, "_"), "EXEMPTS", `${left.verb}_${left.object}`.replace(/\s+/g, "_"), "IR_004", "DECLARATIVE", false)) changed = true;
      }
    }

    const explicitSnapshot = inferred.filter((a) => !a.derived);
    for (const atom of explicitSnapshot) {
      if (atom.negated || atom.modality === "PROHIBITED") {
        if (emit([atom], atom.subject, "PROHIBITS", actionNounToken(atom.verb, atom.object), "IR_005", "PROHIBITED", true)) changed = true;
      } else if (atom.modality === "MANDATORY") {
        if (emit([atom], atom.subject, "OBLIGATES", actionNounToken(atom.verb, atom.object), "IR_006", "MANDATORY", false)) changed = true;
        if (emit([atom], atom.subject, "FORBIDS_NEGATED_NEED", atom.object, "IR_009", "PROHIBITED", true)) changed = true;
      }
    }

    for (const atom of inferred.filter((a) => a.verb === "PRECEDES")) {
      if (emit([atom], atom.subject, "FORBIDS_AFTER", atom.object, "IR_008", "PROHIBITED", true)) changed = true;
    }

    if (definitions.length) {
      const isA = definitions.filter((d) => d.relation === "IS_A");
      const seenPairs = new Set();
      for (const edge of isA) {
        for (const atom of explicitSnapshot) {
          if (atom.modality !== "MANDATORY") continue;
          if (!atom.subject.includes(edge.parent)) continue;
          const k = `${edge.child}|${atom.object}`;
          if (seenPairs.has(k)) continue;
          seenPairs.add(k);
          if (emit([atom], edge.child, "FORBIDS_EXEMPTION", atom.object, "IR_007", "PROHIBITED", true)) changed = true;
        }
      }
    }
  }

  for (const cl of claims) {
    let sentParents = inferred.filter(
      (a) => !a.derived && a.paragraph_id === cl.paragraph_id && a.sentence_id === cl.sentence_id
    );
    if (!sentParents.length) {
      const anchorExplicit = Object.freeze({
        atom_id: nextId,
        subject: cl.actor,
        verb: cl.predicate,
        object: cl.target,
        derived: false,
        generated_by: "CLAIM_EXTRACTOR",
        parents: Object.freeze([]),
        paragraph_id: cl.paragraph_id,
        sentence_id: cl.sentence_id,
        section_ref: cl.section_ref,
        modality: cl.modality,
        negated: ["NO_LIABILITY", "EXEMPT"].includes(cl.polarity),
        source_text: cl.source_text,
        source_hash: cl.source_hash,
      });
      if (!seen.has(sig(anchorExplicit))) {
        seen.add(sig(anchorExplicit));
        inferred.push(anchorExplicit);
        nextId++;
        sentParents = [anchorExplicit];
      } else {
        sentParents = inferred.filter(
          (a) => !a.derived && a.paragraph_id === cl.paragraph_id && a.sentence_id === cl.sentence_id
        );
      }
    }

    if (cl.frame_type === "TEMPORAL" && cl.polarity === "BEFORE") {
      emit(sentParents, cl.actor, "FORBIDS_AFTER", cl.target, "IR_008", "PROHIBITED", true);
    } else if (cl.frame_type === "LIABILITY" && cl.polarity === "LIABLE") {
      emit(sentParents, cl.actor, "FORBIDS_ZERO_LIABILITY", cl.condition || "OUTSOURCED", "IR_010", "PROHIBITED", true);
    } else if (cl.frame_type === "PURPOSE" && cl.polarity === "PREVENT") {
      emit(sentParents, cl.actor, "FORBIDS_FACILITATION", cl.target, "IR_011", "PROHIBITED", true);
    }
  }

  return { atoms: inferred, instructions };
}

export function packetise(atoms) {
  if (!atoms.length) return [];
  const byId = new Map(atoms.map((a) => [a.atom_id, a]));
  const childrenMap = new Map();
  for (const a of atoms) {
    for (const pid of a.parents) {
      if (!childrenMap.has(pid)) childrenMap.set(pid, []);
      childrenMap.get(pid).push(a.atom_id);
    }
  }
  return atoms
    .filter((a) => !a.derived)
    .map((root, idx) => {
      const closure = new Set([root.atom_id]);
      const queue = [root.atom_id];
      while (queue.length) {
        const cur = queue.shift();
        for (const cid of childrenMap.get(cur) || []) {
          if (!closure.has(cid)) { closure.add(cid); queue.push(cid); }
        }
        for (const pid of byId.get(cur)?.parents || []) {
          if (!closure.has(pid) && byId.has(pid)) { closure.add(pid); queue.push(pid); }
        }
      }
      return {
        packet_id: `PKT_${String(root.paragraph_id).padStart(3, "0")}_${String(idx + 1).padStart(3, "0")}`,
        paragraph_id: root.paragraph_id,
        atom_ids: Array.from(closure).sort((a, b) => a - b),
        primary_atom_id: root.atom_id,
        summary: `[${root.modality}] ${root.subject} ${root.verb} ${root.object}`,
      };
    });
}

export function buildChains(atoms) {
  const byPara = new Map();
  for (const a of atoms) {
    if (!byPara.has(a.paragraph_id)) byPara.set(a.paragraph_id, []);
    byPara.get(a.paragraph_id).push(a);
  }
  const chains = [];
  for (const paraId of Array.from(byPara.keys()).sort((a, b) => a - b)) {
    const pAtoms = byPara.get(paraId).slice().sort((a, b) => a.atom_id - b.atom_id);
    const links = [];
    const breaks = [];
    for (let i = 0; i < pAtoms.length - 1; i++) {
      const a = pAtoms[i];
      const b = pAtoms[i + 1];
      if (a.object === b.subject) links.push({ from_atom_id: a.atom_id, to_atom_id: b.atom_id, link_type: "OBJECT_TO_SUBJECT" });
      else if (b.derived && b.parents.includes(a.atom_id)) links.push({ from_atom_id: a.atom_id, to_atom_id: b.atom_id, link_type: "DERIVED_LINEAGE" });
      else if (a.subject === b.subject) links.push({ from_atom_id: a.atom_id, to_atom_id: b.atom_id, link_type: "SHARED_SUBJECT" });
      else breaks.push(`CHAIN BREAK in P${paraId}: Atom ${a.atom_id} (${a.subject} ${a.verb} ${a.object}) has no deterministic link to Atom ${b.atom_id} (${b.subject} ${b.verb} ${b.object})`);
    }
    chains.push({ chain_id: `CHAIN_P${String(paraId).padStart(3, "0")}`, paragraph_id: paraId, atom_ids: pAtoms.map((a) => a.atom_id), links, breaks });
  }
  return chains;
}

export function formatDslPreview(atoms) {
  const lines = [];
  let currentPara = null;
  for (const atom of atoms.slice(0, 250)) {
    if (atom.paragraph_id !== currentPara) {
      currentPara = atom.paragraph_id;
      lines.push(`PARAGRAPH P${String(currentPara).padStart(3, "0")}:`);
    }
    const tag = atom.derived ? `DERIVED[${atom.generated_by}]` : `EXPLICIT[${atom.modality}]`;
    const neg = atom.negated ? "NOT " : "";
    lines.push(`  A${String(atom.atom_id).padStart(3, "0")} (${tag}): ${atom.subject} | ${neg}${atom.verb} | ${atom.object}  # parents=[${atom.parents.join(", ")}] s=${atom.sentence_id}`);
  }
  if (atoms.length > 250) lines.push(`... (${atoms.length - 250} additional atoms truncated in preview; full list in .ck JSON)`);
  return lines.join("\n");
}

export function compileDocument(text, sourceName, documentRole, preSegmented = null) {
  const seg = preSegmented || segmentDocumentWithGate(text, 1);
  const units = Array.isArray(seg) ? seg : seg.units;
  const filteredUnits = Array.isArray(seg) ? [] : (seg.filteredUnits || []);
  const { atoms: explicitAtoms, unparsedUnits } = extractAtoms(units);
  const definitions = extractDefinitions(units);
  const claims = extractLogicalClaims(units);
  const relations = resolveRelations(units, explicitAtoms);
  const { atoms, instructions } = inferClosure(relations, explicitAtoms, claims, definitions);
  const packets = packetise(atoms);
  const chains = buildChains(atoms);

  const ck = {
    ck_version: CK_SCHEMA_VERSION,
    compiler_version: COMPILER_VERSION,
    document_role: documentRole,
    source_name: sourceName,
    source_sha256: sha256Hex(text),
    definitions,
    claims,
    filtered_non_sentences: filteredUnits,
    paragraphs: units.map((u) => ({
      paragraph_id: u.paragraph_id,
      sentence_id: u.sentence_id,
      page_number: u.page_number,
      section_ref: u.section_ref,
      text: u.text,
      source_hash: u.source_hash,
    })),
    atoms,
    relations: relations.map((r) => ({ connector: r.connector, left_atom_id: r.left.atom_id, right_atom_id: r.right.atom_id })),
    instructions,
    packets,
    chains,
    unparsed_units: unparsedUnits,
    dsl_preview: formatDslPreview(atoms),
  };
  return { units, filteredUnits, atoms, definitions, claims, unparsedUnits, relations, instructions, packets, chains, ck };
}

function tokens(text) {
  return new Set((String(text || "").toUpperCase().match(/[A-Z0-9]+/g) || []).filter((t) => t.length > 1));
}

function buildAliasMap(definitions) {
  const aliases = new Map();
  for (const d of definitions || []) {
    if (!aliases.has(d.child)) aliases.set(d.child, new Set());
    if (!aliases.has(d.parent)) aliases.set(d.parent, new Set());
    aliases.get(d.child).add(d.parent);
    aliases.get(d.parent).add(d.child);
  }
  return aliases;
}

function expandConcepts(seed, aliases) {
  const expanded = new Set(seed);
  for (const term of Array.from(seed)) {
    for (const [k, vals] of aliases.entries()) {
      if (term.includes(k) || k.includes(term)) {
        for (const t of tokens(k)) expanded.add(t);
        for (const v of vals) for (const t of tokens(v)) expanded.add(t);
      }
    }
  }
  if (expanded.has("KYC")) {
    ["CDD", "CUSTOMER", "DUE", "DILIGENCE", "VERIFICATION", "IDENTITY", "OVD", "DOCUMENT"].forEach((t) => expanded.add(t));
  }
  if (expanded.has("NBFC") || expanded.has("BANK")) {
    ["RE", "REGULATED", "ENTITY"].forEach((t) => expanded.add(t));
  }
  if (expanded.has("DOCUMENT") || expanded.has("DOCUMENTS")) {
    ["OVD", "OFFICIALLY", "VALID", "DOCUMENT", "CERTIFIED"].forEach((t) => expanded.add(t));
  }
  return expanded;
}

function objectOverlap(regObj, polObj, aliases = null) {
  if (regObj === polObj) return 1.0;
  const a = tokens(regObj);
  const b = tokens(polObj);
  const aExp = aliases ? expandConcepts(a, aliases) : a;
  const bExp = aliases ? expandConcepts(b, aliases) : b;
  if (!aExp.size || !bExp.size) return 0;
  let directInter = 0;
  for (const t of a) if (b.has(t)) directInter++;
  if (directInter > 0) return directInter / Math.max(a.size, b.size);
  let expInter = 0;
  for (const t of aExp) if (bExp.has(t)) expInter++;
  return (expInter / Math.max(aExp.size, bExp.size)) * 0.85;
}

function formatAtom(atom) {
  const neg = atom.negated ? "NOT " : "";
  return `[${atom.modality}] ${atom.subject} -> ${neg}${atom.verb} -> ${atom.object}`;
}

function checkReverseContradictions(regSource, regCompiled, policySource, policyCompiled) {
  const contradictions = [];
  const aliases = buildAliasMap(regCompiled.definitions);
  const regAtoms = regCompiled.atoms;

  policyCompiled.claims.forEach((pClaim, idx) => {
    const ruleId = `LYTH_CTR_${String(idx + 1).padStart(3, "0")}`;

    if (pClaim.frame_type === "TEMPORAL" && pClaim.polarity === "AFTER") {
      const anchor = regAtoms.find(
        (a) =>
          ["PRECEDES", "FORBIDS_AFTER"].includes(a.verb) &&
          (a.object.includes("ACCOUNT") || a.object.includes("OPEN") || a.object.includes("COMMENCEMENT"))
      );
      if (anchor) {
        contradictions.push({
          rule_id: ruleId,
          reg_source: regSource,
          reg_paragraph: anchor.paragraph_id,
          reg_sentence_id: anchor.sentence_id,
          reg_sentence: anchor.source_text,
          reg_atom_id: anchor.atom_id,
          reg_atom: formatAtom(anchor),
          policy_reference: `${policySource}:P${pClaim.paragraph_id}`,
          policy_sentence_id: String(pClaim.sentence_id),
          policy_sentence: pClaim.source_text,
          policy_atom_id: `CLM_${pClaim.claim_id}`,
          policy_atom: `[TEMPORAL:AFTER] ${pClaim.actor} -> AFTER -> ${pClaim.target}`,
          match_status: "CONTRADICTION",
          match_explanation: `CONTRADICTION [IR_008]: Draft sequences ${pClaim.actor} AFTER ${pClaim.target}, violating statutory precedence (${anchor.subject} ${anchor.verb} ${anchor.object}).`,
          traceability: `Reg P${anchor.paragraph_id}.S${anchor.sentence_id} [${anchor.generated_by}] <-> Draft P${pClaim.paragraph_id}.S${pClaim.sentence_id}`,
          review_required: true,
          in_radius: true,
          missing_components: ["Temporal ordering inversion"],
        });
        return;
      }
    }

    if (pClaim.frame_type === "EXEMPTION") {
      const targetTokens = expandConcepts(new Set([...tokens(pClaim.target), ...tokens(pClaim.actor)]), aliases);
      const hasCarveout = regAtoms.some(
        (a) => a.verb === "EXEMPTS" && Array.from(tokens(pClaim.actor)).some((t) => tokens(a.subject).has(t))
      );
      const matchedReg = hasCarveout
        ? null
        : regAtoms.find((a) => {
            if (a.modality !== "MANDATORY") return false;
            const regToks = expandConcepts(new Set([...tokens(a.object), ...tokens(a.subject)]), aliases);
            for (const t of targetTokens) if (regToks.has(t)) return true;
            return false;
          });
      if (matchedReg) {
        contradictions.push({
          rule_id: ruleId,
          reg_source: regSource,
          reg_paragraph: matchedReg.paragraph_id,
          reg_sentence_id: matchedReg.sentence_id,
          reg_sentence: matchedReg.source_text,
          reg_atom_id: matchedReg.atom_id,
          reg_atom: formatAtom(matchedReg),
          policy_reference: `${policySource}:P${pClaim.paragraph_id}`,
          policy_sentence_id: String(pClaim.sentence_id),
          policy_sentence: pClaim.source_text,
          policy_atom_id: `CLM_${pClaim.claim_id}`,
          policy_atom: `[EXEMPT] ${pClaim.actor} -> SKIPS/NEEDS_NOT -> ${pClaim.target}`,
          match_status: "CONTRADICTION",
          match_explanation: `CONTRADICTION [IR_007/IR_009]: Draft claims exemption/non-requirement for '${pClaim.actor}' / '${pClaim.target}', contradicting mandatory statutory duty.`,
          traceability: `Reg P${matchedReg.paragraph_id}.S${matchedReg.sentence_id}#A${matchedReg.atom_id} <-> Draft P${pClaim.paragraph_id}.S${pClaim.sentence_id}`,
          review_required: true,
          in_radius: true,
          missing_components: ["Impermissible exemption / negated statutory duty"],
        });
        return;
      }
    }

    if (pClaim.frame_type === "LIABILITY" && pClaim.polarity === "NO_LIABILITY") {
      const liabReg =
        regAtoms.find((a) => a.verb === "FORBIDS_ZERO_LIABILITY") ||
        regAtoms.find((a) => /\b(outsourc|third\s*part|responsib|liable|accountab)\b/i.test(a.source_text));
      if (liabReg) {
        contradictions.push({
          rule_id: ruleId,
          reg_source: regSource,
          reg_paragraph: liabReg.paragraph_id,
          reg_sentence_id: liabReg.sentence_id,
          reg_sentence: liabReg.source_text,
          reg_atom_id: liabReg.atom_id,
          reg_atom: formatAtom(liabReg),
          policy_reference: `${policySource}:P${pClaim.paragraph_id}`,
          policy_sentence_id: String(pClaim.sentence_id),
          policy_sentence: pClaim.source_text,
          policy_atom_id: `CLM_${pClaim.claim_id}`,
          policy_atom: `[NO_LIABILITY] ${pClaim.actor} (cond=${pClaim.condition || "GENERAL"})`,
          match_status: "CONTRADICTION",
          match_explanation: "CONTRADICTION [IR_010]: Draft disclaims liability when outsourced, violating statutory non-delegable Regulated Entity accountability.",
          traceability: `Reg P${liabReg.paragraph_id}.S${liabReg.sentence_id} [IR_010] <-> Draft P${pClaim.paragraph_id}.S${pClaim.sentence_id}`,
          review_required: true,
          in_radius: true,
          missing_components: ["Impermissible disclaimer of statutory liability"],
        });
        return;
      }
    }

    if (pClaim.frame_type === "PURPOSE" && pClaim.polarity === "FACILITATE") {
      const harmReg = regAtoms.find(
        (a) => a.verb === "FORBIDS_FACILITATION" || /\b(money[\s-]+launder|pmla|prevent|combat|prohibit)\b/i.test(a.source_text)
      );
      if (harmReg) {
        contradictions.push({
          rule_id: ruleId,
          reg_source: regSource,
          reg_paragraph: harmReg.paragraph_id,
          reg_sentence_id: harmReg.sentence_id,
          reg_sentence: harmReg.source_text,
          reg_atom_id: harmReg.atom_id,
          reg_atom: formatAtom(harmReg),
          policy_reference: `${policySource}:P${pClaim.paragraph_id}`,
          policy_sentence_id: String(pClaim.sentence_id),
          policy_sentence: pClaim.source_text,
          policy_atom_id: `CLM_${pClaim.claim_id}`,
          policy_atom: `[FACILITATES_HARM] ${pClaim.actor} -> ${pClaim.target}`,
          match_status: "CONTRADICTION",
          match_explanation: `CONTRADICTION [IR_011]: Draft asserts '${pClaim.actor}' facilitates '${pClaim.target}', inverting statutory AML prevention duties.`,
          traceability: `Reg P${harmReg.paragraph_id}.S${harmReg.sentence_id} [IR_011] <-> Draft P${pClaim.paragraph_id}.S${pClaim.sentence_id}`,
          review_required: true,
          in_radius: true,
          missing_components: ["Statutory purpose inversion"],
        });
      }
    }
  });

  return contradictions;
}

export function matchDocuments(regSource, regCompiled, policySource, policyCompiled) {
  const aliases = buildAliasMap(regCompiled.definitions);
  const contradictions = checkReverseContradictions(regSource, regCompiled, policySource, policyCompiled);

  const draftSeed = new Set();
  for (const a of policyCompiled.atoms) {
    tokens(a.subject).forEach((t) => draftSeed.add(t));
    tokens(a.object).forEach((t) => draftSeed.add(t));
  }
  for (const c of policyCompiled.claims) {
    tokens(c.actor).forEach((t) => draftSeed.add(t));
    tokens(c.target).forEach((t) => draftSeed.add(t));
    tokens(c.condition).forEach((t) => draftSeed.add(t));
  }
  const expandedSeed = expandConcepts(draftSeed, aliases);

  const explicitReg = regCompiled.atoms.filter((a) => !a.derived);
  const explicitPol = policyCompiled.atoms.filter((a) => !a.derived);

  const useRadiusFilter = explicitReg.length > 15 && expandedSeed.size > 0;
  const touchedSections = new Set();
  if (useRadiusFilter) {
    for (const a of explicitReg) {
      const aToks = new Set([...tokens(a.subject), ...tokens(a.object)]);
      let hit = false;
      for (const t of aToks) if (expandedSeed.has(t)) { hit = true; break; }
      if (hit) touchedSections.add((a.section_ref || String(a.paragraph_id)).split(".")[0]);
    }
  }

  const results = [...contradictions];

  explicitReg.forEach((reg, idx) => {
    const ruleId = `LYTH_${String(idx + 1).padStart(3, "0")}`;
    const regSecPrefix = (reg.section_ref || String(reg.paragraph_id)).split(".")[0];
    let tokenHit = false;
    for (const t of [...tokens(reg.subject), ...tokens(reg.object)]) {
      if (expandedSeed.has(t)) { tokenHit = true; break; }
    }
    const inRadius = !useRadiusFilter || touchedSections.has(regSecPrefix) || tokenHit;

    const candidates = [];
    for (const pol of explicitPol) {
      if (reg.verb !== pol.verb) continue;
      const ov = objectOverlap(reg.object, pol.object, aliases);
      if (ov >= 0.5) candidates.push({ score: ov, pol });
    }
    candidates.sort((a, b) => b.score - a.score || a.pol.atom_id - b.pol.atom_id);

    if (!candidates.length) {
      results.push({
        rule_id: ruleId,
        reg_source: regSource,
        reg_paragraph: reg.paragraph_id,
        reg_sentence_id: reg.sentence_id,
        reg_sentence: reg.source_text,
        reg_atom_id: reg.atom_id,
        reg_atom: formatAtom(reg),
        policy_reference: "NONE",
        policy_sentence_id: "",
        policy_sentence: "",
        policy_atom_id: "",
        policy_atom: "",
        match_status: "GAP",
        match_explanation: `LOUD_FAIL: No corresponding draft proposition found for ${reg.subject} ${reg.verb} ${reg.object} (${reg.modality}).`,
        traceability: `Reg P${reg.paragraph_id}.S${reg.sentence_id}#A${reg.atom_id} [${reg.source_hash}]`,
        review_required: true,
        in_radius: inRadius,
        missing_components: [`Missing obligation: ${reg.subject} ${reg.verb} ${reg.object}`],
      });
      return;
    }

    if (candidates.length > 1 && candidates[0].score === candidates[1].score) {
      const a = candidates[0].pol;
      const b = candidates[1].pol;
      if (a.negated !== b.negated || a.modality !== b.modality) {
        results.push({
          rule_id: ruleId,
          reg_source: regSource,
          reg_paragraph: reg.paragraph_id,
          reg_sentence_id: reg.sentence_id,
          reg_sentence: reg.source_text,
          reg_atom_id: reg.atom_id,
          reg_atom: formatAtom(reg),
          policy_reference: `${policySource}:P${a.paragraph_id},P${b.paragraph_id}`,
          policy_sentence_id: `${a.sentence_id},${b.sentence_id}`,
          policy_sentence: a.source_text,
          policy_atom_id: `${a.atom_id},${b.atom_id}`,
          policy_atom: formatAtom(a),
          match_status: "REVIEW",
          match_explanation: "FAIL_CLOSED: Multiple conflicting draft provisions matched with equal score.",
          traceability: `Reg P${reg.paragraph_id}.S${reg.sentence_id}#A${reg.atom_id} <-> Ambiguous Draft A${a.atom_id}, A${b.atom_id}`,
          review_required: true,
          in_radius: true,
          missing_components: ["Ambiguous conflicting policy candidates"],
        });
        return;
      }
    }

    const { score, pol } = candidates[0];
    if (reg.negated !== pol.negated) {
      results.push({
        rule_id: ruleId,
        reg_source: regSource,
        reg_paragraph: reg.paragraph_id,
        reg_sentence_id: reg.sentence_id,
        reg_sentence: reg.source_text,
        reg_atom_id: reg.atom_id,
        reg_atom: formatAtom(reg),
        policy_reference: `${policySource}:P${pol.paragraph_id}`,
        policy_sentence_id: String(pol.sentence_id),
        policy_sentence: pol.source_text,
        policy_atom_id: String(pol.atom_id),
        policy_atom: formatAtom(pol),
        match_status: "REVIEW",
        match_explanation: `POLARITY_CONFLICT: Regulation negated=${reg.negated} vs Draft negated=${pol.negated}.`,
        traceability: `Reg P${reg.paragraph_id}.S${reg.sentence_id}#A${reg.atom_id} <-> Draft P${pol.paragraph_id}.S${pol.sentence_id}#A${pol.atom_id}`,
        review_required: true,
        in_radius: true,
        missing_components: ["Polarity mismatch (prohibition vs permission/action)"],
      });
      return;
    }

    const issues = [];
    if (reg.subject !== pol.subject) issues.push(`Actor mismatch: expected '${reg.subject}', found '${pol.subject}'`);
    if ((MODALITY_RANK[pol.modality] || 0) < (MODALITY_RANK[reg.modality] || 0)) {
      issues.push(`Modality weakened: regulation requires ${reg.modality}, draft uses ${pol.modality}`);
    }
    if (score < 1.0) issues.push(`Partial object scope: expected '${reg.object}', found '${pol.object}'`);

    const reqDerived = regCompiled.atoms.filter(
      (a) => a.derived && ["PRECEDES", "FOLLOWS", "TRIGGERS", "EXEMPTS"].includes(a.verb) && a.parents.includes(reg.atom_id)
    );
    for (const d of reqDerived) {
      const ok = policyCompiled.atoms.some(
        (pa) => pa.derived && pa.verb === d.verb && objectOverlap(d.subject, pa.subject, aliases) >= 0.5 && objectOverlap(d.object, pa.object, aliases) >= 0.5
      );
      if (!ok) issues.push(`Missing derived constraint [${d.generated_by}]: ${d.subject} ${d.verb} ${d.object}`);
    }

    const status = issues.length ? "PARTIAL" : "MATCHED";
    const explanation = issues.length
      ? `PARTIAL_MATCH: ${issues.join("; ")}`
      : `CATEGORICAL_MATCH: Subject, verb (${reg.verb}), object (${reg.object}), modality (${reg.modality}), and derived constraints satisfied.`;

    results.push({
      rule_id: ruleId,
      reg_source: regSource,
      reg_paragraph: reg.paragraph_id,
      reg_sentence_id: reg.sentence_id,
      reg_sentence: reg.source_text,
      reg_atom_id: reg.atom_id,
      reg_atom: formatAtom(reg),
      policy_reference: `${policySource}:P${pol.paragraph_id}`,
      policy_sentence_id: String(pol.sentence_id),
      policy_sentence: pol.source_text,
      policy_atom_id: String(pol.atom_id),
      policy_atom: formatAtom(pol),
      match_status: status,
      match_explanation: explanation,
      traceability: `Reg P${reg.paragraph_id}.S${reg.sentence_id}#A${reg.atom_id} [${reg.source_hash}] <-> Draft P${pol.paragraph_id}.S${pol.sentence_id}#A${pol.atom_id} [${pol.source_hash}]`,
      review_required: Boolean(issues.length),
      in_radius: true,
      missing_components: issues,
    });
  });

  return results;
}

function csvCell(val) {
  const s = String(val ?? "");
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function renderCsvString(results) {
  const rows = [CSV_COLUMNS.map(csvCell).join(",")];
  for (const r of results) {
    rows.push(
      [
        r.rule_id, r.reg_source, r.reg_paragraph, r.reg_sentence_id, r.reg_sentence,
        r.reg_atom_id, r.reg_atom, r.policy_reference, r.policy_sentence_id, r.policy_sentence,
        r.policy_atom_id, r.policy_atom, r.match_status, r.match_explanation,
        r.traceability, r.review_required ? "TRUE" : "FALSE",
      ].map(csvCell).join(",")
    );
  }
  return rows.join("\r\n") + "\r\n";
}

function canonicalStringify(obj) {
  const sorted = {};
  for (const key of Object.keys(obj).sort()) sorted[key] = obj[key];
  return JSON.stringify(sorted);
}

export function buildAuditLedger(results, timestamp = null) {
  const entries = [];
  let prevHash = "GENESIS";
  const fixedTs = timestamp || new Date().toISOString();
  results.forEach((r, idx) => {
    const payload = {
      index: idx + 1,
      timestamp: fixedTs,
      prev_hash: prevHash,
      rule_id: r.rule_id,
      reg_source: r.reg_source,
      reg_atom_id: r.reg_atom_id,
      policy_atom_id: r.policy_atom_id,
      match_status: r.match_status,
      match_explanation: r.match_explanation,
      traceability: r.traceability,
      review_required: r.review_required,
    };
    const entryHash = sha256Hex(canonicalStringify(payload));
    entries.push({ ...payload, entry_hash: entryHash });
    prevHash = entryHash;
  });
  return entries;
}

export function verifyAuditLedger(entries) {
  let expectedPrev = "GENESIS";
  for (const entry of entries) {
    if (entry.prev_hash !== expectedPrev) return false;
    const { entry_hash, ...rest } = entry;
    const recomputed = sha256Hex(canonicalStringify(rest));
    if (entry_hash !== recomputed) return false;
    expectedPrev = recomputed;
  }
  return true;
}

export function runAudit({ regText, regName, draftText, draftName, regUnits = null, draftUnits = null }) {
  const regulation = compileDocument(regText, regName, "REGULATION", regUnits);
  const draft = compileDocument(draftText, draftName, "DRAFT", draftUnits);
  const results = matchDocuments(regName, regulation, draftName, draft);
  const ledger = buildAuditLedger(results);
  const csv = renderCsvString(results);
  const summary = {
    MATCHED: results.filter((r) => r.match_status === "MATCHED").length,
    PARTIAL: results.filter((r) => r.match_status === "PARTIAL").length,
    CONTRADICTION: results.filter((r) => r.match_status === "CONTRADICTION").length,
    GAP: results.filter((r) => r.match_status === "GAP" && r.in_radius !== false).length,
    GAP_OUT_OF_RADIUS: results.filter((r) => r.match_status === "GAP" && r.in_radius === false).length,
    REVIEW: results.filter((r) => r.match_status === "REVIEW").length,
  };
  return { regulation, draft, results, ledger, csv, summary };
}
