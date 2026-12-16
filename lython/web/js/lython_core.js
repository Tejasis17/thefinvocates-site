/**
 * =========================================================
 * LYTHON CORE ENGINE (JavaScript ES Module)
 * =========================================================
 * Exact 1:1 deterministic parity with the Python Lython
 * compiler specification (docs/LYTHON_SPEC_v0.1.md).
 * Runs 100% locally in-browser with zero external APIs.
 */

export const COMPILER_VERSION = "lython-beta-0.1.0";
export const CK_SCHEMA_VERSION = "0.1";

export const CONNECTOR_WORDS = [
  "before",
  "after",
  "if",
  "unless",
  "when",
  "where",
  "until",
  "while",
  "during",
  "except",
  "provided",
  "subject",
  "notwithstanding",
  "without",
];

export const RULES = {
  IR_001: { id: "IR_001", version: "1.0", name: "Temporal Precedence", trigger: ["BEFORE"], output: "PRECEDES" },
  IR_002: { id: "IR_002", version: "1.0", name: "Sequential Follow-On", trigger: ["AFTER"], output: "FOLLOWS" },
  IR_003: { id: "IR_003", version: "1.0", name: "Conditional Trigger", trigger: ["IF", "WHEN", "WHERE", "PROVIDED"], output: "TRIGGERS" },
  IR_004: { id: "IR_004", version: "1.0", name: "Statutory Exception", trigger: ["UNLESS", "EXCEPT"], output: "EXEMPTS" },
  IR_005: { id: "IR_005", version: "1.0", name: "Statutory Prohibition", trigger: ["NEGATED_OBLIGATION"], output: "PROHIBITS" },
  IR_006: { id: "IR_006", version: "1.0", name: "Statutory Mandate", trigger: ["MANDATORY_OBLIGATION"], output: "OBLIGATES" },
};

export const CSV_COLUMNS = [
  "RULE_ID",
  "REG_SOURCE",
  "REG_PARAGRAPH",
  "REG_SENTENCE_ID",
  "REG_SENTENCE",
  "REG_ATOM_ID",
  "REG_ATOM",
  "POLICY_REFERENCE",
  "POLICY_SENTENCE_ID",
  "POLICY_SENTENCE",
  "POLICY_ATOM_ID",
  "POLICY_ATOM",
  "MATCH_STATUS",
  "MATCH_EXPLANATION",
  "TRACEABILITY",
  "REVIEW_REQUIRED",
];

const LEGAL_MULTIWORD_TERMS = [
  "enhanced due diligence",
  "customer due diligence",
  "simplified due diligence",
  "politically exposed person",
  "politically exposed persons",
  "suspicious transaction report",
  "suspicious transaction reports",
  "cash transaction report",
  "financial intelligence unit",
  "know your customer",
  "beneficial owner",
  "beneficial ownership",
  "senior management",
  "high risk customer",
  "high-risk customer",
  "reliable independent source documents",
  "independent source documents",
  "anonymous account",
  "fictitious name",
  "transaction records",
  "account opening",
  "basic application forms",
  "risk categorization",
  "anti money laundering",
  "anti-money laundering",
  "reserve bank of india",
  "master direction",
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
};

const KNOWN_VERBS = [
  "conduct", "open", "verify", "maintain", "file", "collect", "identify",
  "report", "screen", "retain", "preserve", "establish", "update", "monitor",
  "appear", "appears", "require", "requires", "prohibit", "permit", "assess",
  "submit", "obtain", "record", "disclose", "notify", "ensure", "review",
  "approve", "reject", "terminate", "close",
];

const ABBREVIATIONS = [
  "Reg.", "Sec.", "Para.", "No.", "Nos.", "Art.", "Cl.", "e.g.", "i.e.",
  "v.", "vs.", "Rs.", "Sr.", "Dr.", "Mr.", "Ms.", "Ltd.", "Pvt.", "Inc.",
  "etc.", "u/s", "w.e.f.",
];

const STOP_PREFIXES = ["the ", "a ", "an ", "any ", "such ", "each ", "every "];
const TAIL_PREPOSITIONS = [" for ", " using ", " with ", " from ", " in ", " on ", " at ", " to ", " by "];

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

const MODALITY_RANK = {
  PROHIBITED: 4,
  MANDATORY: 3,
  RECOMMENDED: 2,
  PERMITTED: 1,
  DECLARATIVE: 1,
};

/**
 * Pure-JS synchronous SHA-256 so Lython works identically over file://,
 * http://, and https:// without async crypto.subtle restrictions.
 */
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
    if (["conduct", "open", "maintain", "collect", "verify", "report"].some((s) => stem.endsWith(s))) {
      return stem.toUpperCase();
    }
  }
  if (token.endsWith("s") && !token.endsWith("ss") && token.length > 3) {
    return token.slice(0, -1).toUpperCase();
  }
  return token.toUpperCase();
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
      if (/^(?:\d+(?:\.\d+)*\.?|\([a-zA-Z0-9]+\)|[•\-*])\s+/.test(ln) && current.length) {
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

export function segmentDocument(text, pageNumber = 1) {
  const units = [];
  let offset = 0;
  const paragraphs = splitParagraphs(text);
  paragraphs.forEach((para, idx) => {
    const pId = idx + 1;
    const secMatch = para.match(/^\s*((?:\d+(?:\.\d+)*\.?|\([a-zA-Z0-9]+\)))\s+(.*)$/);
    const sectionRef = secMatch ? secMatch[1].replace(/\.$/, "") : `P${pId}`;
    const body = secMatch ? secMatch[2] : para;
    const sents = splitSentences(body);
    sents.forEach((sent, sIdx) => {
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
  return units;
}

export function detectModalityAndPolarity(clause) {
  for (const pat of MODALITY_PATTERNS) {
    if (pat.re.test(clause)) {
      return { modality: pat.modality, negated: pat.negated };
    }
  }
  return { modality: "DECLARATIVE", negated: false };
}

function stripModalityWords(text) {
  return text
    .replace(
      /\b(shall\s+not|must\s+not|may\s+not|should\s+not|shall|must|may|should|is\s+required\s+to|are\s+required\s+to|do\s+not|does\s+not)\b/gi,
      " "
    )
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

export function isHeadingLine(text) {
  const stripped = String(text || "").trim();
  if (!stripped || /[.!?]$/.test(stripped)) return false;
  if (stripped.split(/\s+/).length > 14) return false;
  if (/\b(shall|must|may|should|is\s+prohibited\s+from|are\s+prohibited\s+from|is\s+required\s+to|are\s+required\s+to)\b/i.test(stripped)) return false;
  return true;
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

    if (unitExtracted === 0) {
      unparsedUnits.push(unit);
    }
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
      relations.push({
        connector: conn,
        left: sentAtoms[leftIdx],
        right: sentAtoms[leftIdx + 1],
      });
    });
  }
  return relations;
}

export function inferClosure(relations, atoms) {
  const inferred = [...atoms];
  const instructions = [];
  const sig = (a) => `${a.subject}|${a.verb}|${a.object}|${a.generated_by}|${a.parents.join(",")}`;
  const seen = new Set(inferred.map(sig));
  let nextId = inferred.reduce((mx, a) => Math.max(mx, a.atom_id), 0) + 1;

  function emit(sourceAtoms, subject, verb, object, ruleId, modality, negated) {
    const parents = sourceAtoms.map((a) => a.atom_id);
    const anchor = sourceAtoms[0];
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
    instructions.push({
      rule: ruleId,
      source_atom_ids: parents,
      output_atom_id: candidate.atom_id,
    });
    nextId++;
    return true;
  }

  let changed = true;
  while (changed) {
    changed = false;
    for (const rel of relations) {
      const { connector, left, right } = rel;
      if (connector === "BEFORE") {
        if (emit([left, right], left.object, "PRECEDES", actionNounToken(right.verb, right.object), "IR_001", left.modality, false)) {
          changed = true;
        }
      } else if (connector === "AFTER") {
        if (emit([left, right], left.object, "FOLLOWS", actionNounToken(right.verb, right.object), "IR_002", left.modality, false)) {
          changed = true;
        }
      } else if (RULES.IR_003.trigger.includes(connector)) {
        if (
          emit(
            [right, left],
            `${right.verb}_${right.object}`.replace(/\s+/g, "_"),
            "TRIGGERS",
            `${left.verb}_${left.object}`.replace(/\s+/g, "_"),
            "IR_003",
            left.modality,
            false
          )
        ) {
          changed = true;
        }
      } else if (RULES.IR_004.trigger.includes(connector)) {
        if (
          emit(
            [right, left],
            `${right.verb}_${right.object}`.replace(/\s+/g, "_"),
            "EXEMPTS",
            `${left.verb}_${left.object}`.replace(/\s+/g, "_"),
            "IR_004",
            "DECLARATIVE",
            false
          )
        ) {
          changed = true;
        }
      }
    }

    const explicitSnapshot = inferred.filter((a) => !a.derived);
    for (const atom of explicitSnapshot) {
      if (atom.negated || atom.modality === "PROHIBITED") {
        if (emit([atom], atom.subject, "PROHIBITS", actionNounToken(atom.verb, atom.object), "IR_005", "PROHIBITED", true)) {
          changed = true;
        }
      } else if (atom.modality === "MANDATORY") {
        if (emit([atom], atom.subject, "OBLIGATES", actionNounToken(atom.verb, atom.object), "IR_006", "MANDATORY", false)) {
          changed = true;
        }
      }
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
  const explicit = atoms.filter((a) => !a.derived);
  return explicit.map((root, idx) => {
    const closure = new Set([root.atom_id]);
    const queue = [root.atom_id];
    while (queue.length) {
      const cur = queue.shift();
      for (const cid of childrenMap.get(cur) || []) {
        if (!closure.has(cid)) {
          closure.add(cid);
          queue.push(cid);
        }
      }
      for (const pid of byId.get(cur)?.parents || []) {
        if (!closure.has(pid) && byId.has(pid)) {
          closure.add(pid);
          queue.push(pid);
        }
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
      if (a.object === b.subject) {
        links.push({ from_atom_id: a.atom_id, to_atom_id: b.atom_id, link_type: "OBJECT_TO_SUBJECT" });
      } else if (b.derived && b.parents.includes(a.atom_id)) {
        links.push({ from_atom_id: a.atom_id, to_atom_id: b.atom_id, link_type: "DERIVED_LINEAGE" });
      } else if (a.subject === b.subject) {
        links.push({ from_atom_id: a.atom_id, to_atom_id: b.atom_id, link_type: "SHARED_SUBJECT" });
      } else {
        breaks.push(
          `CHAIN BREAK in P${paraId}: Atom ${a.atom_id} (${a.subject} ${a.verb} ${a.object}) has no deterministic link to Atom ${b.atom_id} (${b.subject} ${b.verb} ${b.object})`
        );
      }
    }
    chains.push({
      chain_id: `CHAIN_P${String(paraId).padStart(3, "0")}`,
      paragraph_id: paraId,
      atom_ids: pAtoms.map((a) => a.atom_id),
      links,
      breaks,
    });
  }
  return chains;
}

export function formatDslPreview(atoms) {
  const lines = [];
  let currentPara = null;
  for (const atom of atoms) {
    if (atom.paragraph_id !== currentPara) {
      currentPara = atom.paragraph_id;
      lines.push(`PARAGRAPH P${String(currentPara).padStart(3, "0")}:`);
    }
    const tag = atom.derived ? `DERIVED[${atom.generated_by}]` : `EXPLICIT[${atom.modality}]`;
    const neg = atom.negated ? "NOT " : "";
    lines.push(
      `  A${String(atom.atom_id).padStart(3, "0")} (${tag}): ${atom.subject} | ${neg}${atom.verb} | ${atom.object}  # parents=[${atom.parents.join(", ")}] s=${atom.sentence_id}`
    );
  }
  return lines.join("\n");
}

export function compileDocument(text, sourceName, documentRole, pageUnits = null) {
  const units = pageUnits || segmentDocument(text, 1);
  const { atoms: explicitAtoms, unparsedUnits } = extractAtoms(units);
  const relations = resolveRelations(units, explicitAtoms);
  const { atoms, instructions } = inferClosure(relations, explicitAtoms);
  const packets = packetise(atoms);
  const chains = buildChains(atoms);
  const ck = {
    ck_version: CK_SCHEMA_VERSION,
    compiler_version: COMPILER_VERSION,
    document_role: documentRole,
    source_name: sourceName,
    source_sha256: sha256Hex(text),
    paragraphs: units.map((u) => ({
      paragraph_id: u.paragraph_id,
      sentence_id: u.sentence_id,
      page_number: u.page_number,
      section_ref: u.section_ref,
      text: u.text,
      source_hash: u.source_hash,
    })),
    atoms,
    relations: relations.map((r) => ({
      connector: r.connector,
      left_atom_id: r.left.atom_id,
      right_atom_id: r.right.atom_id,
    })),
    instructions,
    packets,
    chains,
    unparsed_units: unparsedUnits,
    dsl_preview: formatDslPreview(atoms),
  };
  return { units, atoms, unparsedUnits, relations, instructions, packets, chains, ck };
}

function tokens(text) {
  return new Set((text.toUpperCase().match(/[A-Z0-9]+/g) || []).filter((t) => t.length > 1));
}

function objectOverlap(regObj, polObj) {
  if (regObj === polObj) return 1.0;
  const a = tokens(regObj);
  const b = tokens(polObj);
  if (!a.size || !b.size) return 0;
  let inter = 0;
  for (const t of a) if (b.has(t)) inter++;
  return inter / Math.max(a.size, b.size);
}

function formatAtom(atom) {
  const neg = atom.negated ? "NOT " : "";
  return `[${atom.modality}] ${atom.subject} -> ${neg}${atom.verb} -> ${atom.object}`;
}

export function matchDocuments(regSource, regCompiled, policySource, policyCompiled) {
  const explicitReg = regCompiled.atoms.filter((a) => !a.derived);
  const explicitPol = policyCompiled.atoms.filter((a) => !a.derived);
  const results = [];

  explicitReg.forEach((reg, idx) => {
    const ruleId = `LYTH_${String(idx + 1).padStart(3, "0")}`;
    const candidates = [];
    for (const pol of explicitPol) {
      if (reg.verb !== pol.verb) continue;
      const ov = objectOverlap(reg.object, pol.object);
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
        missing_components: ["Polarity mismatch (prohibition vs permission/action)"],
      });
      return;
    }

    const issues = [];
    if (reg.subject !== pol.subject) {
      issues.push(`Actor mismatch: expected '${reg.subject}', found '${pol.subject}'`);
    }
    if ((MODALITY_RANK[pol.modality] || 0) < (MODALITY_RANK[reg.modality] || 0)) {
      issues.push(`Modality weakened: regulation requires ${reg.modality}, draft uses ${pol.modality}`);
    }
    if (score < 1.0) {
      issues.push(`Partial object scope: expected '${reg.object}', found '${pol.object}'`);
    }

    const reqDerived = regCompiled.atoms.filter(
      (a) =>
        a.derived &&
        ["PRECEDES", "FOLLOWS", "TRIGGERS", "EXEMPTS"].includes(a.verb) &&
        a.parents.includes(reg.atom_id)
    );
    for (const d of reqDerived) {
      const ok = policyCompiled.atoms.some(
        (pa) =>
          pa.derived &&
          pa.verb === d.verb &&
          objectOverlap(d.subject, pa.subject) >= 0.5 &&
          objectOverlap(d.object, pa.object) >= 0.5
      );
      if (!ok) {
        issues.push(`Missing derived constraint [${d.generated_by}]: ${d.subject} ${d.verb} ${d.object}`);
      }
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
      missing_components: issues,
    });
  });

  // Surface unparseable regulatory clauses loudly as REVIEW (never silently dropped)
  regCompiled.unparsedUnits.forEach((u, uIdx) => {
    results.push({
      rule_id: `LYTH_REV_${String(uIdx + 1).padStart(3, "0")}`,
      reg_source: regSource,
      reg_paragraph: u.paragraph_id,
      reg_sentence_id: u.sentence_id,
      reg_sentence: u.text,
      reg_atom_id: "",
      reg_atom: "UNPARSEABLE_CLAUSE",
      policy_reference: "NONE",
      policy_sentence_id: "",
      policy_sentence: "",
      policy_atom_id: "",
      policy_atom: "",
      match_status: "REVIEW",
      match_explanation: "FAIL_CLOSED: Regulatory sentence could not be reduced deterministically to SVO atoms. Human review required.",
      traceability: `Reg P${u.paragraph_id}.S${u.sentence_id} [${u.source_hash}]`,
      review_required: true,
      missing_components: ["Manual decomposition required"],
    });
  });

  return results;
}

function csvCell(val) {
  const s = String(val ?? "");
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function renderCsvString(results) {
  const rows = [CSV_COLUMNS.map(csvCell).join(",")];
  for (const r of results) {
    rows.push(
      [
        r.rule_id,
        r.reg_source,
        r.reg_paragraph,
        r.reg_sentence_id,
        r.reg_sentence,
        r.reg_atom_id,
        r.reg_atom,
        r.policy_reference,
        r.policy_sentence_id,
        r.policy_sentence,
        r.policy_atom_id,
        r.policy_atom,
        r.match_status,
        r.match_explanation,
        r.traceability,
        r.review_required ? "TRUE" : "FALSE",
      ]
        .map(csvCell)
        .join(",")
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
    GAP: results.filter((r) => r.match_status === "GAP").length,
    REVIEW: results.filter((r) => r.match_status === "REVIEW").length,
  };
  return { regulation, draft, results, ledger, csv, summary };
}
