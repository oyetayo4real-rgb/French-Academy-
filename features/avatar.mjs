// Profile picture: a 2D face icon (top right of Home) that becomes the user's photo.
// Stored as a small JPEG data URL in the user's synced app state (S.avatar), so no database change is needed.
const FACE = '<svg viewBox="0 0 48 48" width="100%" height="100%" aria-hidden="true"><defs><linearGradient id="faFg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7aa2ff"/><stop offset="1" stop-color="#5a3fd0"/></linearGradient></defs><circle cx="24" cy="24" r="24" fill="url(#faFg)"/><circle cx="24" cy="19" r="8" fill="#fff" opacity=".95"/><path d="M8 42c2-9 8-13 16-13s14 4 16 13a24 24 0 0 1-32 0z" fill="#fff" opacity=".95"/><circle cx="21" cy="18" r="1.3" fill="#3a3fa8"/><circle cx="27" cy="18" r="1.3" fill="#3a3fa8"/><path d="M21 22c1.8 1.6 4.2 1.6 6 0" stroke="#3a3fa8" stroke-width="1.4" fill="none" stroke-linecap="round"/></svg>';
const st = () => { try { return typeof S !== "undefined" ? S : null; } catch (_) { return null; } };
export function getAvatar() { const s = st(); return (s && s.avatar) || ""; }
function persist(v) {
  const s = st(); if (!s) return;
  if (v) s.avatar = v; else delete s.avatar;
  try { if (typeof save === "function") save(); } catch (_) {}
  try { if (typeof syncSoon === "function") syncSoon(); } catch (_) {}
}
export function avatarHtml() { const a = getAvatar(); return a ? '<img alt="Your photo" src="' + a + '" style="width:100%;height:100%;object-fit:cover;border-radius:50%;display:block">' : FACE; }
export function resizeToJpeg(file, size = 256) {
  return new Promise((resolve, reject) => {
    if (!file || !/^image\//.test(file.type)) return reject(new Error("Please choose a picture."));
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      try {
        const side = Math.min(img.naturalWidth, img.naturalHeight), sx = (img.naturalWidth - side) / 2, sy = (img.naturalHeight - side) / 2;
        const c = document.createElement("canvas"); c.width = c.height = size;
        const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, size, size); g.drawImage(img, sx, sy, side, side, 0, 0, size, size);
        URL.revokeObjectURL(url); resolve(c.toDataURL("image/jpeg", 0.82));
      } catch (e) { reject(e); }
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("That picture could not be read.")); };
    img.src = url;
  });
}
export async function setAvatarFromFile(file) { const v = await resizeToJpeg(file); persist(v); apply(); return v; }
export function removeAvatar() { persist(""); apply(); }

function closeSheet() { const n = document.getElementById("faAvSheet"); if (n) n.remove(); }
function openSheet() {
  closeSheet();
  const box = document.createElement("div"); box.id = "faAvSheet";
  box.innerHTML = '<div class="fa-av-back"></div><div class="fa-av-card" role="dialog" aria-label="Profile photo"><div class="fa-av-big">' + avatarHtml() + '</div><b>Your photo</b><div class="mu">Add a passport-style picture. It shows on your profile and syncs to your account.</div>' +
    '<label class="fa-av-btn">📷 Take a photo<input type="file" accept="image/*" capture="user" id="faAvCam" hidden></label>' +
    '<label class="fa-av-btn">🖼️ Choose a picture<input type="file" accept="image/*" id="faAvFile" hidden></label>' +
    (getAvatar() ? '<button class="g" id="faAvRemove">Remove photo</button>' : "") +
    '<button class="g" id="faAvAcct">Open my account</button><button class="g" id="faAvClose">Close</button><div class="err" id="faAvErr"></div></div>';
  document.body.appendChild(box);
  const pick = async (ev) => { const f = ev.target.files && ev.target.files[0]; if (!f) return; try { await setAvatarFromFile(f); openSheet(); } catch (e) { const m = document.getElementById("faAvErr"); if (m) m.textContent = e.message; } };
  box.querySelector("#faAvCam").onchange = pick; box.querySelector("#faAvFile").onchange = pick;
  const rm = box.querySelector("#faAvRemove"); if (rm) rm.onclick = () => { removeAvatar(); openSheet(); };
  box.querySelector("#faAvClose").onclick = closeSheet; box.querySelector(".fa-av-back").onclick = closeSheet;
  box.querySelector("#faAvAcct").onclick = () => { closeSheet(); const b = document.getElementById("tacc"); if (b) b.click(); };
}
export function openAvatarSheet() { openSheet(); }

const CSS = '#faAvSheet{position:fixed;inset:0;z-index:100000;display:flex;align-items:flex-end;justify-content:center}.fa-av-back{position:absolute;inset:0;background:rgba(0,0,0,.55)}.fa-av-card{position:relative;width:min(440px,100%);box-sizing:border-box;background:var(--card,#0e1a3a);color:var(--tx,#fff);border:1px solid var(--glass-bd,rgba(255,255,255,.18));border-radius:22px 22px 0 0;padding:18px 16px calc(18px + env(safe-area-inset-bottom));display:grid;gap:10px;text-align:center}.fa-av-big{width:112px;height:112px;border-radius:50%;margin:0 auto;overflow:hidden;box-shadow:0 0 0 3px rgba(122,162,255,.6)}.fa-av-btn{display:flex;align-items:center;justify-content:center;min-height:46px;border-radius:14px;background:linear-gradient(180deg,#5b8dff,#2457e6);color:#fff;font-weight:600;cursor:pointer}.fh-acc.fa-has-av,.fa-av-acct .fa-av-img{overflow:hidden}.fa-av-acct{display:flex;align-items:center;gap:12px}.fa-av-acct .fa-av-img{width:64px;height:64px;border-radius:50%;flex:none;overflow:hidden;cursor:pointer}';
let queued = false;
export function apply() {
  const h = avatarHtml(), has = !!getAvatar();
  document.querySelectorAll(".fh-acc").forEach((b) => { if (b.dataset.faAv !== (has ? getAvatar().length + "" : "0")) { b.dataset.faAv = has ? getAvatar().length + "" : "0"; b.innerHTML = h; b.classList.toggle("fa-has-av", has); b.setAttribute("aria-label", "Your profile photo"); b.style.padding = "0"; } });
  const app = document.getElementById("app"), h1 = app && app.querySelector("h1");
  if (h1 && h1.textContent.trim() === "Account") {
    let n = document.getElementById("faAvAcct");
    if (!n) { n = document.createElement("div"); n.id = "faAvAcct"; n.className = "card fa-av-acct"; h1.insertAdjacentElement("afterend", n); }
    const key = has ? getAvatar().length + "" : "0";
    if (n.dataset.k !== key) { n.dataset.k = key; n.innerHTML = '<div class="fa-av-img" id="faAvImg">' + h + '</div><div style="flex:1"><b>Profile photo</b><div class="mu">Passport-style picture</div></div><button class="g" id="faAvChange">' + (has ? "Change" : "Add photo") + "</button>"; }
  }
}
function queue() { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; try { apply(); } catch (_) {} }); }
function start() {
  if (document.getElementById("faAvCss")) return;
  const s = document.createElement("style"); s.id = "faAvCss"; s.textContent = CSS; document.head.appendChild(s);
  document.addEventListener("click", (e) => {
    const t = e.target.closest && e.target.closest(".fh-acc,#faAvChange,#faAvImg");
    if (t) { e.preventDefault(); e.stopImmediatePropagation(); openSheet(); }
  }, true);
  new MutationObserver(queue).observe(document.body, { childList: true, subtree: true });
  queue();
}
window.FAAvatar = { get: getAvatar, set: setAvatarFromFile, remove: removeAvatar, open: openSheet, html: avatarHtml };
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
