const fs = require('fs');
const net = require('net');
const http = require('http');
const { execSync } = require('child_process');

const SOURCES = [
  { url: "https://raw.githubusercontent.com/TheSpeedX/PROXY-List/master/http.txt", type: "http" },
  { url: "https://raw.githubusercontent.com/TheSpeedX/PROXY-List/master/socks5.txt", type: "socks5" },
  { url: "https://raw.githubusercontent.com/monosans/proxy-list/main/proxies/http.txt", type: "http" },
  { url: "https://raw.githubusercontent.com/monosans/proxy-list/main/proxies/socks5.txt", type: "socks5" },
  { url: "https://raw.githubusercontent.com/hookzof/socks5_list/master/proxy.txt", type: "socks5" },
];

const IP_PORT_RE = /^(\d{1,3}(?:\.\d{1,3}){3}):(\d{2,5})$/;

async function fetchText(url) {
  try {
    const r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
    if (r.ok) return await r.text();
  } catch (e) {
    console.error(`[!] fetch ${url}: ${e.message}`);
  }
  return "";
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

function checkHttpProxy(server, port, timeout = 4000) {
  return new Promise((resolve) => {
    const req = http.request({
      host: server, port: Number(port), method: 'GET',
      path: 'http://api.ipify.org', timeout,
      headers: { Host: 'api.ipify.org', Connection: 'close' },
    }, (res) => {
      let data = '';
      res.on('data', c => data += c);
      res.on('end', () => resolve(res.statusCode === 200 && /\d+\.\d+\.\d+\.\d+/.test(data)));
    });
    req.on('error', () => resolve(false));
    req.on('timeout', () => { req.destroy(); resolve(false); });
    req.end();
  });
}

function checkSocks5(server, port, timeout = 4000) {
  return new Promise((resolve) => {
    const sock = net.createConnection({ host: server, port: Number(port) });
    let done = false;
    const finish = (ok) => { if (done) return; done = true; sock.destroy(); resolve(ok); };
    sock.setTimeout(timeout, () => finish(false));
    sock.on('error', () => finish(false));
    sock.on('connect', () => sock.write(Buffer.from([0x05, 0x01, 0x00])));
    sock.once('data', (buf) => {
      if (buf.length < 2 || buf[0] !== 0x05 || buf[1] !== 0x00) return finish(false);
      const host = 'api.ipify.org';
      const req = Buffer.concat([
        Buffer.from([0x05, 0x01, 0x00, 0x03, host.length]),
        Buffer.from(host),
        Buffer.from([0x00, 0x50]),
      ]);
      sock.write(req);
      sock.once('data', (buf2) => finish(buf2.length >= 2 && buf2[0] === 0x05 && buf2[1] === 0x00));
    });
  });
}

async function main() {
  const raw = new Map();
  await Promise.all(SOURCES.map(async (src) => {
    const text = await fetchText(src.url);
    const found = parseIpPort(text, src.type);
    console.log(`[*] ${src.url} -> ${found.length}`);
    for (const it of found) raw.set(`${it.type}:${it.server}:${it.port}`, it);
  }));

  console.log(`[*] Всего уникальных: ${raw.size}`);
  let items = [...raw.values()];
  items.sort(() => Math.random() - 0.5);
  items = items.slice(0, 500);

  const alive = [];
  let i = 0;
  const CONCURRENCY = 80;
  async function worker() {
    while (i < items.length) {
      const cur = items[i++];
      const ok = cur.type === 'http'
        ? await checkHttpProxy(cur.server, cur.port)
        : await checkSocks5(cur.server, cur.port);
      if (ok) {
        alive.push(cur);
        console.log(`[+] ЖИВОЙ: ${cur.type} ${cur.server}:${cur.port}`);
      }
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));

  const socks5 = alive.filter(x => x.type === "socks5").slice(0, 80);
  const http   = alive.filter(x => x.type === "http").slice(0, 80);
  const result = {
    updated: new Date().toISOString(),
    count: alive.length,
    counts: { mtproto: 0, socks5: socks5.length, http: http.length },
    servers: [...socks5, ...http],
  };

  const json = JSON.stringify(result, null, 2);
  fs.writeFileSync("servers.json", json);
  console.log(`[+] Записано байт: ${Buffer.byteLength(json)}`);

  // Коммит и пуш прямо из Node.js
  try {
    execSync('git config user.name "proxy-bot"', { stdio: 'inherit' });
    execSync('git config user.email "bot@users.noreply.github.com"', { stdio: 'inherit' });
    execSync('git add servers.json', { stdio: 'inherit' });
    execSync(`git commit -m "update proxies ${result.updated}" || true`, { stdio: 'inherit' });
    execSync('git push', { stdio: 'inherit' });
    console.log('[+] Git push OK');
  } catch (e) {
    console.error('[!] Git failed:', e.message);
    process.exit(1);
  }
}

main().catch(err => {
  console.error('[!] FATAL:', err);
  process.exit(1);
});
