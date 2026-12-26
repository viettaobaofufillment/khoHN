/* Lớp chuyển đổi: cung cấp window.claude.use("db" | "sample" | "downloads" | "user")
   giống môi trường claude.ai, nhưng dữ liệu lưu trên máy chủ Cloudflare (/api).
   Trang chính không phải sửa logic.
   Tầng lấy từ đường dẫn: /hn2/ → dữ liệu tầng hn2. Ô chọn tầng hiện ở đầu trang (danh sách trong /tang.json). */
(() => {
  const KEY_STORE = "kho-hn-key";
  const POLL_MS = 4000;
  const SITE = (location.pathname.split("/")[1] || "").toLowerCase();
  if (SITE) localStorage.setItem("kho-tang", SITE);
  let key = localStorage.getItem(KEY_STORE) || "";

  const apiErr = async res => {
    let j = null; try { j = await res.json(); } catch {}
    const e = new Error(j?.error?.message || `Lỗi máy chủ (${res.status})`);
    e.code = j?.error?.code || (res.status === 401 ? "permission_denied" : "server_error");
    return e;
  };
  // đường dẫn API của tầng hiện tại (config/login dùng chung)
  async function api(path, opt = {}) {
    const full = /^(config|login)$/.test(path) ? path : SITE + "/" + path;
    const res = await fetch("/api/" + full, { ...opt, headers: { "content-type": "application/json", "x-kho-key": key, ...(opt.headers || {}) } });
    if (res.status === 401) { localStorage.removeItem(KEY_STORE); askKey(true); }
    if (!res.ok) throw await apiErr(res);
    return res.json();
  }

  /* ---------- Mật khẩu nhóm ---------- */
  let keyReady, keyResolve, askOpen = false;
  keyReady = new Promise(r => keyResolve = r);
  function askKey(wrong) {
    if (askOpen) return; askOpen = true;
    const show = () => {
      const ov = document.createElement("div");
      ov.setAttribute("style", "position:fixed;inset:0;z-index:999;background:rgba(10,14,20,.6);display:grid;place-items:center;padding:16px");
      ov.innerHTML = `<form style="background:#fff;color:#18202a;border-radius:12px;padding:20px;max-width:340px;width:100%;display:flex;flex-direction:column;gap:10px;font:14px system-ui,sans-serif">
        <b style="font-size:18px">Lịch công Kho HN</b>
        <label>Mật khẩu nhóm<input type="password" required autocomplete="current-password" style="width:100%;margin-top:4px;padding:8px;border:1px solid #ccc;border-radius:6px;font:inherit"></label>
        <div class="m" style="color:#c2362b;font-size:13px">${wrong ? "Mật khẩu chưa đúng hoặc đã đổi. Nhập lại." : ""}</div>
        <button style="padding:8px;border:0;border-radius:8px;background:#f2b705;font-weight:600;font:inherit;cursor:pointer">Vào trang</button></form>`;
      document.body.appendChild(ov);
      const f = ov.querySelector("form"), inp = ov.querySelector("input"), msg = ov.querySelector(".m");
      inp.focus();
      f.onsubmit = async e => {
        e.preventDefault();
        const res = await fetch("/api/login", { method: "POST", headers: { "x-kho-key": inp.value } });
        if (!res.ok) { msg.textContent = "Sai mật khẩu."; inp.select(); return; }
        key = inp.value; localStorage.setItem(KEY_STORE, key); ov.remove(); askOpen = false;
        if (wrong) location.reload(); else keyResolve();
      };
    };
    document.body ? show() : document.addEventListener("DOMContentLoaded", show);
  }
  const config = fetch("/api/config").then(r => r.json()).catch(() => ({ auth: false, ai: false }));
  config.then(async c => {
    if (!c.auth) return keyResolve();
    if (key) { const r = await fetch("/api/login", { method: "POST", headers: { "x-kho-key": key } }); if (r.ok) return keyResolve(); }
    askKey(false);
  });

  /* ---------- Kho dữ liệu kiểu Firestore ---------- */
  const listeners = new Set();
  let lastVersion = null;
  const docSnap = (id, data) => ({ id, exists: data != null, data: () => (data == null ? undefined : JSON.parse(JSON.stringify(data))), metadata: { hasPendingWrites: false } });
  const querySnap = docs => {
    const ds = docs.map(d => docSnap(d.id, d.data));
    return { docs: ds, size: ds.length, empty: !ds.length, forEach: fn => ds.forEach(fn), metadata: { hasPendingWrites: false } };
  };
  async function refreshAll() { await Promise.all([...listeners].map(l => l.run())); }
  async function afterWrite() { try { lastVersion = (await api("version")).v; } catch {} refreshAll(); }
  function listen(fetcher, wrap, cb, errCb) {
    let last = null;
    const l = { run: async () => {
      try { const raw = await fetcher(); const s = JSON.stringify(raw); if (s === last) return; last = s; cb(wrap(raw)); }
      catch (e) { if (errCb) errCb(e); }
    } };
    listeners.add(l); l.run();
    return () => listeners.delete(l);
  }
  setInterval(async () => {
    if (document.hidden || !listeners.size) return;
    try { const { v } = await api("version"); if (v !== lastVersion) { lastVersion = v; refreshAll(); } } catch {}
  }, POLL_MS);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refreshAll(); });

  const enc = encodeURIComponent;
  class DocRef {
    constructor(col, id) { this.col = col; this.id = id; this.path = `db/${enc(col)}/${enc(id)}`; }
    async _raw() { const r = await api(this.path); return r.exists ? r.data : null; }
    async get() { return docSnap(this.id, await this._raw()); }
    async set(data) { await api(this.path, { method: "PUT", body: JSON.stringify(data) }); afterWrite(); }
    async update(data) { await api(this.path, { method: "PATCH", body: JSON.stringify(data) }); afterWrite(); }
    async delete() { await api(this.path, { method: "DELETE" }); afterWrite(); }
    onSnapshot(cb, err) { return listen(() => this._raw(), d => docSnap(this.id, d), cb, err); }
  }
  class Query {
    constructor(col, where = []) { this.col = col; this.w = where; }
    where(f, op, v) { return new Query(this.col, [...this.w, [f, op, v]]); }
    async _raw() { return (await api(`db/${enc(this.col)}?w=${enc(JSON.stringify(this.w))}`)).docs; }
    async get() { return querySnap(await this._raw()); }
    onSnapshot(cb, err) { return listen(() => this._raw(), querySnap, cb, err); }
  }
  class CollectionRef extends Query {
    doc(id) { return new DocRef(this.col, id ?? Math.random().toString(36).slice(2, 12)); }
    async add(data) { const r = this.doc(); await r.set(data); return r; }
  }
  const db = {
    collection: name => new CollectionRef(name),
    doc: path => { const i = path.indexOf("/"); return new DocRef(path.slice(0, i), path.slice(i + 1)); },
  };

  /* ---------- Đọc ảnh (máy chủ dùng Claude nếu có key, không thì Workers AI miễn phí) ---------- */
  const TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
  async function toB64(file) {
    // thu nhỏ ảnh lớn để gửi nhanh hơn (cạnh dài tối đa 2000px)
    try {
      const bmp = await createImageBitmap(file);
      const s = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
      if (s < 1 || file.size > 3.5e6) {
        const c = document.createElement("canvas"); c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
        c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
        const url = c.toDataURL("image/jpeg", 0.88);
        return { type: "image/jpeg", data: url.split(",")[1] };
      }
    } catch {}
    const buf = new Uint8Array(await file.arrayBuffer()); let bin = "";
    for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    return { type: TYPES.includes(file.type) ? file.type : "image/jpeg", data: btoa(bin) };
  }
  const sample = {
    limits: async () => ({ images: { maxCount: 5, mediaTypes: TYPES } }),
    json: async (prompt, opt = {}) => {
      const images = await Promise.all((opt.images || []).map(toB64));
      if (opt.onText) opt.onText("");
      return (await api("ai", { method: "POST", body: JSON.stringify({ prompt, images }) })).result;
    },
  };

  /* ---------- Tải file ---------- */
  const downloads = {
    save: async ({ filename, data }) => {
      const url = URL.createObjectURL(data instanceof Blob ? data : new Blob([data]));
      const a = document.createElement("a"); a.href = url; a.download = filename || "file";
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
    },
  };

  /* ---------- Ô chọn tầng ---------- */
  function floorPicker() {
    fetch("/tang.json", { cache: "no-store" }).then(r => r.json()).then(cfg => {
      const floors = cfg.floors || [];
      const cur = floors.find(f => f.id === SITE) || { id: SITE, name: SITE.toUpperCase() };
      const css = document.createElement("style");
      css.textContent = `
.kho-fl{max-width:1040px;margin:0 auto 12px;display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;position:relative;z-index:40;font-family:var(--f-body,system-ui,sans-serif)}
.kho-fl .b{display:flex;align-items:center;justify-content:space-between;gap:24px;min-width:200px;padding:7px 14px;border:1px solid var(--line,#d5dbe2);border-radius:99px;font-weight:700!important;background:var(--paper,#fff);color:var(--ink,#18202a);font:500 14px/1.3 inherit;cursor:pointer}
.kho-fl .b:hover,.kho-fl .b[aria-expanded=true]{border-color:var(--today,#2f6fed)}
.kho-fl .b svg{width:14px;height:14px;transition:transform .15s;color:var(--muted,#8a94a1)}
.kho-fl .b[aria-expanded=true] svg{transform:rotate(180deg)}
.kho-fl ul{position:absolute;top:calc(100% + 6px);right:0;min-width:200px;margin:0;padding:6px 0;list-style:none;background:var(--paper,#fff);border-radius:14px;box-shadow:0 8px 28px rgba(45,41,66,.18)}
.kho-fl li{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:8px 14px;font-size:14px;color:var(--ink,#18202a);cursor:pointer}
.kho-fl li:hover,.kho-fl li.f{background:var(--paper-2,#f1f4f7)}
.kho-fl li[aria-selected=true]{color:var(--today,#2f6fed);font-weight:700}
.kho-fl .soc{display:flex;align-items:center;gap:6px;padding:7px 14px;border:1px solid var(--line,#d5dbe2);border-radius:99px;background:var(--paper,#fff);color:var(--ink,#18202a);font:600 14px/1.3 inherit;text-decoration:none}
.kho-fl .soc:hover{border-color:var(--today,#2f6fed)}
.kho-fl li .ck{visibility:hidden}.kho-fl li[aria-selected=true] .ck{visibility:visible}`;
      document.head.appendChild(css);
      const box = document.createElement("div");
      box.className = "kho-fl";
      // Nút mở Seller Operation Center (/soc/: thông báo, chính sách, lịch nghỉ lễ của Shopee và TikTok Shop)
      box.innerHTML = `<a class="soc" href="/soc/" title="Thông báo, chính sách và lịch nghỉ lễ của Shopee, TikTok Shop">📣 Seller Operation Center</a>
        <button type="button" class="b" aria-haspopup="listbox" aria-expanded="false" aria-label="Chọn tầng, đang chọn ${cur.name}">
        <span>${cur.name}</span><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 6l4 4 4-4"/></svg></button>
        <ul role="listbox" hidden>${floors.map(f => `<li role="option" data-id="${f.id}" aria-selected="${f.id === cur.id}"><span>${f.name}</span><span class="ck" aria-hidden="true">✓</span></li>`).join("")}</ul>`;
      document.body.insertBefore(box, document.body.firstChild);
      const btn = box.querySelector(".b"), list = box.querySelector("ul"), items = [...list.children];
      let fi = Math.max(0, items.findIndex(li => li.dataset.id === cur.id));
      const focus = i => { fi = (i + items.length) % items.length; items.forEach((li, k) => li.classList.toggle("f", k === fi)); };
      const open = v => { list.hidden = !v; btn.setAttribute("aria-expanded", v); if (v) focus(fi); };
      const pick = id => { open(false); if (id && id !== cur.id) { localStorage.setItem("kho-tang", id); location.href = "/" + id + "/"; } };
      btn.onclick = () => open(list.hidden);
      list.onclick = e => { const li = e.target.closest("li"); if (li) pick(li.dataset.id); };
      btn.onkeydown = e => {
        if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (list.hidden) open(true); else focus(fi + (e.key === "ArrowDown" ? 1 : -1)); }
        else if (e.key === "Enter" && !list.hidden) { e.preventDefault(); pick(items[fi]?.dataset.id); }
        else if (e.key === "Escape") open(false);
      };
      document.addEventListener("click", e => { if (!box.contains(e.target)) open(false); });
    }).catch(() => {});
  }
  if (SITE) document.body ? floorPicker() : document.addEventListener("DOMContentLoaded", floorPicker);

  const user = { can: () => true };

  window.claude = {
    use: async name => {
      if (name === "downloads") return downloads;
      await keyReady;
      if (name === "db") return db;
      if (name === "user") return user;
      if (name === "sample") return (await config).ai ? sample : null;
      return null;
    },
  };
})();
