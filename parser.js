// parser.js — кран-парсер MTProto-прокси для GitHub Actions
const fs = require('fs');
const net = require('net');

const SOURCES = [
  "https://raw.githubusercontent.com/MrPoMDeT/MTPROTO/main/proxies.txt",
  "https://raw.githubusercontent.com/TelegramProxies/mtproto/main/proxies.txt",
  "https://raw.githubusercontent.com/ImL1s/MTProto-Proxy/main/proxies.txt",
  "https://raw.githubusercontent.com/nexttrace/mtproto/main/proxies.txt",
  "https://raw.githubusercontent.com/alexeyneu/mtproto-proxy-list/main/proxies.txt",
  "https://t.me/s/MTProtoProxies",
  "https://t.me/s/ProxyMTProto",
  "https://t.me/s/mtproto_proxy",
  "https://t.me/s/mtproto_proxy_free",
  "https://t.me/s/ProxyBar",
  "https://mtpro.xyz/api/?type=mtproto",
  "https://proxy-mtproto.com/",
];

const TG_RE    = /tg:\/\/proxy\?server=([^&"'\s]+)&port=(\d+)&secret=([a-zA-Z0-9_\-=]+)/g;
const PLAIN_RE = /([a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}):(\d{2,5}):([a-fA-F0-9]{32,})/g;

async function fetchText(url) {
  try {
    const r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (ZhukovProxy)" } });
    if (r.ok) return await r.text();
    console.error(`[!] ${url} -> HTTP ${r.status}`);
  } catch (e) { console.error(`[!] ${url} -> ${e.message}`); }
  return "";
}

function parse(text) {
  const out = new Map();
  let m;
  while ((m = TG_RE.exec(text)))   out.set(`${m[1]}:${m[2]}`, { server: m[1], port: m[2], secret: m[3] });
  while ((m = PLAIN_RE.exec(text))) out.set(`${m[1]}:${m[2]}`, { server: m[1], port: m[2], secret: m[3] });
  return out;
}

function checkTcp(server, port, timeout = 3000) {
  return new Promise(resolve => {
    const sock = net.createConnection({ host: server, port: Number(port) });
    let done = false;
    const finish = ok => { if (done) return; done = true; sock.destroy(); resolve(ok); };
    sock.setTimeout(timeout, () => finish(false));
    sock.once("connect", () => finish(true));
    sock.once("error", () => finish(false));
  });
}

async function main() {
  const raw = new Map();
  await Promise.all(SOURCES.map(async url => {
    const text = await fetchText(url);
    const found = parse(text);
    console.log(`[*] ${url} -> ${found.size}`);
    for (const [k, v] of found) raw.set(k, v);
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

  alive.sort(() => Math.random() - 0.5);
  const top = alive.slice(0, 200);
  fs.writeFileSync("servers.json", JSON.stringify({
    updated: new Date().toISOString(),
    count: alive.length,
    servers: top,
  }, null, 2));
  console.log(`[+] Живых: ${alive.length}, записано в servers.json`);
}

main();
