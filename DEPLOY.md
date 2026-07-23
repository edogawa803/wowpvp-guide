# 公网部署指南（DEPLOY）

本站包含后台编辑功能（需要写服务器本地文件），因此**必须部署到一台常驻运行的服务器**，不能用 Vercel/Netlify/GitHub Pages 这类无状态静态托管。

## 总流程（预计 1~2 周，主要是等备案）

```
① 注册域名 → ② 买云服务器 → ③ 提交ICP备案（与④并行）→ ④ 部署到服务器 → ⑤ 域名解析+HTTPS → 上线
```

## ① 注册域名（10 分钟）

- 腾讯云 / 阿里云 / 火山引擎均可，搜一个简短好记的域名（如 wowpvp.cn / wowpvp.com）
- 想好名字先查一遍有没有被占用；.cn/.com 首年通常几十元

## ② 买云服务器（10 分钟）

- 推荐腾讯云或阿里云的**轻量应用服务器**：2核2G 起步，新客约 99~199 元/年
- 系统镜像选 **Ubuntu 22.04 / 24.04**
- 买好后记录：公网 IP、root 密码（或密钥）

## ③ ICP 备案（必须，1~2 周）

- 在中国大陆用域名对外提供服务**必须备案**，否则运营商会拦截访问
- 在你买服务器的云平台找「备案」入口，按指引提交身份证、域名、网站名称（如「魔兽PVP指南」）
- **和部署并行进行，不要等**

## ④ 部署到服务器（30 分钟，可让 Agent 代劳）

SSH 登录服务器后：

```bash
# 1. 安装 Node.js 20+
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs nginx

# 2. 上传代码（二选一）
#    方式A：本地 git push 到私有仓库，服务器 git clone
#    方式B：本地打包后用 scp 上传（排除 node_modules）
#      本地执行：tar czf wowpvp.tar.gz --exclude=node_modules --exclude=.next .
#      scp wowpvp.tar.gz root@服务器IP:/opt/
cd /opt && tar xzf wowpvp.tar.gz && mv wowpvp wowpvp-guide || true
cd /opt/wowpvp-guide

# 3. 安装依赖 + 生产构建
npm ci --registry=https://registry.npmmirror.com
npm run build

# 4. PM2 守护进程（开机自启、崩溃自重启）
sudo npm i -g pm2
pm2 start ecosystem.config.js
pm2 save && pm2 startup

# 5. Nginx 反代（把 deploy/nginx-wowpvp.conf 里的域名改掉）
sudo cp deploy/nginx-wowpvp.conf /etc/nginx/conf.d/wowpvp.conf
sudo nginx -t && sudo systemctl reload nginx

# 6. 定时聚合（每天凌晨抓一次蓝帖/NGA/B站）
crontab -e
# 加一行：23 4 * * * cd /opt/wowpvp-guide && /usr/bin/npm run aggregate >> /var/log/wowpvp-aggregate.log 2>&1
```

## ⑤ 域名解析 + HTTPS

1. 域名控制台加 **A 记录**：`@` 和 `www` 都指向服务器公网 IP
2. 备案通过后：
```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d 你的域名 -d www.你的域名   # 免费HTTPS，自动续期
```
3. 浏览器访问 `https://你的域名` 即可

## 上线后必做（安全）

- **立刻改后台密码**：编辑服务器上 `data/admin-config.json`，加 `"adminPassword": "你的强密码"`（默认是 `wowpvp-admin`，公网必须改）
- 云服务器安全组只放行 22（SSH，可限制你的IP）、80、443
- 定期备份 `content/`、`data/`、`public/uploads/`（攻略和上传图都在这三个目录）

## 后续更新流程

```
本地改好 → git push（或重新打包 scp）→ 服务器 git pull → npm run build → pm2 restart wowpvp-guide
```

## 临时方案（不买服务器也能给别人演示）

内网穿透工具（cpolar / natapp / 花生壳）把本地 `npm run dev` 暴露成临时公网链接，适合给朋友看一眼，不适合正式运营。
