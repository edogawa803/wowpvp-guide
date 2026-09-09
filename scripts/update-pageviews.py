#!/usr/bin/env python3
"""汇总网站历史浏览量 → data/pageviews.json

两个数据源，避免重复计数：
1. GoatCounter SQLite（/opt/goatcounter/goatcounter.sqlite3 的 hit_stats 表，
   自 2026-09-08 接入统计以来的全量数据）；
2. Nginx 访问日志（/var/log/nginx/access.log*），只统计 GoatCounter 接入
   之前（2026-09-08 16:45 前）的页面访问，补齐早期历史。

合并规则：与现有 data/pageviews.json 做逐路径 max()，保证「历史浏览量」
只增不减（日志轮替后旧数据由 GoatCounter 一侧自然续上）。

在服务器上运行（需要读 nginx 日志与 GoatCounter 库的权限）。
"""
import glob
import gzip
import json
import os
import re
import sqlite3
import sys
from collections import defaultdict

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "pageviews.json")
GC_DB = "/opt/goatcounter/goatcounter.sqlite3"
NGINX_LOGS = "/var/log/nginx/access.log*"

# GoatCounter 接入时刻：nginx 侧只统计此时间之前的访问，防止双计
GC_START = "08/Sep/2026:16:45"

LOG_RE = re.compile(r'^(\S+) - - \[([^\]]+)\] "GET (\S+) HTTP/[^"]*" (\d{3}) ')
BOT_RE = re.compile(
    r"bot|spider|crawler|curl|wget|python-requests|Go-http|Headless|pingdom|Uptime|"
    r"Prometheus|Lighthouse|Bytespider|Screaming",
    re.I,
)
STATIC_RE = re.compile(
    r"^/(_next/|uploads/|icons/|favicon|stats|api/|admin)|"
    r"\.(js|css|jpg|jpeg|png|webp|gif|svg|ico|woff2?|mp4|txt|xml)(\?|$)",
    re.I,
)
# 扫描器探测路径（wp-login、xmlrpc、.git、.env、geoserver 等），与站点内容无关
PROBE_RE = re.compile(
    r"wp-|xmlrpc|wlwmanifest|\.git|\.env|\.sql|\.bak|\.php|\.asp|\.jsp|"
    r"geoserver|boaform|actuator|vendor/|cgi-|console|manager/html|solr|"
    r"db\.sqlite|backup|database",
    re.I,
)


def is_junk(path: str) -> bool:
    return bool(STATIC_RE.match(path) or PROBE_RE.search(path))


def from_goatcounter() -> dict[str, int]:
    """GoatCounter hit_stats 按小时分桶，json 数组求和得到每路径总 PV。"""
    if not os.path.exists(GC_DB):
        print(f"warn: {GC_DB} 不存在，跳过 GoatCounter 数据源", file=sys.stderr)
        return {}
    conn = sqlite3.connect(f"file:{GC_DB}?mode=ro", uri=True)
    try:
        rows = conn.execute(
            """
            SELECT p.path, h.stats
            FROM hit_stats h JOIN paths p ON p.path_id = h.path_id
            """
        ).fetchall()
    finally:
        conn.close()
    out: dict[str, int] = defaultdict(int)
    for path, stats in rows:
        if not path or is_junk(path):
            continue
        try:
            total = sum(json.loads(stats))
        except (TypeError, ValueError):
            continue
        out[path] += total
    return dict(out)


def from_nginx() -> dict[str, int]:
    """Nginx 日志中 GC_START 之前的页面访问数（按路径去 query）。"""
    out: dict[str, int] = defaultdict(int)
    for f in sorted(glob.glob(NGINX_LOGS)):
        opener = gzip.open if f.endswith(".gz") else open
        try:
            fh = opener(f, "rt", errors="replace")
        except OSError as e:
            print(f"warn: 无法读取 {f}: {e}", file=sys.stderr)
            continue
        with fh:
            for line in fh:
                m = LOG_RE.match(line)
                if not m:
                    continue
                ts, path, status = m.group(2), m.group(3), m.group(4)
                if ts >= GC_START:  # GoatCounter 已覆盖，避免双计
                    continue
                if not status.startswith(("2", "3")):
                    continue
                if BOT_RE.search(line):
                    continue
                path = path.split("?", 1)[0].rstrip("/") or "/"
                if is_junk(path):
                    continue
                out[path] += 1
    return dict(out)


def main() -> None:
    gc = from_goatcounter()
    nginx = from_nginx()
    merged: dict[str, int] = defaultdict(int, gc)
    for p, n in nginx.items():
        merged[p] += n

    prev: dict[str, int] = {}
    if os.path.exists(OUT):
        try:
            prev = json.load(open(OUT, encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            prev = {}
    # 历史浏览量只增不减：与上一次结果取 max（跳过已判定的垃圾路径）
    for p, n in prev.items():
        if is_junk(p):
            continue
        if n > merged.get(p, 0):
            merged[p] = n

    result = dict(sorted(merged.items(), key=lambda kv: -kv[1]))
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(result, f, ensure_ascii=False, indent=1)
    print(f"goatcounter 路径数: {len(gc)}, nginx 路径数: {len(nginx)}, "
          f"输出路径数: {len(result)}, 总PV: {sum(result.values())}")


if __name__ == "__main__":
    main()
