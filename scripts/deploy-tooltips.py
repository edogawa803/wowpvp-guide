# -*- coding: utf-8 -*-
"""上传自建技能 tooltip 相关文件到服务器并重建重启。"""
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
    ("lib/markdown.ts", "/opt/wowpvp-guide/lib/markdown.ts"),
    ("components/SpellTooltips.tsx", "/opt/wowpvp-guide/components/SpellTooltips.tsx"),
    ("app/layout.tsx", "/opt/wowpvp-guide/app/layout.tsx"),
    ("app/globals.css", "/opt/wowpvp-guide/app/globals.css"),
    ("data/spell-tooltips.json", "/opt/wowpvp-guide/data/spell-tooltips.json"),
    ("data/spell-ids.json", "/opt/wowpvp-guide/data/spell-ids.json"),
    ("data/spell-ids-resolved.json", "/opt/wowpvp-guide/data/spell-ids-resolved.json"),
    ("scripts/fetch-spell-tooltips.py", "/opt/wowpvp-guide/scripts/fetch-spell-tooltips.py"),
    ("scripts/resolve-missing-spells.py", "/opt/wowpvp-guide/scripts/resolve-missing-spells.py"),
]

ssh = paramiko.SSHClient()
ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
ssh.connect(HOST, username=USER, password=PASSWORD, timeout=15)

sftp = ssh.open_sftp()
for local, remote in FILES:
    sftp.put(str(ROOT / local), remote)
    print(f"已上传 {local}")
sftp.close()

cmd = "cd /opt/wowpvp-guide && npm run build 2>&1 | grep -E 'Compiled|error' | head -3 && pm2 restart wowpvp-guide >/dev/null 2>&1 && echo RESTART_OK"
stdin, stdout, stderr = ssh.exec_command(cmd, timeout=600)
print(stdout.read().decode("utf-8", errors="replace"))
ssh.close()
print("部署完成")
