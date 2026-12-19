// Slide sharing for the classroom: images are shrunk in the browser, stored privately, and shown on the stage.
// Works on every phone because it needs no screen capture.
const cache = new Map();
const E = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const slideHtml = (host) => '<div class="rm-slide" style="display:none"><img alt="Slide"><div class="rm-sctl">' + (host ? '<button class="rm-sb" data-rm="sl-prev" aria-label="Previous slide">&#8249;</button>' : "") + '<span class="rm-pg"></span>' + (host ? '<button class="rm-sb" data-rm="sl-next" aria-label="Next slide">&#8250;</button>' : "") + '</div><button class="rm-sb rm-fs" data-rm="fs" aria-label="Full screen">&#9974;</button></div>';

async function blobUrl(path) {
  if (cache.has(path)) return cache.get(path);
  await refreshTok();
  const r = await fetch(SBURL + "/storage/v1/object/authenticated/class-slides/" + path.split("/").map(encodeURIComponent).join("/"), { headers: { apikey: SBKEY, Authorization: "Bearer " + (AUTH ? AUTH.access_token : SBKEY) } });
  if (!r.ok) throw new Error("Could not load the slide.");
  const u = URL.createObjectURL(await r.blob());
  cache.set(path, u); return u;
}
// Show the lecturer's current slide on a stage element (students and the lecturer).
export async function show(stage, ses) {
  if (!stage) return;
  const box = stage.querySelector(".rm-slide"); if (!box) return;
  const list = Array.isArray(ses.slides) ? ses.slides : [], i = ses.slide_index;
  if (ses.status !== "live" || i < 0 || !list[i]) { box.style.display = "none"; stage.classList.remove("slideon"); return; }
  const key = list[i];
  if (box.dataset.k !== key) {
    box.dataset.k = key;
    try { box.querySelector("img").src = await blobUrl(key); } catch (_) { box.dataset.k = ""; return; }
  }
  box.querySelector(".rm-pg").textContent = (i + 1) + " / " + list.length;
  box.style.display = "block"; stage.classList.add("slideon");
}
function shrink(file) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), im = new Image();
    im.onload = () => {
      const k = Math.min(1, 1280 / Math.max(im.width, im.height)), w = Math.max(1, Math.round(im.width * k)), h = Math.max(1, Math.round(im.height * k));
      const c = document.createElement("canvas"); c.width = w; c.height = h;
      const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, w, h); x.drawImage(im, 0, 0, w, h);
      URL.revokeObjectURL(url);
      c.toBlob((b) => (b ? res(b) : rej(new Error("Could not read that picture."))), "image/jpeg", 0.8);
    };
    im.onerror = () => { URL.revokeObjectURL(url); rej(new Error("Could not read that picture.")); };
    im.src = url;
  });
}
const patch = (sid, body) => api("/rest/v1/class_sessions?id=eq." + sid, { m: "PATCH", h: { Prefer: "return=minimal" }, body });
// Lecturer: add pictures to the end of the slide list.
export async function add(sid, files, current, onProgress) {
  const list = (current || []).slice(), room = 60 - list.length;
  const picks = Array.from(files).filter((f) => /^image\//.test(f.type)).slice(0, Math.max(0, room));
  if (!picks.length) throw new Error(room <= 0 ? "A lecture can hold up to 60 slides." : "Choose picture files (JPG or PNG).");
  let n = 0;
  for (const f of picks) {
    const blob = await shrink(f), path = sid + "/" + Date.now().toString(36) + "-" + n + ".jpg";
    await refreshTok();
    const r = await fetch(SBURL + "/storage/v1/object/class-slides/" + path, { method: "POST", headers: { apikey: SBKEY, Authorization: "Bearer " + (AUTH ? AUTH.access_token : SBKEY), "Content-Type": "image/jpeg" }, body: blob });
    if (!r.ok) throw new Error("Could not upload a slide. Please try again.");
    list.push(path); n++; if (onProgress) onProgress(n, picks.length);
  }
  await patch(sid, { slides: list, slide_index: current && current.length ? undefined : 0 });
  return list;
}
export const go = (sid, index) => patch(sid, { slide_index: index });
export async function clear(sid, list) {
  await patch(sid, { slides: [], slide_index: -1 });
  try { await api("/storage/v1/object/class-slides", { m: "DELETE", body: { prefixes: list } }); } catch (_) {}
}
export const panelHtml = () => '<div class="rm-card" id="rmSlideCard"><b>Slides</b><div id="rmSlideInfo" class="rm-muted">No slides yet. Add pictures of your slides or notes.</div><div id="rmThumbs" class="rm-thumbs"></div>' +
  '<div class="rm-ctl2row"><label class="rm-btn" style="display:inline-block;text-align:center;cursor:pointer">Add slide pictures<input id="rmSlideFile" type="file" accept="image/*" multiple style="display:none"></label></div>' +
  '<div class="rm-ctl2row"><button class="rm-btn ghost" data-rm="sl-prev">Previous</button><button class="rm-btn" data-rm="sl-next">Next</button><button class="rm-btn ghost" data-rm="sl-hide">Hide</button><button class="rm-btn ghost" data-rm="sl-clear">Remove all</button></div></div>';
export function paintInfo(ses) {
  const el = document.getElementById("rmSlideInfo"); if (!el) return;
  const n = (ses.slides || []).length;
  el.textContent = !n ? "No slides yet. Add pictures of your slides or notes." : ses.slide_index < 0 ? n + " slides ready. Press Next to show them to the class." : "Showing slide " + (ses.slide_index + 1) + " of " + n + ".";
}

const tk = {};
export async function paintThumbs(ses) {
  for (const id of ["rmThumbs", "mbThumbs"]) {
    const box = document.getElementById(id); if (!box) continue;
    const list = ses.slides || [], key = list.join("|") + "#" + ses.slide_index;
    if (box.dataset.sk === key) continue; box.dataset.sk = key;
    box.querySelectorAll(".rm-th").forEach((b) => b.classList.toggle("on", Number(b.dataset.i) === ses.slide_index));
    if (box.dataset.k === list.join("|")) continue;
    box.dataset.k = list.join("|"); box.innerHTML = "";
    for (let i = 0; i < list.length; i++) {
      const b = document.createElement("button"); b.className = "rm-th" + (i === ses.slide_index ? " on" : ""); b.dataset.rm = "sl-go"; b.dataset.i = i; b.innerHTML = "<img alt=''><span>" + (i + 1) + "</span>";
      box.appendChild(b);
      blobUrl(list[i]).then((u) => { b.querySelector("img").src = u; }).catch(() => {});
    }
  }
}
