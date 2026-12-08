// Builds data/dictionary/practice-fr.json: about 400 frequent words with one short French definition each,
// used by the Word of the day and Quick practice in the Dictionary tab.
// Usage: node tools/dictionary/build-practice.mjs [data/dictionary] [count]
import fs from "node:fs";
import path from "node:path";
const root = process.argv[2] || "data/dictionary";
const COUNT = Number(process.argv[3] || 400);
const common = JSON.parse(fs.readFileSync(path.join(root, "common-3000.json"), "utf8"));
const fr = {};
for (const f of fs.readdirSync(path.join(root, "fr"))) {
  if (!f.endsWith(".json") || f.startsWith("meta")) continue;
  Object.assign(fr, JSON.parse(fs.readFileSync(path.join(root, "fr", f), "utf8")));
}
const POS = new Set(["noun", "verb", "adjective", "adverb"]);
const BAD_START = /^(participe|pluriel|féminin|masculin|variante|forme|synonyme|première|deuxième|troisième|abréviation|sigle|lettre|nom propre|désign|se dit|dériv|dimin|augment|\(|—)/i;
const out = [];
for (const word of Object.keys(common)) {
  if (out.length >= COUNT) break;
  const e = fr[word];
  if (!e || !/^[a-zà-ÿœ-]+$/.test(word) || word.length < 3) continue;
  const g = e.groups?.[0];
  if (!g || !POS.has(g.pos)) continue;
  if ((e.groups || []).some(x => (x.senses || []).some(s => s.sens))) continue; // no vulgar or offensive words
  const sense = (g.senses || []).find(s => !s.sens && s.d && !BAD_START.test(s.d.trim()));
  if (!sense) continue;
  const d = sense.d.trim().replace(/\s+/g, " ");
  const low = d.toLowerCase();
  if (d.length < 15 || d.length > 110 || /[<>{}\[\]]/.test(d)) continue;
  if (low.includes(word.slice(0, Math.max(4, word.length - 2)))) continue; // the definition must not give the word away
  const raw = common[word];
  const en = String(Array.isArray(raw) ? raw[0] : "").split(";")[0].trim().slice(0, 60);
  if (!en) continue;
  // One short example sentence that contains the word exactly (used for the fill-in-the-blank questions).
  const esc = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const hit = new RegExp("(?<![\\p{L}])" + esc + "(?![\\p{L}])", "iu");
  let x = "";
  for (const grp of e.groups || []) for (const s2 of grp.senses || []) {
    if (x || s2.sens) continue;
    for (const ex of s2.ex || []) { const t = String(ex.t || "").trim().replace(/\s+/g, " "); if (t.length >= 18 && t.length <= 110 && hit.test(t) && !/[<>{}\[\]]/.test(t)) { x = t; break; } }
  }
  out.push(x ? { w: word, ipa: e.ipa || "", pos: g.pos, d, en, x } : { w: word, ipa: e.ipa || "", pos: g.pos, d, en });
}
fs.writeFileSync(path.join(root, "practice-fr.json"), JSON.stringify(out));
const byPos = {};
for (const x of out) byPos[x.pos] = (byPos[x.pos] || 0) + 1;
console.log("PRACTICE BUILT: " + JSON.stringify({ words: out.length, withExample: out.filter(x => x.x).length, byPos, bytes: fs.statSync(path.join(root, "practice-fr.json")).size }));
