# -*- coding: utf-8 -*-
"""上传 content/specs 全部专精文件到服务器并重建重启。"""
import io
import sys
from pathlib import Path

import paramiko

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")

HOST = "119.45.127.176"
USER = "ubuntu"
PASSWORD = "Hjc@18602355059"
REMOTE_DIR = "/opt/wowpvp-guide/content/specs"
LOCAL_DIR = Path(__file__).resolve().parent.parent / "content" / "specs"

ssh = paramiko.SSHClient()
ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
ssh.connect(HOST, username=USER, password=PASSWORD, timeout=15)

sftp = ssh.open_sftp()
files = sorted(LOCAL_DIR.glob("*.md"))
for f in files:
    sftp.put(str(f), f"{REMOTE_DIR}/{f.name}")
print(f"已上传 {len(files)} 个专精文件")
sftp.close()

cmd = "cd /opt/wowpvp-guide && npm run build 2>&1 | tail -4 && pm2 restart wowpvp-guide && pm2 list | grep wowpvp-guide"
stdin, stdout, stderr = ssh.exec_command(cmd, timeout=600)
out = stdout.read().decode("utf-8", errors="replace")
err = stderr.read().decode("utf-8", errors="replace")
print(out)
if err.strip():
    print("STDERR:", err[-500:])
ssh.close()
print("部署完成")
