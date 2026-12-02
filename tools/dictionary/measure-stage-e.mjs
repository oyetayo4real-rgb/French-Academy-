// Stage E measurement. ASCII only. Reads fr-lines.jsonl (Wiktionnaire fr records) and Lexique383.tsv.
import fs from 'node:fs';
import readline from 'node:readline';
import zlib from 'node:zlib';

const FR = process.env.FR_FILE || 'fr-lines.jsonl';
const LEX = process.env.LEXIQUE_FILE || 'Lexique383.tsv';
const OUT = process.env.OUT_DIR || 'stage-e-report';
const TIERS = [3000, 10000, 20000, 40000];
fs.mkdirSync(OUT, { recursive: true });

// ---- Lexique ----
const lexLines = fs.readFileSync(LEX, 'utf8').split(/\r?\n/).filter(Boolean);
const head = lexLines[0].split('\t');
const ix = (n) => head.indexOf(n);
const cO = ix('ortho'), cL = ix('lemme'), cC = ix('cgram');
const cF1 = ix('freqlemfilms2'), cF2 = ix('freqlemlivres');
if (cO < 0 || cL < 0 || cF1 < 0) throw new Error('unexpected Lexique header: ' + head.join(','));
const lemFreq = new Map(); // lemma -> freq
const lemForms = new Map(); // lemma -> Set(ortho)
for (let i = 1; i < lexLines.length; i++) {
  const r = lexLines[i].split('\t');
  const o = r[cO], l = r[cL];
  if (!o || !l) continue;
  const f = (parseFloat(r[cF1]) || 0) + (parseFloat(r[cF2]) || 0);
  if (!lemFreq.has(l) || lemFreq.get(l) < f) lemFreq.set(l, f);
  if (!lemForms.has(l)) lemForms.set(l, new Set());
  lemForms.get(l).add(o);
}
const ranked = [...lemFreq.entries()].sort((a, b) => b[1] - a[1]).map((e) => e[0]);
const tierOf = new Map(); // lemma -> smallest tier index
ranked.forEach((l, i) => {
  for (let t = 0; t < TIERS.length; t++) if (i < TIERS[t]) { tierOf.set(l, t); break; }
});
const lexOrthoAll = new Set();
for (const s of lemForms.values()) for (const o of s) lexOrthoAll.add(o);

// ---- Wiktionnaire ----
const words = new Map(); // word -> {lemma:boolean, form:boolean, pos:Set}
const formToLemma = new Map(); // form -> Set(lemma)
const posCount = {}; const posFormCount = {};
const trimmed = new Map(); // word -> array of trimmed JSON strings (only for tier words)
let records = 0, formRecords = 0;
const addPair = (f, l) => {
  if (!f || !l || f === l || f.length > 60) return;
  let s = formToLemma.get(f); if (!s) { s = new Set(); formToLemma.set(f, s); }
  s.add(l);
};
function trim(rec) {
  const senses = (rec.senses || []).filter((s) => s.glosses && s.glosses.length).slice(0, 3);
  const o = { p: rec.pos, g: senses.map((s) => s.glosses[s.glosses.length - 1]) };
  const ex = senses.length && senses[0].examples && senses[0].examples[0];
  if (ex && ex.text) o.x = ex.text.slice(0, 160);
  const e = rec.etymology_texts && rec.etymology_texts[0];
  if (e) o.e = e.slice(0, 200);
  if (rec.synonyms && rec.synonyms.length) o.s = rec.synonyms.slice(0, 5).map((s) => s.word);
  return JSON.stringify(o);
}
const rl = readline.createInterface({ input: fs.createReadStream(FR), crlfDelay: Infinity });
for await (const line of rl) {
  let rec; try { rec = JSON.parse(line); } catch { continue; }
  if (!rec || rec.lang_code !== 'fr' || !rec.word) continue;
  records++;
  const w = rec.word, pos = rec.pos || '?';
  const senses = rec.senses || [];
  const isForm = senses.length > 0 && senses.every((s) => (s.form_of && s.form_of.length) || (s.tags || []).includes('form-of'));
  let e = words.get(w); if (!e) { e = { lemma: false, form: false, pos: new Set() }; words.set(w, e); }
  e.pos.add(pos);
  posCount[pos] = (posCount[pos] || 0) + 1;
  if (isForm) {
    e.form = true; formRecords++; posFormCount[pos] = (posFormCount[pos] || 0) + 1;
    for (const s of senses) for (const fo of (s.form_of || [])) addPair(w, fo.word);
  } else {
    e.lemma = true;
    for (const f of (rec.forms || [])) {
      const tg = f.tags || [];
      if (tg.includes('table-tags') || tg.includes('inflection-template') || tg.includes('class')) continue;
      if (f.form && !/^[-\u2013\u2014]$/.test(f.form)) addPair(f.form, w);
    }
    if (tierOf.has(w)) { let a = trimmed.get(w); if (!a) { a = []; trimmed.set(w, a); } a.push(trim(rec)); }
  }
}

// ---- report ----
const gz = (s) => zlib.gzipSync(Buffer.from(s), { level: 9 }).length;
const rep = {
  generated: new Date().toISOString(),
  wiktionnaire: {
    fr_records: records, distinct_words: words.size,
    lemma_words: [...words.values()].filter((v) => v.lemma).length,
    form_only_words: [...words.values()].filter((v) => !v.lemma && v.form).length,
    form_records: formRecords, form_to_lemma_pairs: [...formToLemma.values()].reduce((a, s) => a + s.size, 0),
    pos_records: posCount, pos_form_records: posFormCount,
  },
  lexique: { lemmas: lemFreq.size, distinct_forms: lexOrthoAll.size },
  tiers: [],
};
for (let t = 0; t < TIERS.length; t++) {
  const lemmas = ranked.slice(0, TIERS[t]);
  let present = 0; const missing = []; const strs = [];
  for (const l of lemmas) {
    const w = words.get(l);
    if (w && w.lemma) { present++; const a = trimmed.get(l); if (a) strs.push(...a); }
    else if (missing.length < 60) missing.push(l);
  }
  let forms = 0, resolved = 0, ownLemma = 0; const unres = []; const pairs = {};
  for (const l of lemmas) {
    for (const o of lemForms.get(l) || []) {
      forms++;
      if (o === l) { resolved++; ownLemma++; continue; }
      const s = formToLemma.get(o);
      if (s && s.has(l)) { resolved++; pairs[o] = l; }
      else if (s) { resolved++; pairs[o] = [...s][0]; }
      else if (words.get(o) && words.get(o).lemma) { resolved++; }
      else if (unres.length < 60) unres.push(o + '<' + l);
    }
  }
  const joined = strs.join('\n');
  rep.tiers.push({
    top: TIERS[t], lemmas_in_wiktionnaire: present, lemmas_missing: lemmas.length - present, missing_sample: missing,
    entries_raw_bytes: Buffer.byteLength(joined), entries_gz_bytes: gz(joined),
    lexique_forms: forms, forms_resolved: resolved, forms_own_lemma: ownLemma, forms_unresolved: forms - resolved,
    unresolved_sample: unres,
    index_pairs: Object.keys(pairs).length, index_gz_bytes: gz(JSON.stringify(pairs)),
  });
}
// whole-dictionary form index (all form->lemma pairs)
const all = {}; for (const [f, s] of formToLemma) all[f] = [...s][0];
rep.full_form_index = { pairs: Object.keys(all).length, gz_bytes: gz(JSON.stringify(all)) };
fs.writeFileSync(OUT + '/report.json', JSON.stringify(rep, null, 1));
const T = rep.tiers.map((x) => `top ${x.top}: in wik ${x.lemmas_in_wiktionnaire}/${x.top}, entries ${(x.entries_gz_bytes / 1048576).toFixed(2)} MB gz, forms ${x.forms_resolved}/${x.lexique_forms} resolved, index ${x.index_pairs} pairs ${(x.index_gz_bytes / 1048576).toFixed(2)} MB gz`).join('\n');
const txt = `distinct words ${words.size}, lemma ${rep.wiktionnaire.lemma_words}, form-only ${rep.wiktionnaire.form_only_words}\nform->lemma pairs ${rep.wiktionnaire.form_to_lemma_pairs}\nfull index ${rep.full_form_index.pairs} pairs ${(rep.full_form_index.gz_bytes / 1048576).toFixed(2)} MB gz\n${T}\n`;
fs.writeFileSync(OUT + '/report.txt', txt);
console.log(txt);
    
