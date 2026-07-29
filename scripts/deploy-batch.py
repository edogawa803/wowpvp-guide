# -*- coding: utf-8 -*-
"""上传本轮修改的文件到服务器并重建重启。"""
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
    ("components/SiteHeader.tsx", "/opt/wowpvp-guide/components/SiteHeader.tsx"),
    ("components/SiteFooter.tsx", "/opt/wowpvp-guide/components/SiteFooter.tsx"),
    ("app/classes/page.tsx", "/opt/wowpvp-guide/app/classes/page.tsx"),
    ("app/layout.tsx", "/opt/wowpvp-guide/app/layout.tsx"),
    ("app/specs/[slug]/page.tsx", "/opt/wowpvp-guide/app/specs/[slug]/page.tsx"),
    ("content/specs/death-knight-unholy.md", "/opt/wowpvp-guide/content/specs/death-knight-unholy.md"),
    ("public/uploads/talents/death-knight-unholy-talents.png", "/opt/wowpvp-guide/public/uploads/talents/death-knight-unholy-talents.png"),
]

ssh = paramiko.SSHClient()
ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
ssh.connect(HOST, username=USER, password=PASSWORD, timeout=15)

# 确保远程目录存在
ssh.exec_command("mkdir -p /opt/wowpvp-guide/public/uploads/talents")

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
