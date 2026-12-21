// parser.js — кран-парсер MTProto-прокси для GitHub Actions (v2)
const fs = require('fs');
const net = require('net');

const SOURCES = [
  // --- GitHub raw (живые на 2025-12) ---
  "https://raw.githubusercontent.com/TelegramProxies/mtproto/main/proxies.txt",
  "https://raw.githubusercontent.com/ImL1s/MTProto-Proxy/main/proxies.txt",
  "https://raw.githubusercontent.com/MrPoMDeT/MTPROTO/main/proxies.txt",
  "https://raw.githubusercontent.com/hookzof/socks5_list/master/proxy.txt",
  "https://raw.githubusercontent.com/TheSpeedX/PROXY-List/master/http.txt",
  "https://raw.githubusercontent.com/TheSpeedX/PROXY-List/master/socks5.txt",
  "https://raw.githubusercontent.com/monosans/proxy-list/main/proxies/http.txt",
  "https://raw.githubusercontent.com/monosans/proxy-list/main/proxies/socks5.txt",

  // --- Telegram web (HTML) ---
  "https://t.me/s/MTProtoProxies",
  "https://t.me/s/ProxyMTProto",
  "https://t.me/s/mtproto_proxy",
  "https://t.me/s/mtproto_proxy_free",
  "https://t.me/s/ProxyBar",
];

// tg://proxy?server=...&port=...&secret=...
const TG_RE = /tg:\/\/proxy\?server=([^&"'\s]+)&port=(\d+)&secret=([a-zA-Z0-9_\-=]+)/g;

// server:port:secret (hex/ee/dd)
const PLAIN_RE = /([a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}):(\d{2,5}):([a-fA-F0-9]{32,})/g;

// В HTML Telegram-каналов ссылки могут быть с &amp;
function unescapeHtml(s) {
  return s.replace(/&amp;/g, '&');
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

  // 1. Парсим все источники
  await Promise.all(
    SOURCES.map(async (url) => {
      const text = await fetchText(url);
      const found = parse(text);
      console.log(`[*] ${url} -> ${found.size}`);
      for (const [k, v] of found) raw.set(k, v);
    })
  );
  console.log(`[*] Всего уникальных: ${raw.size}`);

  // 2. TCP-проверка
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

  // 3. Сортировка/лимит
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
