# -*- coding: utf-8 -*-
"""部署 UI 美化批次：新站名/移动菜单/聚合页改版/官方专精图标。
注意：不上传本地 data/admin-config.json（服务器版本含管理员密码字段），
改用服务器端合并方式更新 currentSeason。"""
import io
import sys
from pathlib import Path

import paramiko

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")

HOST = "119.45.127.176"
USER = "ubuntu"
PASSWORD = "Hjc@18602355059"
ROOT = Path(__file__).resolve().parent.parent

FILES = [
    ("app/layout.tsx", "/opt/wowpvp-guide/app/layout.tsx"),
    ("app/page.tsx", "/opt/wowpvp-guide/app/page.tsx"),
    ("app/news/page.tsx", "/opt/wowpvp-guide/app/news/page.tsx"),
    ("components/SiteHeader.tsx", "/opt/wowpvp-guide/components/SiteHeader.tsx"),
    ("components/SiteFooter.tsx", "/opt/wowpvp-guide/components/SiteFooter.tsx"),
    ("components/MobileNav.tsx", "/opt/wowpvp-guide/components/MobileNav.tsx"),
    ("scripts/aggregate/fetch-nga.mjs", "/opt/wowpvp-guide/scripts/aggregate/fetch-nga.mjs"),
]

# 全部专精图标（本次按官方 DBC 数据重抓，39 个全部有变化）
ICONS = sorted((ROOT / "public" / "icons").glob("spec_*.jpg"))

ssh = paramiko.SSHClient()
ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
ssh.connect(HOST, username=USER, password=PASSWORD, timeout=15)

sftp = ssh.open_sftp()
for local, remote in FILES:
    sftp.put(str(ROOT / local), remote)
    print(f"已上传 {local}")
for f in ICONS:
    sftp.put(str(f), f"/opt/wowpvp-guide/public/icons/{f.name}")
print(f"已上传 {len(ICONS)} 个专精图标")
sftp.close()

# 服务器端合并 admin-config.json 的 currentSeason（保留密码等其它字段）
merge = (
    "cd /opt/wowpvp-guide && python3 -c \""
    "import json; p='data/admin-config.json'; "
    "c=json.load(open(p)); c['currentSeason']='12.1 至暗之夜 S2'; "
    "json.dump(c, open(p,'w'), ensure_ascii=False, indent=2)\""
)
stdin, stdout, stderr = ssh.exec_command(merge, timeout=30)
print("currentSeason 已更新:", stdout.read().decode(), stderr.read().decode()[:200])

cmd = "cd /opt/wowpvp-guide && npm run build 2>&1 | grep -E 'Compiled|error' | head -3 && pm2 restart wowpvp-guide >/dev/null 2>&1 && echo RESTART_OK"
stdin, stdout, stderr = ssh.exec_command(cmd, timeout=600)
print(stdout.read().decode("utf-8", errors="replace"))
err = stderr.read().decode("utf-8", errors="replace")
if err.strip():
    print("STDERR:", err[:500])
ssh.close()
print("部署完成")
