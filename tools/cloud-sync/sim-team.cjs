// sim-team.cjs — 模拟一名队友上报加密的 q / m 帧，用于本机联调（Node ≥ 22，零依赖）
// 用法：node tools/cloud-sync/sim-team.cjs <server> <room> <pass> <nick> [--map customs] [--u 0.5] [--v 0.5] [--quests id1,id2] [--color #4fa3e0] [--hold 0]
"use strict";
const { webcrypto } = require("crypto");
const crypto = webcrypto;
const [server, room, pass, nick, ...rest] = process.argv.slice(2);
if (!server || !room || !nick) {
  console.log("usage: node sim-team.cjs <server> <room> <pass> <nick> [--map key] [--u 0.5] [--v 0.5] [--quests id1,id2] [--color #4fa3e0] [--hold 0]");
  process.exit(1);
}
const opt = {};
for (let i = 0; i < rest.length; i += 2) opt[String(rest[i]).replace(/^--/, "")] = rest[i + 1];
const enc = new TextEncoder();
const b64 = (buf) => Buffer.from(buf).toString("base64");

async function deriveKey(room, pass) {
  const base = await crypto.subtle.importKey("raw", enc.encode(room + "\u0000" + pass), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", salt: enc.encode("tarkov-toolbox-sync"), iterations: 100000, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
async function hashRoom(room, pass) {
  const d = await crypto.subtle.digest("SHA-256", enc.encode("room\u0000" + room + "\u0000" + pass));
  return [...new Uint8Array(d)].slice(0, 16).map((x) => x.toString(16).padStart(2, "0")).join("");
}
async function seal(key, obj) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, enc.encode(JSON.stringify(obj)));
  const out = new Uint8Array(12 + ct.byteLength);
  out.set(iv);
  out.set(new Uint8Array(ct), 12);
  return b64(out);
}
function randId() {
  const b = crypto.getRandomValues(new Uint8Array(8));
  return [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
}

(async () => {
  const key = await deriveKey(room, pass);
  const hash = await hashRoom(room, pass);
  const url = server.replace(/\/+$/, "").replace(/^http/i, "ws") + "/api/ws?room=" + hash;
  const ws = new WebSocket(url);
  const id = /^[a-f0-9]{8,32}$/.test(opt.id || "") ? opt.id : randId();
  const status = {};
  for (const q of String(opt.quests || "").split(",")) if (q.trim()) status[q.trim()] = "started";
  const q = await seal(key, { nick, color: opt.color || "#4fa3e0", objDone: {}, status });
  const m = await seal(key, {
    nick, color: opt.color || "#4fa3e0",
    mapId: opt.map || null, live: true,
    latest: { u: Number(opt.u ?? 0.5), v: Number(opt.v ?? 0.5), heading: Number(opt.heading ?? 45), ts: Date.now() },
    trail: [{ u: Number(opt.u ?? 0.5), v: Number(opt.v ?? 0.5), ts: Date.now() }],
  });
  ws.onopen = () => {
    ws.send(JSON.stringify({ t: "hello", id, v: 2 }));
    setTimeout(() => {
      ws.send(JSON.stringify({ t: "q", id, d: q }));
      ws.send(JSON.stringify({ t: "m", id, d: m }));
      console.log("sim teammate connected as", nick, id);
      if (Number(opt.hold || 0) > 0) setTimeout(() => process.exit(0), Number(opt.hold) * 1000);
      else setTimeout(() => process.exit(0), 500);
    }, 100);
  };
  ws.onmessage = (ev) => console.log("recv:", String(ev.data).slice(0, 120));
  ws.onerror = () => console.log("ws error");
  ws.onclose = () => { setTimeout(() => process.exit(0), 50); };
})();
