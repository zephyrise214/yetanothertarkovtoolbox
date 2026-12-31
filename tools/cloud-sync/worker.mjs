// cloud-sync worker — 跨网络队友共享中继（Cloudflare Worker + Durable Objects + Static Assets）
// 房间按「房间码 + 口令」的 SHA-256 前缀路由；q / m 两帧都是客户端 AES-GCM 密文，服务器只存密文并原样广播。
// 协议（JSON 文本帧）：
//   客户端 → 服务器：{t:"hello",id,v:2} / {t:"q",id,d} / {t:"m",id,d}
//   服务器 → 客户端：{t:"roster",members:[{id,q,m,ts}]} / {t:"join",id} / {t:"leave",id} / {t:"q",id,d} / {t:"m",id,d} / {t:"error",msg}

const MAX_FRAME = 200000;
const MAX_MEMBERS = 16;

export class Room {
  constructor(state, env) {
    this.state = state;
    this.env = env;
  }

  async fetch(request) {
    if (request.headers.get('Upgrade') !== 'websocket') {
      return new Response('expected websocket', { status: 426 });
    }
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.state.acceptWebSocket(server);
    server.serializeAttachment({ id: null });
    return new Response(null, { status: 101, webSocket: client });
  }

  sockets(id) {
    return this.state.getWebSockets().filter((ws) => {
      const a = ws.deserializeAttachment();
      return a && a.id === id;
    });
  }

  async webSocketMessage(ws, raw) {
    let msg;
    try {
      msg = JSON.parse(typeof raw === 'string' ? raw : new TextDecoder().decode(raw));
    } catch {
      return;
    }
    if (!msg || typeof msg !== 'object') return;
    const a = ws.deserializeAttachment() || {};
    if (msg.t === 'hello') {
      if (a.id) return;
      if (typeof msg.id !== 'string' || !/^[a-f0-9]{8,32}$/.test(msg.id)) {
        try { ws.close(1008, 'bad id'); } catch {}
        return;
      }
      if (msg.v !== 2) {
        try { ws.send(JSON.stringify({ t: 'error', msg: '客户端版本过旧，请刷新页面后重试' })); } catch {}
        try { ws.close(1008, 'old client'); } catch {}
        return;
      }
      const others = new Set();
      for (const s of this.state.getWebSockets()) {
        const x = s.deserializeAttachment();
        if (x && x.id && x.id !== msg.id) others.add(x.id);
      }
      const existing = this.sockets(msg.id);
      if (!existing.length && others.size >= MAX_MEMBERS) {
        try { ws.send(JSON.stringify({ t: 'error', msg: '房间人数已满（上限 16 人）' })); } catch {}
        try { ws.close(1013, 'room full'); } catch {}
        return;
      }
      ws.serializeAttachment({ id: msg.id });
      const active = new Set([msg.id]);
      for (const s of this.state.getWebSockets()) {
        const x = s.deserializeAttachment();
        if (x && x.id) active.add(x.id);
      }
      const roster = [];
      const all = await this.state.storage.list({ prefix: 'm:' });
      for (const [key, v] of all) {
        if (!v || !v.id || !active.has(v.id)) {
          try { await this.state.storage.delete(key); } catch {}
          continue;
        }
        if (v.id !== msg.id) roster.push({ id: v.id, q: v.q || null, m: v.m || null, ts: v.ts || 0 });
      }
      try { ws.send(JSON.stringify({ t: 'roster', members: roster })); } catch {}
      if (!existing.length) this.broadcast({ t: 'join', id: msg.id }, msg.id);
      return;
    }
    if (!a.id || msg.id !== a.id) return;
    if (msg.t === 'q' || msg.t === 'm') {
      if (typeof msg.d !== 'string' || msg.d.length > MAX_FRAME) return;
      const key = 'm:' + a.id;
      const cur = (await this.state.storage.get(key)) || { id: a.id, q: null, m: null, ts: 0 };
      cur[msg.t] = msg.d;
      cur.ts = Date.now();
      await this.state.storage.put(key, cur);
      this.broadcast({ t: msg.t, id: a.id, d: msg.d }, a.id);
    }
  }

  async webSocketClose(ws, code) {
    const a = ws.deserializeAttachment() || {};
    if (!a.id) return;
    try { ws.close(code, 'bye'); } catch {}
    await this.cleanup(a.id, ws);
  }

  async webSocketError(ws) {
    const a = ws.deserializeAttachment() || {};
    if (a.id) await this.cleanup(a.id, ws);
  }

  async cleanup(id, except) {
    if (this.sockets(id).filter((s) => s !== except).length) return;
    await this.state.storage.delete('m:' + id);
    this.broadcast({ t: 'leave', id });
  }

  broadcast(msg, exceptId) {
    const str = JSON.stringify(msg);
    for (const s of this.state.getWebSockets()) {
      const a = s.deserializeAttachment() || {};
      if (!a.id || a.id === exceptId) continue;
      try { s.send(str); } catch {}
    }
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/ws') {
      const room = url.searchParams.get('room') || '';
      if (!/^[a-f0-9]{12,64}$/.test(room)) return new Response('bad room', { status: 400 });
      if (request.headers.get('Upgrade') !== 'websocket') return new Response('expected websocket', { status: 426 });
      const id = env.ROOMS.idFromName(room);
      return env.ROOMS.get(id).fetch(request);
    }
    return new Response('not found', { status: 404 });
  },
};
