const fs = require('fs');
const http = require('http');
const https = require('https');
const net = require('net');

const SOURCES = [
  { url: "https://raw.githubusercontent.com/TheSpeedX/PROXY-List/master/http.txt",   type: "http" },
  { url: "https://raw.githubusercontent.com/TheSpeedX/PROXY-List/master/socks5.txt", type: "socks5" },
  { url: "https://raw.githubusercontent.com/monosans/proxy-list/main/proxies/http.txt",   type: "http" },
  { url: "https://raw.githubusercontent.com/monosans/proxy-list/main/proxies/socks5.txt", type: "socks5" },
  { url: "https://raw.githubusercontent.com/hookzof/socks5_list/master/proxy.txt",   type: "socks5" },
  { url: "https://t.me/s/MTProtoProxies",       type: "mtproto" },
  { url: "https://t.me/s/ProxyMTProto",         type: "mtproto" },
  { url: "https://t.me/s/mtproto_proxy",        type: "mtproto" },
];

const TG_PROXY_RE = /tg:\/\/proxy\?server=([^&"'\s]+)&(?:amp;)?port=(\d+)&(?:amp;)?secret=([a-zA-Z0-9_\-=]+)/g;
const IP_PORT_RE = /^(\d{1,3}(?:\.\d{1,3}){3}):(\d{2,5})$/;

async function fetchText(url) {
  try {
    const r = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0 Safari/537.36" },
    });
    if (r.ok) return await r.text();
  } catch {}
  return "";
}

function parseMtproto(text) {
  const out = [];
  let m;
  while ((m = TG_PROXY_RE.exec(text))) out.push({ server: m[1], port: m[2], secret: m[3], type: "mtproto" });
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

// Реальная проверка HTTP-прокси через запрос к api.ipify.org
function checkHttpProxy(server, port, timeout = 3000) {
  return new Promise((resolve) => {
    const req = http.request({
      host: server,
      port: Number(port),
      method: 'GET',
      path: 'http://api.ipify.org',
      timeout,
    }, (res) => {
      res.resume();
      resolve(res.statusCode === 200);
    });
    req.on('error', () => resolve(false));
    req.on('timeout', () => { req.destroy(); resolve(false); });
    req.end();
  });
}

// Проверка SOCKS5 через TCP connect
function checkTcp(server, port, timeout = 1500) {
  return new Promise((resolve) => {
    const sock = net.createConnection({ host: server, port: Number(port) });
    let done = false;
    const finish = (ok) => { if (done) return; done = true; sock.destroy(); resolve(ok); };
    sock.setTimeout(timeout, () => finish(false));
    sock.once("connect", () => finish(true));
    sock.once("error", () => finish(false));
  });
}

async function main() {
  const raw = new Map();
  await Promise.all(SOURCES.map(async (src) => {
    const text = await fetchText(src.url);
    const found = src.type === "mtproto" ? parseMtproto(text) : parseIpPort(text, src.type);
    console.log(`[*] ${src.url} -> ${found.length}`);
    for (const it of found) raw.set(`${it.type}:${it.server}:${it.port}`, it);
  }));

  console.log(`[*] Всего уникальных: ${raw.size}`);
  let items = [...raw.values()];
  items.sort(() => Math.random() - 0.5);
  items = items.slice(0, 500);

  const alive = [];
  let i = 0;
  const CONCURRENCY = 100;

  async function worker() {
    while (i < items.length) {
      const cur = items[i++];
      let ok = false;
      if (cur.type === "http") {
        ok = await checkHttpProxy(cur.server, cur.port, 3000);
      } else {
        ok = await checkTcp(cur.server, cur.port, 1500);
      }
      if (ok) alive.push(cur);
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));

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
