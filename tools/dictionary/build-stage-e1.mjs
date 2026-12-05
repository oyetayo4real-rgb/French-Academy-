// Stage E1: extended French dictionary (ranks beyond the first 3,000) plus an inflected-form -> headword index.
// Additive: it writes only data/dictionary/ext and data/dictionary/forms. Other layers are never touched.
// Usage: FR_FILE=fr-lines.jsonl LEXIQUE_FILE=Lexique383.tsv COMMON_FILE=data/dictionary/common-3000.json OUT_ROOT=data/dictionary \
//        TOP=20000 DUMP_SHA256=<sha> DUMP_DATE=<yyyy-mm-dd> node tools/dictionary/build-stage-e1.mjs
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import readline from "node:readline";

const FR = process.env.FR_FILE || "fr-lines.jsonl";
const LEX = process.env.LEXIQUE_FILE || "Lexique383.tsv";
const COMMON = process.env.COMMON_FILE || "data/dictionary/common-3000.json";
const OUT_ROOT = process.env.OUT_ROOT || "data/dictionary";
const TOP = Number(process.env.TOP || 20000);
const DUMP_SHA = process.env.DUMP_SHA256 || "unknown";
const DUMP_DATE = process.env.DUMP_DATE || "unknown";
const BUDGET_EXT_GZ = Number(process.env.BUDGET_EXT_GZ || 7000000);
const BUDGET_FORMS_GZ = Number(process.env.BUDGET_FORMS_GZ || 1000000);

const POS = { noun: "noun", verb: "verb", adj: "adjective", adv: "adverb", intj: "interjection", prep: "preposition", conj: "conjunction", pron: "pronoun", det: "determiner", num: "numeral", phrase: "phrase", particle: "particle", onomatopoeia: "onomatopoeia" };
const MAX_SENSES = 4, MAX_GLOSS = 200, MAX_EXAMPLE = 120, MAX_SOURCE = 50, MAX_SYN = 4, MAX_ETYMOLOGY = 200, MAX_CTX = 2, MAX_GROUPS = 3, EXAMPLE_SENSES = 2, MAX_LEMMAS_PER_FORM = 3;
const REG_FR = { vulgar: "vulgaire", offensive: "injurieux", pejorative: "p\u00e9joratif", derogatory: "p\u00e9joratif", slang: "argot", familiar: "familier", colloquial: "familier", informal: "familier",
  dated: "vieilli", obsolete: "d\u00e9suet", archaic: "archa\u00efque", rare: "rare", literary: "litt\u00e9raire", poetic: "po\u00e9tique", formal: "soutenu", euphemism: "euph\u00e9misme", ironic: "ironique",
  Anglicism: "anglicisme", figuratively: "figur\u00e9", broadly: "par extension", metonymically: "par m\u00e9tonymie", analogy: "par analogie", ellipsis: "ellipse" };
const SENSITIVE = new Set(["vulgar", "offensive", "pejorative", "derogatory"]);
const GRAM_FR = { transitive: "transitif", intransitive: "intransitif", pronominal: "pronominal", impersonal: "impersonnel", reflexive: "r\u00e9fl\u00e9chi" };
const REGIONAL_RE = /^(Qu\u00e9bec|Canada|Belgique|Suisse|Louisiane|Nouvelle-Cal\u00e9donie|Lorraine|R\u00e9gionalisme|Afrique|Antilles|Maghreb|Acadie|Wallonie)$/;
const SKIP_TAGS = new Set(["form-of", "alt-of"]);
const FORM_GLOSS = /^(Premi\u00e8re|Deuxi\u00e8me|Troisi\u00e8me) personne d[ue]\b|^(Participe (pass\u00e9|pr\u00e9sent)|Pluriel|F\u00e9minin|Masculin|Singulier)( (masculin|f\u00e9minin))?( (singulier|pluriel))? d[eu'\u2019 ]/;
const REG_ORDER = ["vulgar", "offensive", "pejorative", "derogatory", "slang", "familiar", "colloquial", "informal", "dated", "obsolete", "archaic", "rare", "literary", "poetic", "formal", "euphemism", "ironic", "Anglicism", "figuratively", "broadly", "metonymically", "analogy", "ellipsis"];
const REG_RANK = tag => { const i = REG_ORDER.indexOf(tag); return i < 0 ? 99 : i; };
const validForm = value => /^[\p{L}]+(?:[-'\u2019][\p{L}]+)*$/u.test(String(value || ""));
const nfc = s => String(s || "").normalize("NFC");
// Lexique writes oeil/oeuf, Wiktionnaire writes the ligature: compare through this key.
const lig = s => nfc(s).replace(/\u0153/g, "oe").replace(/\u00e6/g, "ae");
const clean = text => String(text || "").replace(/<[^>]*>/g, " ").replace(/[<>]/g, " ").replace(/\s+/g, " ").trim();
const cut = (text, max) => {
  text = clean(text);
  if (text.length <= max) return text;
  const head = text.slice(0, max);
  const sentence = Math.max(head.lastIndexOf(". "), head.lastIndexOf("; "));
  if (sentence > max * 0.5) return head.slice(0, sentence + 1).trim();
  return head.slice(0, head.lastIndexOf(" ")).replace(/[,;:(\s]+$/, "") + "\u2026";
};
const shardOf = word => {
  const letter = word.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()[0] || "_";
  return /[a-z]/.test(letter) ? letter : "_";
};

// ---- 1. Lexique ranking and forms ----
const lexLines = fs.readFileSync(LEX, "utf8").split(/\r?\n/).filter(Boolean);
const head = lexLines[0].split("\t");
const col = n => head.indexOf(n);
const cO = col("ortho"), cL = col("lemme"), cF1 = col("freqlemfilms2"), cF2 = col("freqlemlivres");
if (cO < 0 || cL < 0 || cF1 < 0 || cF2 < 0) throw new Error("unexpected Lexique header: " + head.join(","));
const lemFreq = new Map(), lemForms = new Map();
for (let i = 1; i < lexLines.length; i++) {
  const r = lexLines[i].split("\t");
  const o = nfc(r[cO]), l = nfc(r[cL]);
  if (!o || !l || !validForm(l)) continue;
  const f = (parseFloat(r[cF1]) || 0) + (parseFloat(r[cF2]) || 0);
  if (!lemFreq.has(l) || lemFreq.get(l) < f) lemFreq.set(l, f);
  if (!lemForms.has(l)) lemForms.set(l, new Set());
  lemForms.get(l).add(o);
}
const ranked = [...lemFreq.entries()].sort((a, b) => (b[1] - a[1]) || a[0].localeCompare(b[0], "fr")).map(e => e[0]).slice(0, TOP);
const rankOf = new Map(ranked.map((l, i) => [l, i]));
const common = new Set(Object.keys(JSON.parse(fs.readFileSync(COMMON, "utf8"))).map(nfc));
const commonLig = new Set([...common].map(lig));
const wanted = new Set(ranked.filter(l => !commonLig.has(lig(l))));

// ---- 2. Wiktionnaire pass ----
const records = new Map(); // wanted word -> records
const pairs = new Map(); // form -> Set(lemma), lemma restricted to ranked
const addPair = (form, lemma) => {
  form = nfc(form).toLocaleLowerCase("fr"); lemma = nfc(lemma);
  const lk = lig(lemma);
  if (!rankOf.has(lk) || form === lemma || form === lk || !validForm(form) || form.length > 40) return;
  let s = pairs.get(form); if (!s) { s = new Set(); pairs.set(form, s); }
  s.add(lk);
};
for (const [lemma, forms] of lemForms) if (rankOf.has(lemma)) for (const o of forms) addPair(o, lemma);
let sourceLines = 0;
const rl = readline.createInterface({ input: fs.createReadStream(FR, { encoding: "utf8" }), crlfDelay: Infinity });
for await (const line of rl) {
  if (!line) continue;
  let rec; try { rec = JSON.parse(line); } catch { continue; }
  if (rec.lang_code !== "fr" || !rec.word) continue;
  sourceLines++;
  const word = nfc(rec.word);
  const senses = rec.senses || [];
  const isForm = senses.length > 0 && senses.every(s => (s.form_of && s.form_of.length) || (s.tags || []).includes("form-of"));
  if (isForm) { for (const s of senses) for (const fo of (s.form_of || [])) addPair(word, fo.word); continue; }
  if (rankOf.has(lig(word))) {
    for (const f of (rec.forms || [])) {
      const tg = f.tags || [];
      if (tg.includes("table-tags") || tg.includes("inflection-template") || tg.includes("class")) continue;
      if (f.form) addPair(f.form, word);
    }
  }
  if (wanted.has(lig(word))) { if (!records.has(word)) records.set(word, []); records.get(word).push(rec); }
}

// ---- 3. Entries (same schema as the French layer, trimmed) ----
const wordsOf = list => [...new Set((Array.isArray(list) ? list : []).map(x => clean(typeof x === "string" ? x : x?.word)).filter(x => x && x.length <= 30 && /^[\p{L}][\p{L}' \u2019.-]*$/u.test(x)))];
const ipaOf = recs => {
  for (const rec of recs) for (const s of rec.sounds || []) {
    const ipa = clean(s?.ipa); const m = ipa.match(/^\\(.+)\\$/);
    if (m) return "/" + m[1] + "/";
  }
  for (const rec of recs) for (const s of rec.sounds || []) { const ipa = clean(s?.ipa); if (ipa) return ipa; }
  return undefined;
};
const exampleOf = sense => {
  const options = (sense.examples || []).map(ex => ({ t: clean(ex?.text), s: clean(ex?.ref) })).filter(ex => ex.t.length >= 12 && ex.t.length <= MAX_EXAMPLE && !ex.t.includes("\u2026") && !/[<>{}]/.test(ex.t));
  options.sort((a, b) => (!!a.s - !!b.s) || (a.t.length - b.t.length));
  const pick = options.find(ex => ex.t.length >= 20) || options[0];
  if (!pick) return undefined;
  const out = { t: pick.t };
  if (pick.s) out.s = cut(pick.s.split(", ").slice(0, 2).join(", "), MAX_SOURCE);
  return out;
};
const realSense = s => !(s.tags || []).some(t => SKIP_TAGS.has(t)) && !s.form_of && !s.alt_of && !FORM_GLOSS.test(clean((s.glosses || []).join(" ")));
const senseOf = sense => {
  const tags = sense.tags || [];
  const gloss = cut((sense.glosses || []).join(" "), MAX_GLOSS);
  if (!realSense(sense) || !gloss || gloss.length < 3) return null;
  const reg = [...new Set(tags.filter(t => REG_FR[t]).sort((a, b) => REG_RANK(a) - REG_RANK(b)).map(t => REG_FR[t]))];
  const gram = [...new Set(tags.filter(t => GRAM_FR[t]).map(t => GRAM_FR[t]))];
  const ctx = [...new Set((sense.raw_tags || []).map(clean).filter(t => t && t.length <= 32))].slice(0, MAX_CTX);
  const out = { d: gloss };
  if (reg.length) out.reg = reg;
  if (tags.some(t => SENSITIVE.has(t))) out.sens = 1;
  if (gram.length) out.gram = gram;
  if (ctx.length) out.ctx = ctx;
  out._regional = ctx.some(t => REGIONAL_RE.test(t));
  out._sense = sense;
  return out;
};
const genderOf = rec => { const t = rec.tags || []; const m = t.includes("masculine"), f = t.includes("feminine"); return m && f ? "mf" : m ? "m" : f ? "f" : undefined; };
const fixEty = text => String(text || "").replace(/^(Verbe|Nom|Adjectif|Adverbe)(?=d\u00e9riv|compos|issu)/, "$1 ").replace(/([.,;)])(?=[A-Z\u00c0-\u00dd][a-z\u00e0-\u00ff]{2,})/g, "$1 ").replace(/\bSynchroniquement(?=[a-z\u00e0-\u00ff])/g, "Synchroniquement ").replace(/(\.) \p{L}[\p{L}'-]{2,} \(\u00ab [^\u00bb]{1,40} \u00bb\)\.?$/u, "$1");
const entries = {};
for (const [word, recs] of records) {
  const groupsByKey = new Map();
  for (const rec of recs) {
    const pos = POS[rec.pos];
    if (!pos || !(rec.senses || []).some(realSense)) continue;
    const gender = pos === "noun" ? genderOf(rec) : undefined;
    const key = pos + "|" + (gender || "");
    let g = groupsByKey.get(key);
    if (!g) { g = { pos, senses: [] }; if (gender) g.gender = gender; groupsByKey.set(key, g); }
    for (const s of rec.senses || []) { const o = senseOf(s); if (o) g.senses.push(o); }
    if (!g.syn) { const syn = wordsOf(rec.synonyms).slice(0, MAX_SYN); if (syn.length) g.syn = syn; }
    if (!g.etymology) { const et = cut(fixEty((rec.etymology_texts || []).join(" ")), MAX_ETYMOLOGY); if (et) g.etymology = et; }
    if (!g.forms && (pos === "noun" || pos === "adjective")) {
      const forms = {};
      for (const f of rec.forms || []) {
        const tags = f.tags || [];
        const name = tags.includes("plural") ? "plural" : tags.includes("feminine") ? "feminine" : null;
        if (name && validForm(f.form)) { (forms[name] ??= []); if (!forms[name].includes(f.form) && forms[name].length < 2) forms[name].push(f.form); }
      }
      if (Object.keys(forms).length) g.forms = forms;
    }
  }
  const groups = [...groupsByKey.values()].filter(g => g.senses.length).slice(0, MAX_GROUPS);
  if (!groups.length) continue;
  for (const g of groups) {
    g.senses = g.senses.map((s, i) => ({ s, i })).sort((a, b) => (a.s._regional - b.s._regional) || (a.i - b.i)).map(x => x.s).slice(0, MAX_SENSES);
    g.senses.forEach((s, i) => { if (i < EXAMPLE_SENSES) { const ex = exampleOf(s._sense); if (ex) s.ex = [ex]; } delete s._regional; delete s._sense; });
  }
  const entry = { groups };
  const ipa = ipaOf(recs); if (ipa) entry.ipa = ipa;
  entries[word] = entry;
}

// ---- 4. Form index: direct entries always win, so they are left out of the index ----
const index = {};
const canon = new Map();
for (const k of common) canon.set(lig(k), k);
for (const k of Object.keys(entries)) canon.set(lig(k), k);
const resolve = l => (common.has(l) || Object.hasOwn(entries, l)) ? l : (canon.get(l) || null);
for (const [form, set] of pairs) {
  if (common.has(form) || Object.hasOwn(entries, form)) continue;
  const lemmas = [...new Set([...set].map(resolve).filter(Boolean))].sort((a, b) => rankOf.get(lig(a)) - rankOf.get(lig(b))).slice(0, MAX_LEMMAS_PER_FORM);
  if (lemmas.length) index[form] = lemmas.length === 1 ? lemmas[0] : lemmas;
}

// ---- 5. Write shards ----
const writeShards = (dir, data, meta) => {
  const shards = {};
  for (const [key, value] of Object.entries(data).sort(([a], [b]) => a.localeCompare(b, "fr"))) (shards[shardOf(key)] ??= {})[key] = value;
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const sizes = {}; let raw = 0, gz = 0;
  for (const [letter, obj] of Object.entries(shards)) {
    const body = JSON.stringify(obj);
    fs.writeFileSync(path.join(dir, letter + ".json"), body);
    sizes[letter] = { raw: Buffer.byteLength(body), gzip: zlib.gzipSync(body, { level: 9 }).length, count: Object.keys(obj).length };
    raw += sizes[letter].raw; gz += sizes[letter].gzip;
  }
  fs.writeFileSync(path.join(dir, "meta.json"), JSON.stringify({ ...meta, count: Object.keys(data).length, sizes, rawBytes: raw, gzipBytes: gz }));
  return { raw, gz, shards: Object.keys(shards).length };
};
const baseMeta = {
  schemaVersion: 1, language: "fr", top: TOP,
  source: "French Wiktionary (Wiktionnaire), extracted with wiktextract; data from kaikki.org/frwiktionary; ranking and inflected forms from Lexique 3.83 (CC BY-SA 4.0)",
  licence: "CC BY-SA (text of Wiktionnaire contributors); see the page history of each entry on fr.wiktionary.org",
  dump: { sha256: DUMP_SHA, downloaded: DUMP_DATE, file: "raw-wiktextract-data.jsonl.gz" },
  limits: { MAX_SENSES, MAX_GLOSS, MAX_EXAMPLE, MAX_SYN, MAX_ETYMOLOGY, MAX_GROUPS, EXAMPLE_SENSES, MAX_LEMMAS_PER_FORM }
};
const ext = writeShards(path.join(OUT_ROOT, "ext"), entries, { ...baseMeta, layer: "ext" });
const forms = writeShards(path.join(OUT_ROOT, "forms"), index, { ...baseMeta, layer: "forms" });
const entryLigs = new Set(Object.keys(entries).map(lig));
const missing = [...wanted].filter(l => !entryLigs.has(l));
console.log("STAGE E1 BUILT: " + JSON.stringify({ sourceLines, ranked: ranked.length, alreadyInCommon3000: ranked.length - wanted.size, wanted: wanted.size, entries: Object.keys(entries).length, missingFromWiktionnaire: missing.length, extGzipBytes: ext.gz, extRawBytes: ext.raw, formsInIndex: Object.keys(index).length, formsGzipBytes: forms.gz }));
console.log("MISSING SAMPLE: " + missing.slice(0, 40).join(", "));
if (ext.gz > BUDGET_EXT_GZ) { console.error("BUDGET EXCEEDED: ext " + ext.gz + " > " + BUDGET_EXT_GZ); process.exit(1); }
if (forms.gz > BUDGET_FORMS_GZ) { console.error("BUDGET EXCEEDED: forms " + forms.gz + " > " + BUDGET_FORMS_GZ); process.exit(1); }
