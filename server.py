# server.py
# pip install fastapi uvicorn httpx telethon
# python server.py

import asyncio
import re
import time
import json
from pathlib import Path

import httpx
import uvicorn
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from telethon import TelegramClient
from telethon.network import ConnectionTcpMTProxyRandomizedIntermediate

app = FastAPI(title="ZhukovProxy API")

# Разрешаем запросы с любого origin (если фронт на другом домене)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# ============================================================
# 1. ИСТОЧНИКИ MTProto-ПРОКСИ
# ============================================================
# ВАЖНО: это именно MTProto-ссылки (tg://proxy?server=...&port=...&secret=...),
# а не HTTP/SOCKS. Замени URL на реальные репозитории, которые обновляются.
GITHUB_SOURCES = [
    "https://raw.githubusercontent.com/your-user/mtproto-list/main/proxies.txt",
    # сюда добавь ещё 2-4 источника
]

# Локальный файл со статикой (то, что у тебя было в servers[])
LOCAL_STATIC = Path("proxies.json")

TG_PROXY_RE = re.compile(
    r"tg://proxy\?server=([^&]+)&port=(\d+)&secret=([A-Za-z0-9_\-=]+)"
)
PLAIN_RE = re.compile(r"^([^\s:]+):(\d+):([A-Za-z0-9_\-=]+)$")

# Кэш живых прокси
CACHE = {"ts": 0.0, "items": []}
CACHE_TTL = 900  # 15 минут


def parse_line(line: str):
    line = line.strip()
    if not line or line.startswith("#"):
        return None
    m = TG_PROXY_RE.search(line)
    if m:
        return {"server": m.group(1), "port": m.group(2), "secret": m.group(3)}
    m = PLAIN_RE.match(line)
    if m:
        return {"server": m.group(1), "port": m.group(2), "secret": m.group(3)}
    return None


async def fetch_source(client: httpx.AsyncClient, url: str):
    try:
        r = await client.get(url, timeout=10)
        if r.status_code != 200:
            return []
        out = []
        for line in r.text.splitlines():
            p = parse_line(line)
            if p:
                out.append(p)
        return out
    except Exception as e:
        print(f"[!] source {url}: {e}")
        return []


async def collect_candidates():
    """Собрать кандидатов из GitHub + локального файла + статики."""
    candidates = {}
    async with httpx.AsyncClient() as client:
        results = await asyncio.gather(*(fetch_source(client, u) for u in GITHUB_SOURCES))
    for lst in results:
        for item in lst:
            key = f"{item['server']}:{item['port']}"
            candidates[key] = item

    # локальный proxies.json (если есть)
    if LOCAL_STATIC.exists():
        try:
            data = json.loads(LOCAL_STATIC.read_text(encoding="utf-8"))
            for item in data:
                key = f"{item['server']}:{item['port']}"
                candidates.setdefault(key, item)
        except Exception as e:
            print(f"[!] proxies.json: {e}")

    # встроенная статика (твои 11 серверов)
    for item in EMBEDDED_SERVERS:
        key = f"{item['server']}:{item['port']}"
        candidates.setdefault(key, item)

    return list(candidates.values())


EMBEDDED_SERVERS = [
    {"server": "kima.rabotaet.online", "port": "443", "secret": "ee12e7e5f961f258b04af168a1cba6318a6b696d612e7261626f746165742e6f6e6c696e65"},
    {"server": "mobile.prxtg.top", "port": "443", "secret": "ee8ae40a2aa7554a058f3340b6449e4e666d6f62696c652e70727874672e746f70"},
    {"server": "storagexx.space", "port": "443", "secret": "7iS2FVaj7Em8DHpafoUlcChzdG9yYWdleHguc3BhY2U"},
    {"server": "kavipo59.tidelark.cc", "port": "443", "secret": "ee9267d78681726d5ff1bf826b750ba4ba6b617669706f35392e746964656c61726b2e6363"},
    {"server": "m4in-fr4mes-are-comp1ex-but-cut3.top", "port": "853", "secret": "ee54ce330e4690cc297d2b031ff3f288b06d742e616b656e61692e636c69636b"},
    {"server": "akenai.tg", "port": "853", "secret": "ee54ce330e4690cc297d2b031ff3f288b06d742e616b656e61692e636c69636b"},
    {"server": "pearl.lite64.click", "port": "443", "secret": "ee9b9cda75bc3db77178818587580a9e846c69746536342e73697465"},
    {"server": "free.its-work.ru", "port": "443", "secret": "7jaGAaNuv6_sFgTditbC0etjbG91ZGZsYXJlLmNvbQ"},
    {"server": "he.fi.8.mtproto.ru", "port": "443", "secret": "ee2111222233334444555566667777888862726f777365722e79616e6465782e636f6d"},
    {"server": "he.de-fa.6.mtproto.ru", "port": "443", "secret": "ee2111222233334444555566667777888862726f777365722e79616e6465782e636f6d"},
    {"server": "he.de-nu.6.mtproto.ru", "port": "443", "secret": "ee2111222233334444555566667777888862726f777365722e79616e6465782e636f6d"},
]


# ============================================================
# 2. ПРОВЕРКА MTProto HANDSHAKE
# ============================================================
async def check_mtproto(server: str, port: str, secret: str, timeout: float = 6.0):
    """
    Пытается установить MTProto-соединение через прокси.
    Не требует реального api_id — handshake происходит до авторизации.
    Возвращает ping_ms или None.
    """
    t0 = time.perf_counter()
    client = TelegramClient(
        session=f"/tmp/mtp_{server}_{port}_{int(t0*1000)}",
        api_id=1,
        api_hash="0" * 32,
        connection=ConnectionTcpMTProxyRandomizedIntermediate,
        proxy=(server, int(port), secret),
        timeout=timeout,
        connection_retries=0,
        retry_delay=0,
        auto_reconnect=False,
    )
    try:
        await asyncio.wait_for(client.connect(), timeout=timeout)
        # Если connect() прошёл — прокси отдал MTProto handshake
        ping_ms = (time.perf_counter() - t0) * 1000
        await client.disconnect()
        return round(ping_ms)
    except Exception:
        try:
            await client.disconnect()
        except Exception:
            pass
        return None


async def check_all(candidates, concurrency=30, timeout=6.0):
    sem = asyncio.Semaphore(concurrency)

    async def worker(item):
        async with sem:
            ping = await check_mtproto(item["server"], item["port"], item["secret"], timeout)
            if ping is not None:
                return {**item, "ping": ping}
            return None

    results = await asyncio.gather(*(worker(c) for c in candidates))
    alive = [r for r in results if r]
    alive.sort(key=lambda x: x["ping"])
    return alive


# ============================================================
# 3. API
# ============================================================
@app.get("/api/proxies")
async def get_proxies(refresh: int = 0):
    now = time.time()
    if not refresh and CACHE["items"] and (now - CACHE["ts"] < CACHE_TTL):
        return JSONResponse({"cached": True, "items": CACHE["items"]})

    candidates = await collect_candidates()
    print(f"[*] candidates: {len(candidates)}")
    alive = await check_all(candidates)
    print(f"[*] alive: {len(alive)}")

    CACHE["ts"] = now
    CACHE["items"] = alive
    return JSONResponse({"cached": False, "items": alive})


@app.get("/health")
async def health():
    return {"ok": True, "cached": len(CACHE["items"]), "age": round(time.time() - CACHE["ts"], 1) if CACHE["ts"] else None}


if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000, log_level="info")
