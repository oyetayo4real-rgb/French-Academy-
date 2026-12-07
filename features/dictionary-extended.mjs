// Stage E1: lookup for words beyond the first 3,000 and for inflected forms (chevaux -> cheval).
// It only runs when the normal lookup found nothing, so existing behaviour is unchanged.
import { renderFrenchHtml, shardLetter } from "./dictionary-rich-view.mjs";

const BASE = new URL("../data/dictionary/", import.meta.url);
const cache = new Map();
const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
const fold = value => String(value || "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\u0153/g, "oe").replace(/\u00e6/g, "ae");
// oeil / \u0153il: try both spellings
const variants = key => [...new Set([key, key.replace(/\u0153/g, "oe").replace(/\u00e6/g, "ae"), key.replace(/oe/, "\u0153"), key.replace(/ae/, "\u00e6")])];
async function findAny(layer, key, fetchImpl) {
  for (const v of variants(key)) { const hit = await find(layer, v, fetchImpl); if (hit) return hit; }
  return null;
}

async function loadShard(layer, letter, fetchImpl) {
  const id = layer + "/" + letter;
  if (!cache.has(id)) {
    cache.set(id, fetchImpl(new URL(layer + "/" + letter + ".json", BASE).href).then(res => {
      if (res.status === 404) return {};
      if (!res.ok) throw new Error(id + " HTTP " + res.status);
      return res.json();
    }).catch(error => { cache.delete(id); throw error; }));
  }
  return cache.get(id);
}

async function find(layer, key, fetchImpl) {
  const shard = await loadShard(layer, shardLetter(key), fetchImpl);
  if (Object.hasOwn(shard, key)) return { key, value: shard[key], folded: false };
  const wanted = fold(key);
  for (const name of Object.keys(shard)) if (fold(name) === wanted) return { key: name, value: shard[name], folded: true };
  return null;
}

// Short hand-written entries for common phrases (data/dictionary/phrases-fr.json).
async function findPhrase(key, fetchImpl) {
  if (!key.includes(" ") && !key.includes("'") && !key.includes("-")) return null;
  try {
    if (!cache.has("phrases")) {
      cache.set("phrases", fetchImpl(new URL("phrases-fr.json", BASE).href).then(res => {
        if (!res.ok) return {};
        return res.json();
      }).catch(() => { cache.delete("phrases"); return {}; }));
    }
    const all = await cache.get("phrases");
    if (Object.hasOwn(all, key)) return { key, value: all[key] };
    const wanted = fold(key);
    for (const name of Object.keys(all)) if (fold(name) === wanted) return { key: name, value: all[name] };
  } catch { /* fall through to the normal lookup */ }
  return null;
}

// Returns null (nothing found), { kind: "entry", word, entry } or { kind: "form", form, lemmas: [{ lemma, core?, entry? }] }.
export async function lookupExtended(query, { fetchImpl = globalThis.fetch, coreLookup = () => null } = {}) {
  const key = String(query || "").trim().normalize("NFC").toLocaleLowerCase("fr").replace(/\u2019/g, "'").replace(/\s+/g, " ");
  if (!key || key.length > 40 || !/^[\p{L}]+(?:[-' ][\p{L}]+)*$/u.test(key) || typeof fetchImpl !== "function") return null;
  const phrase = await findPhrase(key, fetchImpl);
  if (phrase) return { kind: "entry", word: phrase.key, entry: phrase.value };
  const direct = await findAny("ext", key, fetchImpl);
  if (direct) return { kind: "entry", word: direct.key, entry: direct.value };
  const viaForm = await findAny("forms", key, fetchImpl);
  if (!viaForm) return null;
  const lemmas = [];
  for (const lemma of [].concat(viaForm.value).slice(0, 3)) {
    const core = coreLookup(lemma);
    if (core) { lemmas.push({ lemma, core }); continue; }
    const hit = await find("ext", lemma, fetchImpl).catch(() => null);
    if (hit) lemmas.push({ lemma, entry: hit.value });
  }
  return lemmas.length ? { kind: "form", form: viaForm.key, lemmas } : null;
}

const note = (form, lemmas) => '<p class="fi-note" lang="fr"><b>' + escapeHtml(form) + "</b> est une forme de " + lemmas.map(l => "<b>" + escapeHtml(l) + "</b>").join(" ou ") + ".</p>";
const entryBlock = (word, entry, showSensitive) =>
  '<section class="fi-imported-entry"><h3>' + escapeHtml(word) + '</h3><p class="fi-muted" lang="fr">Dictionnaire \u00e9tendu \u00b7 entr\u00e9e abr\u00e9g\u00e9e</p>' + renderFrenchHtml(word, entry, { showSensitive }) + "</section>";

export function renderExtendedHtml(result, { renderCore, showSensitive = false } = {}) {
  if (!result) return "";
  if (result.kind === "entry") return '<div class="fi-answer fi-imported-dictionary fi-extended">' + entryBlock(result.word, result.entry, showSensitive) + "</div>";
  const names = result.lemmas.map(l => l.lemma);
  const blocks = result.lemmas.map(l => l.core && renderCore ? renderCore(l.core) : entryBlock(l.lemma, l.entry, showSensitive)).join("");
  return '<div class="fi-answer fi-imported-dictionary fi-extended">' + note(result.form, names) + blocks + "</div>";
}

// Replaces the "no entry" message with the extended result when one exists. Safe against late answers.
export async function attachExtendedLookup(container, query, { coreLookup, renderCore, afterRender, fetchImpl = globalThis.fetch } = {}) {
  try {
    if (!container) return null;
    const marker = container.firstElementChild;
    const result = await lookupExtended(query, { fetchImpl, coreLookup });
    if (!result || container.firstElementChild !== marker) return null;
    let showSensitive = false;
    const paint = () => {
      container.innerHTML = renderExtendedHtml(result, { renderCore, showSensitive });
      const root = container.firstElementChild;
      root?.addEventListener("change", event => {
        if (event.target?.hasAttribute?.("data-firich-sensitive") && !event.target.closest(".fi-rich-host")) { showSensitive = event.target.checked; paint(); }
      });
      if (typeof afterRender === "function") afterRender(result, container);
    };
    paint();
    return result;
  } catch { return null; /* the original "no entry" message stays */ }
}

// French-first card for the hand-written built-in words (demain, manger...). The English help stays below the French entry.
// Runs after the built-in card is shown; if no French entry exists the built-in card is left as it is.
export async function attachBuiltinFrench(container, query, { englishHtml = "", fetchImpl = globalThis.fetch } = {}) {
  try {
    if (!container) return null;
    const marker = container.firstElementChild;
    const result = await lookupExtended(query, { fetchImpl, coreLookup: () => null });
    if (!result || container.firstElementChild !== marker) return null;
    let showSensitive = false;
    const english = englishHtml ? '<section class="fi-english-help"><h4 lang="en">In English</h4>' + englishHtml + "</section>" : "";
    const paint = () => {
      container.innerHTML = renderExtendedHtml(result, { showSensitive }).replace(/<\/div>$/, english + "</div>");
      container.firstElementChild?.addEventListener("change", event => {
        if (event.target?.hasAttribute?.("data-firich-sensitive") && !event.target.closest(".fi-rich-host")) { showSensitive = event.target.checked; paint(); }
      });
    };
    paint();
    return result;
  } catch { return null; /* the built-in card stays */ }
}
