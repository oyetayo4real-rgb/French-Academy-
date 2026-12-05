// Dictionary text polish v2: spacing/punctuation slips plus leaked Wiktionnaire editor notes.
// Usage: node tools/dictionary/polish-ext-text.mjs data/dictionary
// Works on the extended layer (ext) and the French layer (fr); removes dead references from forms.
import fs from "node:fs";
import path from "node:path";

const GLUED = /^(Mot|Terme|D\u00e9nominal|Probablement|Substantif|Diminutif|Calque|Locution|Univerbation|Ancien|Soit|Verbe|Nom|Adjectif|Adverbe)(?=(d\u00e9riv\u00e9|compos\u00e9|issu|emprunt\u00e9))/;
const NOTES = [
  /#?\s*D\u00e9finition manquante ou \u00e0 compl\u00e9ter\.?\s*\(Ajouter\)\.?\u2026?/g,
  /Exemple d.utilisation manquant\.?\s*\(Ajouter\)\.?\u2026?/g,
  /\s*r\u00e9f\u00e9rence n\u00e9cessaire(?: \(r\u00e9soudre le probl\u00e8me\)|(?=\s*(?:\u2026|$)))/g,
  /\s*\((?:information|source|date|donn\u00e9e|r\u00e9f\u00e9rence)s? \u00e0 (?:pr\u00e9ciser|v\u00e9rifier)(?: ou \u00e0 (?:pr\u00e9ciser|v\u00e9rifier))?\)/gi,
  /\s*\[Alt: [^\]]*(?:\]|$)[\s\S]*$/,
  /^r\u00e9f\u00e9rence n\u00e9cessaire\s+/,
  /\[\[[^\[\]]*?\}\}\s*/g
];

export function polish(input, field) {
  const original = String(input);
  if (/^Mod\u00e8le:/.test(original)) return "";
  let t = original;
  let removedNote = false;
  for (const re of NOTES) { const next = t.replace(re, " "); if (next !== t) { removedNote = true; t = next; } }
  t = t.replace(/\[[^\[\]|]*\|([^\[\]]*)\]\]/g, "$1").replace(/\[\[|\]\]|\{\{|\}\}/g, "");
  const hadLeadingJunk = /^[\s,;:]+/.test(t);
  t = t.replace(/\s*\(\s*\)/g, "");
  t = t.replace(/\(\s+/g, "(").replace(/\s+\)/g, ")");
  t = t.replace(/\.\s+,\s+(?=\p{Ll})/gu, ". ").replace(/\.\s+,\s*$/u, ".");
  t = t.replace(/\s+,/g, ",");
  t = t.replace(/\s+\.(?![.\u2026])/g, ".");
  t = t.replace(/([,;:])(\s*,)+/g, "$1");
  if (hadLeadingJunk) {
    t = t.replace(/^[\s,;:]+/, "");
    t = t.replace(/^(?:[IVXL]+e si\u00e8cle)\s*,\s*(?=\p{Lu})/u, "");
  }
  if (field === "etymology") t = t.replace(GLUED, "$1 ");
  t = t.replace(/\s{2,}/g, " ").trim();
  if (removedNote && t.replace(/[\s.,;:\u2026#]/g, "").length < 3) return "";
  if (t.length < 3 || (original.length >= 3 && t.length < original.length * 0.5 && !removedNote)) return original;
  return t;
}

const KEYS = ["d", "etymology", "t", "s", "gram", "sens"];
function walk(node, onString) {
  if (Array.isArray(node)) { for (const x of node) walk(x, onString); return; }
  if (node && typeof node === "object") {
    for (const key of Object.keys(node)) {
      const value = node[key];
      if (typeof value === "string" && KEYS.includes(key)) node[key] = onString(value, key);
      else walk(value, onString);
    }
  }
}

// Removes emptied senses, examples, notes and groups. Returns false when the entry has nothing left.
function prune(entry) {
  for (const g of entry.groups || []) {
    for (const s of g.senses || []) {
      if (Array.isArray(s.ex)) {
        for (const x of s.ex) if (x && x.s === "") delete x.s;
        s.ex = s.ex.filter(x => x && x.t);
        if (!s.ex.length) delete s.ex;
      }
    }
    g.senses = (g.senses || []).filter(s => s.d);
    if (g.etymology === "") delete g.etymology;
  }
  entry.groups = (entry.groups || []).filter(g => g.senses.length);
  return entry.groups.length > 0;
}

function processLayer(dir, stats) {
  const removed = new Set();
  for (const name of fs.readdirSync(dir).filter(n => /^[a-z_]\.json$/.test(n))) {
    const file = path.join(dir, name);
    const raw = fs.readFileSync(file, "utf8");
    const data = JSON.parse(raw);
    if (JSON.stringify(data) !== raw.trimEnd()) { console.error("UNEXPECTED FORMAT (not compact JSON): " + file); process.exit(1); }
    for (const word of Object.keys(data)) {
      stats.entries++;
      let changed = false;
      walk(data[word], (s, key) => { const r = polish(s, key); if (r !== s) { changed = true; stats.changedStrings++; } return r; });
      if (!prune(data[word])) { delete data[word]; removed.add(word); stats.removedEntries++; changed = true; }
      if (changed) stats.changedEntries++;
    }
    fs.writeFileSync(file, JSON.stringify(data) + (raw.endsWith("\n") ? "\n" : ""));
  }
  return removed;
}

function stampMeta(dir) {
  const metaFile = path.join(dir, "meta.json");
  if (!fs.existsSync(metaFile)) return;
  const raw = fs.readFileSync(metaFile, "utf8");
  const meta = JSON.parse(raw);
  meta.textPolish = 2;
  fs.writeFileSync(metaFile, JSON.stringify(meta) + (raw.endsWith("\n") ? "\n" : ""));
}

if (import.meta.url === "file://" + process.argv[1]) {
  const root = process.argv[2] || "data/dictionary";
  const out = {};
  for (const layer of ["ext", "fr"]) {
    const dir = path.join(root, layer);
    if (!fs.existsSync(dir)) continue;
    const stats = { entries: 0, changedEntries: 0, changedStrings: 0, removedEntries: 0 };
    const removed = processLayer(dir, stats);
    stampMeta(dir);
    out[layer] = stats;
    if (layer === "ext" && removed.size) {
      const fdir = path.join(root, "forms");
      let droppedForms = 0;
      for (const name of fs.readdirSync(fdir).filter(n => /^[a-z_]\.json$/.test(n))) {
        const file = path.join(fdir, name);
        const raw = fs.readFileSync(file, "utf8");
        const data = JSON.parse(raw);
        let changed = false;
        for (const form of Object.keys(data)) {
          const v = data[form];
          if (Array.isArray(v)) {
            const keep = v.filter(l => !removed.has(l));
            if (keep.length !== v.length) { changed = true; if (keep.length) data[form] = keep; else { delete data[form]; droppedForms++; } }
          } else if (removed.has(v)) { delete data[form]; changed = true; droppedForms++; }
        }
        if (changed) fs.writeFileSync(file, JSON.stringify(data) + (raw.endsWith("\n") ? "\n" : ""));
      }
      out.formsDropped = droppedForms;
    }
  }
  console.log("POLISHED " + JSON.stringify(out));
}
