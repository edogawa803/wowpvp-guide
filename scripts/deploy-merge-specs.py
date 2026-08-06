# -*- coding: utf-8 -*-
"""部署专精结构调整：合并织雾/戒律、删除坦克与增辉。
上传改动文件 + 服务器端删除 7 个废弃 md + 重建。"""
import io
import sys
from pathlib import Path

import paramiko

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")

HOST = "119.45.127.176"
USER = "ubuntu"
PASSWORD = "Hjc@18602355059"
ROOT = Path(__file__).resolve().parent.parent

UPLOADS = [
    "content/meta/classes.json",
    "content/specs/monk-mistweaver.md",
    "content/specs/priest-discipline.md",
    "data/skills-table.json",
    "data/ptr-changes.json",
    "components/icons-manifest.ts",
    "scripts/aggregate/spec-keywords.mjs",
    "next.config.ts",
    "public/icons/spec_priest-discipline.jpg",
]

DELETES = [
    "warrior-protection", "paladin-protection", "druid-guardian",
    "evoker-augmentation", "monk-fistweaver",
    "priest-discipline-oracle", "priest-discipline-voidweaver",
]

ssh = paramiko.SSHClient()
ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
ssh.connect(HOST, username=USER, password=PASSWORD, timeout=15)

sftp = ssh.open_sftp()
for rel in UPLOADS:
    sftp.put(str(ROOT / rel), f"/opt/wowpvp-guide/{rel}")
    print(f"已上传 {rel}")
sftp.close()

rm = " ".join(f"/opt/wowpvp-guide/content/specs/{s}.md" for s in DELETES)
stdin, stdout, stderr = ssh.exec_command(f"rm -f {rm} && echo DELETED", timeout=30)
print(stdout.read().decode().strip())

cmd = "cd /opt/wowpvp-guide && npm run build 2>&1 | grep -E 'Compiled|error' | head -3 && pm2 restart wowpvp-guide >/dev/null 2>&1 && echo RESTART_OK"
stdin, stdout, stderr = ssh.exec_command(cmd, timeout=600)
print(stdout.read().decode("utf-8", errors="replace"))
err = stderr.read().decode("utf-8", errors="replace")
if err.strip():
    print("STDERR:", err[:300])
ssh.close()
print("部署完成")
