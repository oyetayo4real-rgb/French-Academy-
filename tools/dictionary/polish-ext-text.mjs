// Stage E2 text polish: fixes spacing and punctuation slips in the extended dictionary layer.
// Usage: node tools/dictionary/polish-ext-text.mjs data/dictionary
import fs from "node:fs";
import path from "node:path";

const GLUED = /^(Mot|Terme|D\u00e9nominal|Probablement|Substantif|Diminutif|Calque|Locution|Univerbation|Ancien|Soit|Verbe|Nom|Adjectif|Adverbe)(?=(d\u00e9riv\u00e9|compos\u00e9|issu|emprunt\u00e9))/;

export function polish(input, field) {
  const original = String(input);
  let t = original;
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
  if (t.length < 3 || (original.length >= 3 && t.length < original.length * 0.5)) return original;
  return t;
}

function walk(node, onString) {
  if (Array.isArray(node)) { for (const x of node) walk(x, onString); return; }
  if (node && typeof node === "object") {
    for (const key of Object.keys(node)) {
      const value = node[key];
      if (typeof value === "string" && ["d", "etymology", "t", "s", "gram", "sens"].includes(key)) node[key] = onString(value, key);
      else walk(value, onString);
    }
  }
}

if (import.meta.url === "file://" + process.argv[1]) {
  const root = process.argv[2] || "data/dictionary";
  const dir = path.join(root, "ext");
  let files = 0, changedStrings = 0, changedEntries = 0, total = 0;
  for (const name of fs.readdirSync(dir).filter(n => /^[a-z_]\.json$/.test(n))) {
    const file = path.join(dir, name);
    const raw = fs.readFileSync(file, "utf8");
    const data = JSON.parse(raw);
    if (JSON.stringify(data) !== raw.trimEnd()) { console.error("UNEXPECTED FORMAT (not compact JSON): " + file); process.exit(1); }
    for (const word of Object.keys(data)) {
      total++;
      let changed = false;
      walk(data[word], (s, key) => { const r = polish(s, key); if (r !== s) { changed = true; changedStrings++; } return r; });
      if (changed) changedEntries++;
    }
    fs.writeFileSync(file, JSON.stringify(data) + (raw.endsWith("\n") ? "\n" : ""));
    files++;
  }
  const metaFile = path.join(dir, "meta.json");
  const meta = JSON.parse(fs.readFileSync(metaFile, "utf8"));
  meta.textPolish = 1;
  fs.writeFileSync(metaFile, JSON.stringify(meta) + "\n");
  console.log("POLISHED " + JSON.stringify({ files, entries: total, changedEntries, changedStrings }));
}
