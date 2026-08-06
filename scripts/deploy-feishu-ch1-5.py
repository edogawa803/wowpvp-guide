# -*- coding: utf-8 -*-
"""部署飞书第1-5章攻略更新：5篇专精md + 5张天赋图，服务器重建。"""
import io
import sys
from pathlib import Path

import paramiko

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")

HOST = "119.45.127.176"
USER = "ubuntu"
PASSWORD = "Hjc@18602355059"
ROOT = Path(__file__).resolve().parent.parent

SLUGS = [
    "death-knight-unholy",
    "death-knight-frost",
    "warrior-fury",
    "warrior-arms",
    "paladin-retribution",
]

ssh = paramiko.SSHClient()
ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
ssh.connect(HOST, username=USER, password=PASSWORD, timeout=15)

sftp = ssh.open_sftp()
for slug in SLUGS:
    sftp.put(str(ROOT / "content" / "specs" / f"{slug}.md"),
             f"/opt/wowpvp-guide/content/specs/{slug}.md")
    print(f"已上传 content/specs/{slug}.md")
    img = ROOT / "public" / "uploads" / "talents" / f"{slug}-talents.jpg"
    if img.exists():
        sftp.put(str(img), f"/opt/wowpvp-guide/public/uploads/talents/{slug}-talents.jpg")
        print(f"已上传 {slug}-talents.jpg")
sftp.close()

cmd = "cd /opt/wowpvp-guide && npm run build 2>&1 | grep -E 'Compiled|error' | head -3 && pm2 restart wowpvp-guide >/dev/null 2>&1 && echo RESTART_OK"
stdin, stdout, stderr = ssh.exec_command(cmd, timeout=600)
print(stdout.read().decode("utf-8", errors="replace"))
err = stderr.read().decode("utf-8", errors="replace")
if err.strip():
    print("STDERR:", err[:300])
ssh.close()
print("部署完成")
