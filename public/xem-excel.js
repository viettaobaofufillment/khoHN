/* Xem file Excel ngay trên web trước khi tải: XEM(tên file, các sheet, ô báo trạng thái). Sheet viết giống KhoExport.save, bấm tải thì gọi KhoExport.save với đúng dữ liệu đang xem.
   Sheet có one = { name, file } thì có thêm nút tải riêng trang đó. at: trang mở đầu tiên. */
window.XEM = (filename, sheets, stEl, at = 0) => {
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;" }[c])), nf = n => n.toLocaleString("vi-VN"), STEP = 500; let k = sheets[at] ? at : 0, max = STEP;
  document.getElementById("xemX")?.remove(); const o = document.createElement("div"), back = document.activeElement; o.id = "xemX"; o.className = "xemx";
  o.innerHTML = `<div class="card" role="dialog" aria-modal="true" aria-labelledby="xemT"><div class="row"><h2 id="xemT" style="overflow-wrap:anywhere">${esc(filename)}</h2><span class="spacer"></span><button class="btn primary" id="xemO" hidden></button><button class="btn primary" id="xemG">⬇ Tải file Excel</button><button class="btn" id="xemC">Đóng</button></div>
    <div class="dtseg" role="tablist" id="xemS"></div><div class="xemw" id="xemB" tabindex="0"></div><div class="status" id="xemM" role="status"></div></div>`;
  const q = i => o.querySelector("#" + i), close = () => { o.remove(); document.removeEventListener("keydown", onKey); back?.focus?.(); }, onKey = e => { if (e.key === "Escape") close(); };
  const paint = () => { const s = sheets[k], L = s.layout || {}, w = L.width || Math.max(...s.rows.map(r => r.length)), one = new Set([...(L.title || []), ...(L.sub || [])]), span = new Map(); let band = 0;
    for (const { s:p, e } of s.merges || []) if (p.c === e.c) for (let y = p.r; y <= e.r; y++) span.set(y + "," + p.c, y === p.r ? e.r - p.r + 1 : 0);   // ô gộp theo cột
    q("xemS").innerHTML = sheets.map((x, i) => `<button class="btn sm" role="tab" aria-selected="${i === k}" data-i="${i}">${esc(x.name)}</button>`).join("");
    q("xemO").hidden = !s.one; if (s.one) q("xemO").textContent = "⬇ Tải riêng " + s.one.name; q("xemG").textContent = s.one ? "Tải cả file" : "⬇ Tải file Excel"; q("xemG").classList.toggle("primary", !s.one); q("xemT").textContent = s.one ? s.one.file : filename;
    if (s.merges) for (const [k0, n] of [...span]) { const [y, x] = k0.split(",").map(Number); if (n && y < max && y + n > max) max = y + n; }   // không cắt ngang một ô gộp
    q("xemB").innerHTML = `<table><tbody>${s.rows.slice(0, max).map((r, y) => { const c = (L.title || []).includes(y) ? "t" : (L.head || []).includes(y) ? "h" : (L.total || []).includes(y) ? "s" : "";
      if (!c && L.group && (!y || r[0] !== s.rows[y - 1][0])) band++; return `<tr class="${c || (L.group && band % 2 ? "g" : "")}">${one.has(y) ? `<td colspan="${w}">${esc(r[0])}</td>` : Array.from({ length:w }, (_, x) => { const v = r[x], g = c ? null : span.get(y + "," + x); if (g === 0) return ""; return `<${c === "h" ? "th" : "td"}${typeof v === "number" ? ' class="r"' : ""}${g ? ` rowspan="${Math.min(g, s.rows.length - y, max - y)}" style="vertical-align:middle"` : ""}>${typeof v === "number" ? nf(v) : esc(v)}</${c === "h" ? "th" : "td"}>`; }).join("")}</tr>`; }).join("")}</tbody></table>${s.rows.length > max ? `<button class="btn sm" id="xemN" style="margin:10px">Xem thêm, còn ${nf(s.rows.length - max)} dòng</button>` : ""}`;
    for (const b of q("xemS").children) b.onclick = () => { k = +b.dataset.i; max = STEP; paint(); q("xemB").scrollTop = 0; };
    const n = q("xemN"); if (n) n.onclick = () => { max += STEP; paint(); }; };
  q("xemC").onclick = close; o.onclick = e => { if (e.target === o) close(); }; const get = async (f, l, b) => { await window.KhoExport.save(f, l, q("xemM"), b); if (stEl){ stEl.textContent = q("xemM").textContent; stEl.className = q("xemM").className; } };
  q("xemG").onclick = () => get(filename, sheets, q("xemG")); q("xemO").onclick = () => get(sheets[k].one.file, [sheets[k]], q("xemO"));
  document.addEventListener("keydown", onKey); document.body.appendChild(o); paint(); q(sheets[k].one ? "xemO" : "xemG").focus();
};
