// Báo tin cho các máy đang mở trang (Worker kho-tin, mã ở tin/worker.js). Chưa có binding TIN hoặc kho-tin lỗi thì bỏ qua, máy tự hỏi như trước.
// Nhóm: "hn1", "hn2", "nx" = dữ liệu các trang; "pack" = đóng thùng. Tất cả dùng chung một Durable Object để không vượt mức giờ chạy của gói free.
const hub = env => env.TIN.get(env.TIN.idFromName("kho"));

// Trình duyệt không gắn được header vào WebSocket, nên mật khẩu nhóm ("k.") và mã phiên đóng thùng ("t.") đi trong danh sách giao thức, viết dạng hex
export function secret(request, kind) {
  const p = (request.headers.get("sec-websocket-protocol") || "").split(",").map(s => s.trim()).find(s => s.startsWith(kind + "."));
  const h = p ? p.slice(2) : ""; if (!/^([0-9a-f]{2})+$/.test(h)) return "";
  return new TextDecoder().decode(Uint8Array.from(h.match(/../g), x => parseInt(x, 16)));
}
export async function join(request, env, room) {
  const no = (status, message) => new Response(JSON.stringify({ error: { code: "no_live", message } }), { status, headers: { "content-type": "application/json; charset=utf-8" } });
  if (request.headers.get("upgrade") !== "websocket") return no(426, "Chỉ nhận WebSocket");
  const from = request.headers.get("origin"); if (from && new URL(from).host !== new URL(request.url).host) return no(403, "Không nhận từ trang khác");
  if (!env.TIN) return no(501, "Chưa bật báo tin");
  return hub(env).fetch("https://tin/?nhom=" + room, { headers: { upgrade: "websocket" } });
}
export async function tell(env, room, msg) {
  if (!env.TIN) return;
  try { await hub(env).fetch("https://tin/?nhom=" + room, { method: "POST", body: JSON.stringify(msg) }); } catch {}   // báo hỏng thì máy tự hỏi lại sau, không làm hỏng việc ghi
}
