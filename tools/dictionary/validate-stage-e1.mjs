// Validates the Stage E1 data: node tools/dictionary/validate-stage-e1.mjs data/dictionary data/dictionary/common-3000.json
import fs from "node:fs";
import path from "node:path";
const root = process.argv[2] || "data/dictionary";
const common = new Set(Object.keys(JSON.parse(fs.readFileSync(process.argv[3] || path.join(root, "common-3000.json"), "utf8"))).map(w => w.normalize("NFC")));
const MIN_ENTRIES = Number(process.env.MIN_ENTRIES || 12000), MIN_FORMS = Number(process.env.MIN_FORMS || 40000);
const load = layer => {
  const out = {};
  for (const f of fs.readdirSync(path.join(root, layer))) {
    if (f === "meta.json" || !f.endsWith(".json")) continue;
    const letter = f.slice(0, -5);
    for (const [k, v] of Object.entries(JSON.parse(fs.readFileSync(path.join(root, layer, f), "utf8")))) {
      if (Object.hasOwn(out, k)) throw new Error(layer + ": duplicate key " + k);
      out[k] = v; if (!/^[a-z_]$/.test(letter)) throw new Error(layer + ": bad shard name " + f);
    }
  }
  return out;
};
const ext = load("ext"), forms = load("forms");
let problems = 0;
const bad = msg => { problems++; if (problems <= 30) console.error("PROBLEM: " + msg); };
for (const [word, entry] of Object.entries(ext)) {
  if (word !== word.toLocaleLowerCase("fr") || word !== word.normalize("NFC")) bad("entry key not lowercase NFC: " + word);
  if (common.has(word)) bad("entry duplicates the first 3,000: " + word);
  if (!Array.isArray(entry.groups) || !entry.groups.length) bad("no groups: " + word);
  for (const g of entry.groups || []) {
    if (!g.pos || !Array.isArray(g.senses) || !g.senses.length) bad("empty group: " + word);
    for (const s of g.senses || []) { if (!s.d || s.d.length < 3) bad("empty sense: " + word); if (/[<>]/.test(s.d)) bad("markup in sense: " + word); }
  }
}
for (const [form, lemma] of Object.entries(forms)) {
  if (common.has(form) || Object.hasOwn(ext, form)) bad("form that is also a direct entry: " + form);
  for (const l of [].concat(lemma)) if (!common.has(l) && !Object.hasOwn(ext, l)) bad("form " + form + " points at unknown headword " + l);
}
const n = Object.keys(ext).length, m = Object.keys(forms).length;
if (n < MIN_ENTRIES) bad("too few extended entries: " + n + " < " + MIN_ENTRIES);
if (m < MIN_FORMS) bad("too few forms: " + m + " < " + MIN_FORMS);
const has = (form, lemma) => [].concat(forms[form] || []).includes(lemma);
for (const [form, lemma] of [["chevaux", "cheval"], ["mangeons", "manger"]]) if (!has(form, lemma)) bad("spot check failed: " + form + " -> " + lemma);
console.log("STAGE E1 VALIDATION: entries=" + n + " forms=" + m + " problems=" + problems);
if (problems) process.exit(1);
