/* Đọc ảnh phiếu hàng đến ngay trên máy đang mở web, ảnh không gửi đi đâu. Chỉ tải khi có người đưa ảnh vào.
   doc(ảnh) → { rows, cat } nếu là bảng có kẻ ô (mỗi ô đọc riêng, cat = ảnh cắt từng dòng), hoặc { text, ro } (ro: từng chữ kèm độ chắc 0–100). */
(() => {
const SRC = "https://cdn.jsdelivr.net/npm/tesseract.js@7.0.0/dist/tesseract.min.js"; let may = null;
const mo = () => may ??= (async () => {
  if (!window.Tesseract) await new Promise((ok, no) => { const s = document.createElement("script"); s.src = SRC; s.onload = ok; s.onerror = () => { s.remove(); no(new Error("không tải được bộ đọc ảnh, kiểm tra mạng rồi thử lại")); }; document.head.appendChild(s); });
  return Promise.race([Tesseract.createWorker(["eng", "chi_sim"], 1, { errorHandler(){} }), new Promise((_, no) => setTimeout(() => no(new Error("tải bộ đọc ảnh quá lâu, kiểm tra mạng rồi thử lại")), 9e4))]);
})().catch(e => { may = null; throw e instanceof Error ? e : new Error("không mở được bộ đọc ảnh"); });
const ve = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); const x = c.getContext("2d", { willReadFrequently:true }); x.imageSmoothingQuality = "high"; x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); return [c, x]; };

/* Vị trí đường kẻ: cột (hàng) điểm ảnh tối gần suốt chiều dài, dày không quá 6 điểm */
function ke(x, w, h){
  const d = x.getImageData(0, 0, w, h).data, C = new Uint32Array(w), R = new Uint32Array(h);
  for (let j = 0, p = 0; j < h; j++) for (let i = 0; i < w; i++, p += 4) if (d[p] * .3 + d[p + 1] * .59 + d[p + 2] * .11 < 236){ C[i]++; R[j]++; }
  const gom = (A, full) => { const o = []; for (let i = 0; i < A.length; i++) if (A[i] >= full * .8){ let j = i; while (j + 1 < A.length && A[j + 1] >= full * .8) j++; if (j - i < 6) o.push([i, j]); i = j; } return o; };
  const bo = (L, n) => { const o = L.slice(); if (!o.length || o[0][0] > 12) o.unshift([-1, -1]); if (o[o.length - 1][1] < n - 13) o.push([n, n]); return o; };
  const c = gom(C, h); return c.length < 4 ? null : { c:bo(c, w), r:bo(gom(R, w), h) };
}
const o1 = s => String(s).replace(/(?<=[\u3000-\u9fff：（）]) +(?=\S)|(?<=\S) +(?=[\u3000-\u9fff：（）])/g, "").trim();
async function chu(w, c, psm){ await w.setParameters({ tessedit_pageseg_mode:psm, user_defined_dpi:"300" }); return (await w.recognize(c, {}, { text:true, blocks:psm === "3" || psm === "4" })).data; }
/* Một ô: cắt sát chữ, phóng to, chừa lề trắng */
async function o(w, src, x0, y0, x1, y1){
  const W = x1 - x0, H = y1 - y0; if (W < 6 || H < 6) return ""; const [c0, q] = ve(W, H); q.drawImage(src, x0, y0, W, H, 0, 0, W, H); const d = q.getImageData(0, 0, c0.width, c0.height).data;
  let a = 1e9, b = -1, t = 1e9, e = -1; for (let j = 0, p = 0; j < c0.height; j++) for (let i = 0; i < c0.width; i++, p += 4) if (d[p] + d[p + 1] + d[p + 2] < 480){ if (i < a) a = i; if (i > b) b = i; if (j < t) t = j; if (j > e) e = j; }
  if (b < 0) return ""; const w1 = b - a + 1, h1 = e - t + 1, k = h1 < 40 ? Math.min(5, Math.max(3, 42 / h1)) : 3, [c, g] = ve(w1 * k + 48, h1 * k + 48); g.drawImage(c0, a, t, w1, h1, 24, 24, w1 * k, h1 * k);
  let s = o1((await chu(w, c, h1 > 26 ? "6" : "7")).text); if (!s) s = o1((await chu(w, c, "10")).text); return s;
}
async function doc(file, bao = () => {}){
  let bm; try { bm = await createImageBitmap(file, { imageOrientation:"from-image" }); } catch(_){ throw new Error("không mở được ảnh này"); }
  bao("Đang chuẩn bị bộ đọc ảnh, lần đầu tải khoảng 8 MB…"); const w = await mo(); bao("Đang đọc ảnh…");
  const [c, x] = ve(bm.width, bm.height); x.drawImage(bm, 0, 0); const L = bm.width * bm.height < 12e6 ? ke(x, c.width, c.height) : null;
  if (L){ const rows = [], cat = []; for (let r = 0; r + 1 < L.r.length; r++){ const y0 = L.r[r][1] + 1, y1 = L.r[r + 1][0]; if (y1 - y0 < 8) continue; const R = []; for (let i = 0; i + 1 < L.c.length; i++) R.push(await o(w, c, L.c[i][1] + 1, y0, L.c[i + 1][0], y1));
      const n = Math.max(L.c[0][0], 0), [k, g] = ve(c.width - n, y1 - y0); g.drawImage(c, n, y0, k.width, k.height, 0, 0, k.width, k.height); rows.push(R); cat.push(k.toDataURL("image/png")); }
    return { rows, cat }; }
  const z = bm.width < 900 ? 3 : bm.width < 1500 ? 2 : Math.min(1.3, 2600 / Math.max(bm.width, bm.height)), [k, g] = ve(bm.width * z, bm.height * z); g.drawImage(bm, 0, 0, k.width, k.height);
  const D = await chu(w, k, "4"), ro = (D.blocks || []).flatMap(b => b.paragraphs.flatMap(p => p.lines.flatMap(l => l.words.map(t => ({ t:t.text, c:t.confidence }))))); return { text:o1(D.text), ro };
}
window.DOCANH = { doc };
})();
