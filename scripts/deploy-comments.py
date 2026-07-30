# -*- coding: utf-8 -*-
"""上传划线评论功能相关文件到服务器并重建重启。"""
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
    ("app/api/comments/route.ts", "/opt/wowpvp-guide/app/api/comments/route.ts"),
    ("components/HighlightComments.tsx", "/opt/wowpvp-guide/components/HighlightComments.tsx"),
    ("app/admin/comments/page.tsx", "/opt/wowpvp-guide/app/admin/comments/page.tsx"),
    ("app/admin/comments/CommentList.tsx", "/opt/wowpvp-guide/app/admin/comments/CommentList.tsx"),
    ("app/globals.css", "/opt/wowpvp-guide/app/globals.css"),
    ("app/specs/[slug]/page.tsx", "/opt/wowpvp-guide/app/specs/[slug]/page.tsx"),
    ("app/guides/[slug]/page.tsx", "/opt/wowpvp-guide/app/guides/[slug]/page.tsx"),
]

ssh = paramiko.SSHClient()
ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
ssh.connect(HOST, username=USER, password=PASSWORD, timeout=15)

ssh.exec_command("mkdir -p /opt/wowpvp-guide/app/api/comments /opt/wowpvp-guide/app/admin/comments")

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
