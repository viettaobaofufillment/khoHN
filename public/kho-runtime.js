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

  /* ---------- Kho dữ liệu kiểu Firestore ----------
     Mỗi chỗ đang theo dõi nhớ phiên bản (v) của dữ liệu nó có. Máy khác ghi thì máy chủ báo xuống kèm nội dung mới (/tin.js), trang tự sửa vào danh sách
     đang có, không tải lại. Tin phải nối nhau từng số một: thiếu số nào thì hỏi máy chủ và chỉ tải lại chỗ nào còn cũ.
     Chưa nối được đường dây thì cứ 4 giây hỏi một lần như trước. */
  const listeners = new Set();
  let seen = null, known = 0, recent = [], held = new Map(), gap = 0, live = null, asked = 0, asking = null;   // seen: đã nhận đủ tin tới số này; known: số mới nhất đã nghe từ máy chủ
  const docSnap = (id, data) => ({ id, exists: data != null, data: () => (data == null ? undefined : JSON.parse(JSON.stringify(data))), metadata: { hasPendingWrites: false } });
  const querySnap = docs => {
    const ds = docs.map(d => docSnap(d.id, d.data));
    return { docs: ds, size: ds.length, empty: !ds.length, forEach: fn => ds.forEach(fn), metadata: { hasPendingWrites: false } };
  };
  const CMP = { "==": (a, b) => a === b, "!=": (a, b) => a !== b, ">=": (a, b) => a >= b, "<=": (a, b) => a <= b, ">": (a, b) => a > b, "<": (a, b) => a < b };
  // dòng có hợp điều kiện lọc không, giống câu lệnh trên máy chủ; null = không chắc, phải tải lại
  const fits = (d, w) => { let ok = true; for (const [f, op, v] of w) { const x = d[f]; if (x == null) { ok = false; continue; } if (typeof x !== typeof v || !/^(string|number)$/.test(typeof x)) return null; if (!CMP[op](x, v)) ok = false; } return ok; };
  // áp một tin vào chỗ đang theo dõi; false = phải tải lại
  function patch(l, m) {
    if (l.raw === undefined) return false;
    if (l.id !== undefined) { if (l.id !== m.id) return true; if (m.big) return false; l.raw = m.d; return true; }
    if (m.big) return false;
    const ok = m.d == null ? false : fits(m.d, l.w); if (ok === null) return false;
    const i = l.raw.findIndex(d => d.id === m.id); if (!ok && i < 0) return true;
    const a = l.raw.filter(d => d.id !== m.id); if (ok) { const k = a.findIndex(d => d.id > m.id); a.splice(k < 0 ? a.length : k, 0, { id: m.id, data: m.d }); }
    l.raw = a; return true;
  }
  const show = l => { const s = JSON.stringify(l.raw); if (s === l.last || !listeners.has(l)) return; l.last = s; try { l.cb(l.wrap(l.raw)); } catch (e) { console.error(e); } };
  function apply(m) {
    seen = m.v; known = Math.max(known, m.v); recent.push(m); if (recent.length > 200) recent.shift();
    for (const l of [...listeners]) { if (l.v >= m.v || l.busy) continue; if (l.v < m.v - 1) { l.run(); continue; } if (l.col !== m.c) { l.v = m.v; continue; } if (patch(l, m)) { l.v = m.v; show(l); } else l.run(); }
  }
  function got(m) {   // nhận một tin: đúng số kế tiếp thì áp luôn, nhảy số thì chờ một chút cho tin ở giữa tới rồi mới hỏi
    if (!m || !m.c || seen != null && m.v <= seen) return;
    held.set(m.v, m); if (seen == null) return; while (held.has(seen + 1)) { const x = held.get(seen + 1); held.delete(seen + 1); apply(x); }
    for (const v of held.keys()) if (v <= seen) held.delete(v);
    clearTimeout(gap); if (held.size) live?.on ? gap = setTimeout(sync, 1200) : sync();
  }
  // hỏi máy chủ số mới nhất, chỗ nào cũ hơn thì tải lại
  function sync() {
    return asking = asking || (async () => {
      try { asked = Date.now(); const { v } = await api("version"); known = Math.max(known, v); if (seen == null || v > seen) seen = v;
        for (const k of held.keys()) if (k <= seen) held.delete(k);
        await Promise.all([...listeners].filter(l => l.v < v && !l.busy).map(l => l.run())); } catch { asking = null; return; }   // mất mạng: lượt sau hỏi lại
      asking = null; if (held.size) { const a = [...held.values()].sort((x, y) => x.v - y.v); held.clear(); a.forEach(got); }
    })();
  }
  function wrote(r, m) { if (!r || r.v == null) return sync(); setTimeout(() => { if (seen == null) seen = r.v - 1; got({ ...m, v: r.v }); }, 0); }   // máy mình vừa ghi: sửa ngay tại chỗ
  function listen(fetcher, wrap, cb, errCb, what) {
    const l = { v: -1, raw: undefined, last: null, busy: null, wrap, cb, ...what, run: () => l.busy = l.busy || (async () => {
      try {
        const at = known, r = await fetcher(); l.raw = r.raw; l.v = r.v ?? at; known = Math.max(known, l.v); let old = false;
        // tin tới trong lúc đang tải: áp thêm những tin mới hơn bản vừa tải
        for (const m of recent) if (m.v > l.v) { if (m.v !== l.v + 1 || (m.c === l.col && !patch(l, m))) { old = true; break; } l.v = m.v; }
        if (seen != null && l.v < seen) old = true;
        l.busy = null; show(l); if (old && l.tries++ < 3) return l.run(); l.tries = 0;
      } catch (e) { l.busy = null; if (errCb) errCb(e); }
    })(), tries: 0 };
    listeners.add(l); l.run();
    return () => listeners.delete(l);
  }
  setInterval(() => { if (!document.hidden && listeners.size && Date.now() - asked >= (live?.on ? 120000 : POLL_MS - 100)) sync(); }, POLL_MS);   // đang nối thì 2 phút mới hỏi lại một lần cho chắc
  document.addEventListener("visibilitychange", () => { if (!document.hidden && listeners.size) sync(); });
  keyReady.then(() => { if (SITE && window.KhoTin) live = window.KhoTin(SITE + "/live", () => window.KhoTin.code("k", key || "-"), got, sync); });

  const enc = encodeURIComponent;
  class DocRef {
    constructor(col, id) { this.col = col; this.id = id; this.path = `db/${enc(col)}/${enc(id)}`; }
    async _raw() { const r = await api(this.path); return { v: r.v, raw: r.exists ? r.data : null }; }
    async get() { return docSnap(this.id, (await this._raw()).raw); }
    async _write(method, data) { const r = await api(this.path, { method, body: data && JSON.stringify(data) }); return r; }
    async set(data) { const s = JSON.parse(JSON.stringify(data)); wrote(await this._write("PUT", data), { c: this.col, id: this.id, d: s }); }
    async update(data) { const r = await this._write("PATCH", data); wrote(r, { c: this.col, id: this.id, ...(r.data ? { d: r.data } : { big: 1 }) }); }   // máy chủ trả bản đã ghép
    async delete() { wrote(await this._write("DELETE"), { c: this.col, id: this.id, d: null }); }
    onSnapshot(cb, err) { return listen(() => this._raw(), d => docSnap(this.id, d), cb, err, { col: this.col, id: this.id }); }
  }
  class Query {
    constructor(col, where = []) { this.col = col; this.w = where; }
    where(f, op, v) { return new Query(this.col, [...this.w, [f, op, v]]); }
    async _raw() { const r = await api(`db/${enc(this.col)}?w=${enc(JSON.stringify(this.w))}`); return { v: r.v, raw: r.docs }; }
    async get() { return querySnap((await this._raw()).raw); }
    onSnapshot(cb, err) { return listen(() => this._raw(), querySnap, cb, err, { col: this.col, w: this.w }); }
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
