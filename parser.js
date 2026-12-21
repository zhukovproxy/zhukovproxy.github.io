// parser.js — кран-парсер прокси (MTProto + SOCKS5 + HTTP) v5
const fs = require('fs');
const net = require('net');

const SOURCES = [
  // --- GitHub: сырые списки ---
  { url: "https://raw.githubusercontent.com/TheSpeedX/PROXY-List/master/http.txt",   type: "http" },
  { url: "https://raw.githubusercontent.com/TheSpeedX/PROXY-List/master/socks5.txt", type: "socks5" },
  { url: "https://raw.githubusercontent.com/monosans/proxy-list/main/proxies/http.txt",   type: "http" },
  { url: "https://raw.githubusercontent.com/monosans/proxy-list/main/proxies/socks5.txt", type: "socks5" },
  { url: "https://raw.githubusercontent.com/hookzof/socks5_list/master/proxy.txt",   type: "socks5" },
  { url: "https://raw.githubusercontent.com/roosterkid/openproxylist/main/HTTPS_RAW.txt", type: "http" },
  { url: "https://raw.githubusercontent.com/roosterkid/openproxylist/main/SOCKS5_RAW.txt", type: "socks5" },

  // --- Telegram каналы (HTML) ---
  { url: "https://t.me/s/MTProtoProxies",       type: "mtproto" },
  { url: "https://t.me/s/ProxyMTProto",         type: "mtproto" },
  { url: "https://t.me/s/mtproto_proxy",        type: "mtproto" },
  { url: "https://t.me/s/mtproto_proxy_free",   type: "mtproto" },
  { url: "https://t.me/s/ProxyBar",             type: "mtproto" },
  { url: "https://t.me/s/mtproto_proxy_list",   type: "mtproto" },
  { url: "https://t.me/s/MTProto_Proxy",        type: "mtproto" },
];

const TG_PROXY_RE = /tg:\/\/proxy\?server=([^&"'\s]+)&(?:amp;)?port=(\d+)&(?:amp;)?secret=([a-zA-Z0-9_\-=]+)/g;
const TG_PROXY_ENC_RE = /tg%3A%2F%2Fproxy%3Fserver%3D([^%&"'\s]+)%26port%3D(\d+)%26secret%3D([a-zA-Z0-9_\-=]+)/g;

// IP:port (для HTTP/SOCKS списков)
const IP_PORT_RE = /^(\d{1,3}(?:\.\d{1,3}){3}):(\d{2,5})$/;

async function fetchText(url) {
  try {
    const r = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
      },
    });
    if (r.ok) return await r.text();
    console.error(`[!] ${url} -> HTTP ${r.status}`);
  } catch (e) {
    console.error(`[!] ${url} -> ${e.message}`);
  }
  return "";
}

function parseMtproto(text) {
  const out = [];
  let m;
  while ((m = TG_PROXY_RE.exec(text))) {
    out.push({ server: m[1], port: m[2], secret: m[3], type: "mtproto" });
  }
  while ((m = TG_PROXY_ENC_RE.exec(text))) {
    const s = decodeURIComponent(m[1]);
    out.push({ server: s, port: m[2], secret: m[3], type: "mtproto" });
  }
  return out;
}

function parseIpPort(text, type) {
  const out = [];
  for (const line of text.split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const m = t.match(IP_PORT_RE);
    if (m) out.push({ server: m[1], port: m[2], type });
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

  await Promise.all(SOURCES.map(async (src) => {
    const text = await fetchText(src.url);
    let found = [];
    if (src.type === "mtproto") {
      found = parseMtproto(text);
    } else {
      found = parseIpPort(text, src.type);
    }
    console.log(`[*] ${src.url} (${src.type}) -> ${found.length}`);
    for (const it of found) {
      raw.set(`${it.type}:${it.server}:${it.port}`, it);
    }
  }));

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

  // Отдельно по типам — чтобы на сайте было разнообразие
  const mtproto = alive.filter(x => x.type === "mtproto").slice(0, 100);
  const socks5  = alive.filter(x => x.type === "socks5").slice(0, 100);
  const http    = alive.filter(x => x.type === "http").slice(0, 100);

  const result = {
    updated: new Date().toISOString(),
    count: alive.length,
    counts: { mtproto: mtproto.length, socks5: socks5.length, http: http.length },
    servers: [...mtproto, ...socks5, ...http],
  };
  fs.writeFileSync("servers.json", JSON.stringify(result, null, 2));
  console.log(`[+] Живых: ${alive.length} (mtproto:${mtproto.length}, socks5:${socks5.length}, http:${http.length})`);
}

main();
