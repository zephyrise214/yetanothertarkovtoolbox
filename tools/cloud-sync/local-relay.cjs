// local-relay.cjs — 本地模拟云中继（Node ≥ 18，零依赖；协议与 tools/cloud-sync/worker.mjs 相同）
// 用法：node tools/cloud-sync/local-relay.cjs [port=8791]；只用于本机测试，正式多人请部署 worker.mjs 到 Cloudflare。
"use strict";
const http = require("http"), crypto = require("crypto");
const port = Number(process.argv[2] || process.env.PORT || 8791);
const MAX_FRAME = 200000, MAX_MEMBERS = 16, GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";
const rooms = new Map();

function roomOf(hash) {
  let r = rooms.get(hash);
  if (!r) { r = new Map(); rooms.set(hash, r); }
  return r;
}
function sendText(conn, str) {
  if (conn.closed || !conn.socket.writable) return;
  const p = Buffer.from(str, "utf8");
  let h;
  if (p.length < 126) { h = Buffer.alloc(2); h[1] = p.length; }
  else if (p.length < 65536) { h = Buffer.alloc(4); h[1] = 126; h.writeUInt16BE(p.length, 2); }
  else { h = Buffer.alloc(10); h[1] = 127; h.writeBigUInt64BE(BigInt(p.length), 2); }
  h[0] = 0x81;
  try { conn.socket.write(Buffer.concat([h, p])); } catch {}
}
function sendClose(conn, code) {
  if (conn.closed) return;
  const b = Buffer.alloc(4);
  b[0] = 0x88; b[1] = 2; b.writeUInt16BE(code || 1000, 2);
  try { conn.socket.write(b); } catch {}
  conn.closed = true;
  try { conn.socket.end(); } catch {}
}
function parse(conn) {
  while (true) {
    const b = conn.buf;
    if (b.length < 2) return;
    const fin = !!(b[0] & 0x80), op = b[0] & 0x0f, masked = !!(b[1] & 0x80);
    let len = b[1] & 0x7f, off = 2;
    if (len === 126) { if (b.length < 4) return; len = b.readUInt16BE(2); off = 4; }
    else if (len === 127) { if (b.length < 10) return; len = Number(b.readBigUInt64BE(2)); off = 10; }
    let mask = null;
    if (masked) { if (b.length < off + 4) return; mask = b.subarray(off, off + 4); off += 4; }
    if (len > MAX_FRAME * 2) { try { conn.socket.destroy(); } catch {} return; }
    if (b.length < off + len) return;
    const p = Buffer.from(b.subarray(off, off + len));
    if (mask) for (let i = 0; i < p.length; i++) p[i] ^= mask[i & 3];
    conn.buf = b.subarray(off + len);
    if (op === 0x8) { sendClose(conn, 1000); leave(conn); return; }
    if (op === 0x9) { const h = Buffer.from([0x8a, p.length]); try { conn.socket.write(Buffer.concat([h, p])); } catch {} continue; }
    if (op === 0xa) continue;
    if (op === 0x1) { conn.textOp = true; conn.parts = [p]; }
    else if (op === 0x0 && conn.textOp) conn.parts.push(p);
    else continue;
    if (fin) {
      const all = Buffer.concat(conn.parts);
      conn.parts = []; conn.textOp = false;
      handleText(conn, all.toString("utf8"));
    }
  }
}
function handleText(conn, raw) {
  let msg;
  try { msg = JSON.parse(raw); } catch { return; }
  if (!msg || typeof msg !== "object") return;
  const rm = roomOf(conn.room);
  if (msg.t === "hello") {
    if (conn.id || typeof msg.id !== "string" || !/^[a-f0-9]{8,32}$/.test(msg.id)) return;
    if (msg.v !== 2) {
      sendText(conn, JSON.stringify({ t: "error", msg: "客户端版本过旧，请刷新页面后重试" }));
      sendClose(conn, 1008);
      leave(conn);
      return;
    }
    const active = [...rm.values()].filter((m) => m.id !== msg.id && m.sockets.size).length;
    if (active >= MAX_MEMBERS) {
      sendText(conn, JSON.stringify({ t: "error", msg: "房间人数已满（上限 16 人）" }));
      sendClose(conn, 1013);
      leave(conn);
      return;
    }
    let m = rm.get(msg.id);
    const isNew = !m;
    if (!m) { m = { id: msg.id, q: null, m: null, ts: 0, sockets: new Set() }; rm.set(msg.id, m); }
    m.sockets.add(conn);
    conn.id = msg.id;
    const roster = [];
    for (const x of rm.values()) if (x.id !== msg.id) roster.push({ id: x.id, q: x.q, m: x.m, ts: x.ts });
    sendText(conn, JSON.stringify({ t: "roster", members: roster }));
    if (isNew) for (const x of rm.values()) if (x.id !== msg.id) for (const s of x.sockets) sendText(s, JSON.stringify({ t: "join", id: msg.id }));
    return;
  }
  if (!conn.id || msg.id !== conn.id) return;
  const m = rm.get(conn.id);
  if (!m) return;
  if (msg.t === "q" || msg.t === "m") {
    if (typeof msg.d !== "string" || msg.d.length > MAX_FRAME) return;
    m[msg.t] = msg.d;
    m.ts = Date.now();
    for (const x of rm.values()) if (x.id !== conn.id) for (const s of x.sockets) sendText(s, JSON.stringify({ t: msg.t, id: conn.id, d: msg.d }));
  }
}
function leave(conn) {
  if (conn.left) return;
  conn.left = true;
  if (!conn.id) return;
  const rm = rooms.get(conn.room);
  const m = rm && rm.get(conn.id);
  if (!m) return;
  m.sockets.delete(conn);
  if (m.sockets.size) return;
  rm.delete(conn.id);
  for (const x of rm.values()) for (const s of x.sockets) sendText(s, JSON.stringify({ t: "leave", id: conn.id }));
  if (!rm.size) rooms.delete(conn.room);
}

const server = http.createServer((req, res) => {
  if (req.url === "/health") {
    res.writeHead(200, { "content-type": "application/json", "access-control-allow-origin": "*" });
    res.end(JSON.stringify({ ok: true, rooms: rooms.size }));
    return;
  }
  res.writeHead(404);
  res.end("local cloud-sync relay");
});
server.on("upgrade", (req, socket) => {
  let url;
  try { url = new URL(req.url, "http://localhost"); } catch { socket.destroy(); return; }
  const room = url.searchParams.get("room") || "";
  if (url.pathname !== "/api/ws" || !/^[a-f0-9]{12,64}$/.test(room) || String(req.headers.upgrade || "").toLowerCase() !== "websocket" || !req.headers["sec-websocket-key"]) {
    socket.write("HTTP/1.1 400 Bad Request\r\n\r\n");
    socket.destroy();
    return;
  }
  const accept = crypto.createHash("sha1").update(req.headers["sec-websocket-key"] + GUID).digest("base64");
  socket.write("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: " + accept + "\r\n\r\n");
  socket.setNoDelay(true);
  const conn = { socket, room, id: null, closed: false, buf: Buffer.alloc(0), parts: [], textOp: false, left: false };
  socket.on("data", (d) => { conn.buf = Buffer.concat([conn.buf, d]); parse(conn); });
  socket.on("close", () => leave(conn));
  socket.on("error", () => { try { socket.destroy(); } catch {} leave(conn); });
});
server.listen(port, "127.0.0.1", () => {
  console.log(`local cloud-sync relay on http://127.0.0.1:${port} (ws://127.0.0.1:${port}/api/ws?room=<hash>)`);
});
