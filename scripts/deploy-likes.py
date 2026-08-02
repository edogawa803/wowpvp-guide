# -*- coding: utf-8 -*-
"""部署划线评论点赞功能：API likes 字段 + PATCH 接口 + 前端排序/按钮 + 管理端赞数。"""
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
    ("app/globals.css", "/opt/wowpvp-guide/app/globals.css"),
    ("app/admin/comments/page.tsx", "/opt/wowpvp-guide/app/admin/comments/page.tsx"),
    ("app/admin/comments/CommentList.tsx", "/opt/wowpvp-guide/app/admin/comments/CommentList.tsx"),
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
err = stderr.read().decode("utf-8", errors="replace")
if err.strip():
    print("STDERR:", err[:300])
ssh.close()
print("部署完成")
