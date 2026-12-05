// Cross-checks a random sample of dictionary entries against the live French Wiktionary (Wiktionnaire).
// Usage: node tools/dictionary/verify-against-source.mjs data/dictionary [--selftest]
// Env: SAMPLE_ENTRIES (default 1500), SAMPLE_FORMS (default 300), SEED (default 20261205), OUT (report path)
import fs from "node:fs";
import path from "node:path";

const API = "https://fr.wiktionary.org/w/api.php";
const UA = "FrenchAcademyVerifier/1.0 (https://github.com/oyetayo4real-rgb/French-Academy-; educational app)";
const nfc = s => String(s).normalize("NFC");
const sleep = ms => new Promise(r => setTimeout(r, ms));

export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function frenchSection(wikitext) {
  const text = String(wikitext || "");
  const m = text.match(/==\s*\{\{langue\|fr\}\}\s*==/);
  if (!m) return null;
  const rest = text.slice(m.index + m[0].length);
  const next = rest.search(/\n==\s*\{\{langue\|(?!fr\})/);
  return next === -1 ? rest : rest.slice(0, next);
}

export const words = s => nfc(s).toLowerCase().split(/[^\p{L}]+/u).filter(Boolean);
export function wordSet(section) { return new Set(words(section)); }

export function senseScore(gloss, set) {
  const tokens = words(gloss).filter(w => w.length >= 4);
  if (!tokens.length) return null;
  let found = 0;
  for (const w of tokens) if (set.has(w)) found++;
  return found / tokens.length;
}

async function fetchPages(titles, fetchImpl) {
  const url = API + "?action=query&prop=revisions&rvprop=content&rvslots=main&format=json&formatversion=2&titles=" + encodeURIComponent(titles.join("|"));
  for (let attempt = 0; attempt < 5; attempt++) {
    const res = await fetchImpl(url, { headers: { "User-Agent": UA, "Accept": "application/json" } });
    if (res.status === 429 || res.status >= 500) { await sleep(2000 * (attempt + 1)); continue; }
    if (!res.ok) throw new Error("HTTP " + res.status);
    const json = await res.json();
    const out = new Map();
    for (const p of json.query?.pages || []) out.set(nfc(p.title), p.missing ? null : (p.revisions?.[0]?.slots?.main?.content ?? ""));
    for (const n of json.query?.normalized || []) if (out.has(nfc(n.to))) out.set(nfc(n.from), out.get(nfc(n.to)));
    return out;
  }
  throw new Error("too many retries");
}

export async function verify({ entries, forms, fetchImpl = fetch, batch = 40, pause = 250, minSense = 0.6 }) {
  const titles = [...new Set([...entries.map(e => e.word), ...forms.map(f => f.form)])];
  const pages = new Map();
  for (let i = 0; i < titles.length; i += batch) {
    const got = await fetchPages(titles.slice(i, i + batch), fetchImpl);
    for (const [k, v] of got) pages.set(k, v);
    await sleep(pause);
  }
  const report = { entries: { sampled: entries.length, pageMissing: 0, noFrenchSection: 0, sensesChecked: 0, sensesPassed: 0, ipaChecked: 0, ipaFound: 0 }, forms: { sampled: forms.length, pageMissing: 0, lemmaNamed: 0 }, failures: [] };
  for (const { word, entry } of entries) {
    const page = pages.get(nfc(word));
    if (page == null) { report.entries.pageMissing++; report.failures.push({ word, problem: "page missing" }); continue; }
    const section = frenchSection(page);
    if (section == null) { report.entries.noFrenchSection++; report.failures.push({ word, problem: "no French section" }); continue; }
    const set = wordSet(section);
    for (const g of entry.groups || []) for (const s of g.senses || []) {
      const score = senseScore(s.d, set);
      if (score == null) continue;
      report.entries.sensesChecked++;
      if (score >= minSense) report.entries.sensesPassed++; else report.failures.push({ word, problem: "sense text not found in source", score: Math.round(score * 100) / 100, sense: s.d.slice(0, 120) });
    }
    if (entry.ipa) {
      const ipa = entry.ipa.replace(/[\/\[\].\u02c8\u02cc\s]/g, "");
      if (ipa) { report.entries.ipaChecked++; if (section.replace(/[.\u02c8\u02cc\s]/g, "").includes(ipa)) report.entries.ipaFound++; }
    }
  }
  for (const { form, lemmas } of forms) {
    const page = pages.get(nfc(form));
    if (page == null) { report.forms.pageMissing++; continue; }
    const section = frenchSection(page);
    const set = section ? wordSet(section) : new Set();
    if (lemmas.some(l => words(l).every(w => set.has(w)))) report.forms.lemmaNamed++;
  }
  const e = report.entries;
  report.summary = {
    pageFoundRate: +(1 - (e.pageMissing + e.noFrenchSection) / Math.max(1, e.sampled)).toFixed(4),
    senseMatchRate: +(e.sensesPassed / Math.max(1, e.sensesChecked)).toFixed(4),
    ipaMatchRate: +(e.ipaFound / Math.max(1, e.ipaChecked)).toFixed(4),
    formPageRate: +(1 - report.forms.pageMissing / Math.max(1, report.forms.sampled)).toFixed(4),
    formLemmaRate: +(report.forms.lemmaNamed / Math.max(1, report.forms.sampled - report.forms.pageMissing)).toFixed(4)
  };
  report.failures = report.failures.slice(0, 60);
  return report;
}

function loadSample(root, nEntries, nForms, seed) {
  const rand = rng(seed);
  const pick = (arr, n) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, n); };
  const all = [];
  for (const name of fs.readdirSync(path.join(root, "ext")).filter(n => /^[a-z_]\.json$/.test(n)).sort()) {
    const d = JSON.parse(fs.readFileSync(path.join(root, "ext", name), "utf8"));
    for (const word of Object.keys(d)) all.push({ word, entry: d[word] });
  }
  const allForms = [];
  for (const name of fs.readdirSync(path.join(root, "forms")).filter(n => /^[a-z_]\.json$/.test(n)).sort()) {
    const d = JSON.parse(fs.readFileSync(path.join(root, "forms", name), "utf8"));
    for (const form of Object.keys(d)) allForms.push({ form, lemmas: Array.isArray(d[form]) ? d[form] : [d[form]] });
  }
  return { entries: pick(all, nEntries), forms: pick(allForms, nForms) };
}

async function selftest() {
  const sample = `== {{langue|fr}} ==\n=== {{S|nom|fr|num=1}} ===\n{{pron|pw\u025b\u0303.vi\u0281.\u0261yl|fr}}\n# Signe de [[ponctuation]] \u2039 ; \u203a de la forme d\u2019une [[virgule]] avec un [[point]] suscrit.\n== {{langue|en}} ==\n# other`;
  const sec = frenchSection(sample);
  const set = wordSet(sec);
  const good = senseScore("Signe de ponctuation de la forme d\u2019une virgule avec un point suscrit.", set);
  const bad = senseScore("Polym\u00e8re \u00e9lastique qui supporte une tr\u00e8s grande d\u00e9formation", set);
  if (!(good >= 0.9)) throw new Error("selftest good " + good);
  if (!(bad < 0.3)) throw new Error("selftest bad " + bad);
  if (sec.includes("other")) throw new Error("selftest section boundary");
  const fake = async url => ({ ok: true, status: 200, json: async () => ({ query: { pages: [{ title: "point-virgule", revisions: [{ slots: { main: { content: sample } } }] }, { title: "inconnu", missing: true }] } }) });
  const r = await verify({ entries: [{ word: "point-virgule", entry: { ipa: "/pw\u025b\u0303.vi\u0281.\u0261yl/", groups: [{ senses: [{ d: "Signe de ponctuation de la forme d\u2019une virgule avec un point suscrit." }, { d: "Polym\u00e8re \u00e9lastique qui supporte une tr\u00e8s grande d\u00e9formation" }] }] } }, { word: "inconnu", entry: { groups: [] } }], forms: [], fetchImpl: fake, pause: 0 });
  if (r.entries.pageMissing !== 1 || r.entries.sensesChecked !== 2 || r.entries.sensesPassed !== 1 || r.entries.ipaFound !== 1) throw new Error("selftest verify " + JSON.stringify(r));
  console.log("SELFTEST OK " + JSON.stringify(r.summary));
}

if (import.meta.url === "file://" + process.argv[1]) {
  if (process.argv.includes("--selftest")) { await selftest(); process.exit(0); }
  const root = process.argv[2] || "data/dictionary";
  const seed = Number(process.env.SEED || 20261205);
  const sample = loadSample(root, Number(process.env.SAMPLE_ENTRIES || 1500), Number(process.env.SAMPLE_FORMS || 300), seed);
  const report = await verify(sample);
  report.meta = { source: "French Wiktionary live pages (fr.wiktionary.org)", checkedAt: new Date().toISOString().slice(0, 10), seed, rule: "a sense passes when at least 60% of its words of 4+ letters appear in the entry's French section" };
  const out = process.env.OUT || path.join(root, "verification-report.json");
  fs.writeFileSync(out, JSON.stringify(report, null, 1) + "\n");
  console.log("VERIFIED " + JSON.stringify(report.summary) + " entries=" + JSON.stringify(report.entries) + " forms=" + JSON.stringify(report.forms));
}
