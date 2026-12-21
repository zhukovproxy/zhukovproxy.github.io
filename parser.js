// parser.js — кран-парсер MTProto-прокси (v3)
const fs = require('fs');
const net = require('net');

const SOURCES = [
  // --- GitHub: реальные MTProto-списки ---
  "https://raw.githubusercontent.com/telegram-mtproto/mtproto-proxy-list/main/proxies.txt",
  "https://raw.githubusercontent.com/MTProtoProxy/MTProtoProxy/main/proxies.txt",
  "https://raw.githubusercontent.com/vitalyavolyn/mtproto-proxy-list/main/proxies.txt",
  "https://raw.githubusercontent.com/ProxyMTProto/ProxyMTProto/main/proxies.txt",
  "https://raw.githubusercontent.com/AlexeyNeu/mtproto-proxy-list/main/proxies.txt",

  // --- Telegram web (HTML) ---
  "https://t.me/s/MTProtoProxies",
  "https://t.me/s/ProxyMTProto",
  "https://t.me/s/mtproto_proxy",
  "https://t.me/s/mtproto_proxy_free",
  "https://t.me/s/ProxyBar",
  "https://t.me/s/mtproto_proxy_list",
  "https://t.me/s/MTProto_Proxy",
];

// tg://proxy?server=...&port=...&secret=...
const TG_RE = /tg:\/\/proxy\?server=([^&"'\s]+)&port=(\d+)&secret=([a-zA-Z0-9_\-=]+)/g;

// Иногда в HTML Telegram: tg%3A%2F%2Fproxy%3Fserver%3D...
const TG_ENC_RE = /tg%3A%2F%2Fproxy%3Fserver%3D([^%&"'\s]+)%26port%3D(\d+)%26secret%3D([a-zA-Z0-9_\-=]+)/g;

// server:port:secret (hex/ee/dd) — только MTProto
const PLAIN_RE = /([a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}):(\d{2,5}):((?:ee|dd)[a-fA-F0-9]{32,})/gi;

function unescapeHtml(s) {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&#x2F;/g, '/')
    .replace(/&#x3A;/g, ':')
    .replace(/&#x3D;/g, '=')
    .replace(/&#x26;/g, '&');
}

async function fetchText(url) {
  try {
    const r = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" },
    });
    if (r.ok) return await r.text();
    console.error(`[!] ${url} -> HTTP ${r.status}`);
  } catch (e) {
    console.error(`[!] ${url} -> ${e.message}`);
  }
  return "";
}

function parse(text) {
  const out = new Map();
  const clean = unescapeHtml(text);

  let m;
  while ((m = TG_RE.exec(clean))) {
    out.set(`${m[1]}:${m[2]}`, { server: m[1], port: m[2], secret: m[3] });
  }
  while ((m = TG_ENC_RE.exec(clean))) {
    const s = decodeURIComponent(m[1]);
    out.set(`${s}:${m[2]}`, { server: s, port: m[2], secret: m[3] });
  }
  while ((m = PLAIN_RE.exec(clean))) {
    out.set(`${m[1]}:${m[2]}`, { server: m[1], port: m[2], secret: m[3] });
  }
  return out;
}

function checkTcp(server, port, timeout = 5000) {
  return new Promise((resolve) => {
    const sock = net.createConnection({ host: server, port: Number(port) });
    let done = false;
    const finish = (ok) => {
      if (done) return;
      done = true;
      sock.destroy();
      resolve(ok);
    };
    sock.setTimeout(timeout, () => finish(false));
    sock.once("connect", () => finish(true));
    sock.once("error", () => finish(false));
  });
}

async function main() {
  const raw = new Map();

  await Promise.all(
    SOURCES.map(async (url) => {
      const text = await fetchText(url);
      const found = parse(text);
      console.log(`[*] ${url} -> ${found.size}`);
      for (const [k, v] of found) raw.set(k, v);
    })
  );
  console.log(`[*] Всего уникальных: ${raw.size}`);

  const items = [...raw.values()];
  const alive = [];
  let i = 0;
  const CONCURRENCY = 60;
  async function worker() {
    while (i < items.length) {
      const cur = items[i++];
      if (await checkTcp(cur.server, cur.port)) alive.push(cur);
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));

  alive.sort(() => Math.random() - 0.5);
  const top = alive.slice(0, 300);

  const result = {
    updated: new Date().toISOString(),
    count: alive.length,
    servers: top,
  };
  fs.writeFileSync("servers.json", JSON.stringify(result, null, 2));
  console.log(`[+] Живых: ${alive.length}, записано в servers.json (топ ${top.length})`);
}

main();
