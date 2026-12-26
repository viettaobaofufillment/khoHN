// Đường dây báo tin của Kho HN: mỗi máy đang mở trang nối vào đây một lần (WebSocket), có thay đổi thì trang chủ gửi tin qua đây xuống mọi máy cùng nhóm.
// Không lưu dữ liệu, chỉ chuyển tin. Chỉ gọi được từ khohn.pages.dev qua binding TIN (lib/tin.js), không có địa chỉ riêng ngoài Internet.
// Pages không tự chứa được Durable Object nên phần này là một Worker riêng tên "kho-tin". Đăng lại: xem tin/wrangler.toml.
import { DurableObject } from "cloudflare:workers";

export class Tin extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("p", "p"));   // máy hỏi thăm đường dây: trả lời mà không phải thức dậy
  }
  async fetch(request) {
    const room = new URL(request.url).searchParams.get("nhom") || "";
    if (request.headers.get("upgrade") === "websocket") {
      const [out, inn] = Object.values(new WebSocketPair());
      this.ctx.acceptWebSocket(inn, [room]);   // ngủ được mà không rớt đường dây
      return new Response(null, { status: 101, webSocket: out, headers: { "sec-websocket-protocol": "kho" } });
    }
    const msg = await request.text(); let n = 0;
    for (const ws of this.ctx.getWebSockets(room)) try { ws.send(msg); n++; } catch {}
    return new Response(String(n));
  }
  webSocketMessage() {}
  webSocketClose(ws) { try { ws.close(); } catch {} }
  webSocketError() {}
}
export default { fetch: () => new Response("Không có gì ở đây", { status: 404 }) };
