# AGENTS.md — 给 AI 的项目上下文（每次新对话先读我）

> 你是接手「魔兽PVP指南」网站的 AI。本文件 + README.md 就是你的全部记忆，
> 读完即可开始工作，不要推翻已有架构另起炉灶。

## 一句话现状

Next.js 15 + TS + Tailwind v4 的中文 WoW PVP 攻略站，位于 `D:\wowpvp\wowpvp`，
功能已完整上线可用（39 专精攻略、后台编辑、三源信息聚合），已通过 build + 全路由冒烟验证。

## 必须先知道的 10 件事

1. **启动**：`npm run dev`（dev 脚本是 `scripts/dev-server.mjs` 包装器，负责把 `--host` 翻译成 Next 的 `--hostname`，**不要改回 `next dev`**，否则 Kimi 预览会挂）。双击 `start-dev.bat` 也行。
2. **Node 环境**：系统 PATH 已配置；若失效，PATH 加 `C:\Users\28293\AppData\Local\Programs\kimi-desktop\resources\resources\runtime`，npm 用 `npm.cmd`，装包用 `--registry=https://registry.npmmirror.com`。
3. **内容即文件**：攻略在 `content/specs/*.md`（39 篇，八章标准结构：一、种族天赋 二、装备属性 三、核心机制 四、输出循环 五、CD技能解析 六、位置追击与风筝 七、专精对位技巧 八、致胜策略；空章节标 *（待补充）*）和 `content/guides/*.md`（5 篇，含插件指南 addons-guide），改内容不需要动代码。管理员也可在 `/admin` 网页后台编辑（密码在 `data/admin-config.json` 的 adminPassword，默认 `wowpvp-admin`）。
4. **职业元数据与图标**：`content/meta/classes.json`（13 职业 39 专精，slug 全局唯一）。官方图标已下载到 `public/icons/`（classicon_<class>.jpg + spec_<slug>.jpg），映射在 `components/icons-manifest.ts`，重跑 `scripts/download-icons.mjs` 可补齐/刷新（幂等）。新增专精 = 加 md + classes.json 登记 + 补图标。
5. **聚合数据**：`data/aggregation/{patch-notes,nga-threads,bilibili-videos}.json`，由 `npm run aggregate` 抓取（exwind 蓝帖 / NGA 刀锋山 / B 站 UP 主），specIds 用 slug。判定参数在 `data/admin-config.json`（ngaCutoffDate 等，后台可改）。`data/skills-table.json` 是全专精关键技能一览表数据（/skills-table 页渲染，已导入腾讯文档真实数据，38/39 专精——源表无防战；更新方式：替换工作区 xlsx 后重跑 `node scripts/import-skills-table.mjs`）。`data/ptr-changes.json` 是 12.1 PTR 前瞻改动数据（/changes 页渲染，通用PVP+32专精 × 6个PTR日期；重跑 `node scripts/import-ptr-changes.mjs` 更新）。插件指南图片在 `public/uploads/addons/`（90 张已压缩，重跑 `python scripts/import-addons-guide.py` 可重新导入）。
6. **统一入口**：Markdown 渲染走 `lib/markdown.ts`（已消毒，只放行 player.bilibili.com 的 iframe）；内容读取走 `lib/content.ts`；后台读写走 `lib/admin.ts`。**不要在新页面里另写解析逻辑**。
7. **设计系统**：`app/globals.css`，暗色暖调（bg-base-900、border-base-700、accent-400 琥珀、13 个职业色工具类、.prose-wow 排版）。**禁止蓝紫渐变**。
8. **已知坑**：
   - 初稿 ~374 张飞书图片外链已失效，需在后台逐篇重新上传替换（用户知道的长期任务）。
   - B 站接口偶发 412/-352 风控，聚合脚本已做降级，重跑可补齐。
   - NGA 抓取靠 guestJs cookie，若失效需更新 `scripts/aggregate/fetch-nga.mjs`。
   - 批处理文件（.bat）必须是纯 ASCII，cmd 不认 UTF-8 中文。
9. **验证纪律**：改完跑 `npm run build`；dev server 测试完必须 kill（taskkill /T /F），不留后台进程。Git 已关联私有远程 `github.com/edogawa803/wowpvp-guide`（main 分支），改动验证通过后可提交推送。
10. **部署**：已上线！腾讯云轻量服务器 Ubuntu 24.04（119.45.127.176，大陆机房），代码在 `/opt/wowpvp-guide`，PM2 守护（`pm2 status`），Nginx 反代 80→3000，cron 每天 04:23 跑聚合。域名 wowpvp.top（大陆机房需 ICP 备案后域名才可访问，HTTPS 证书待备案通过后配置，见 DEPLOY.md）。更新流程：本地提交推送 → 服务器 `cd /opt/wowpvp-guide && git pull`（或用 paramiko 重新打包上传）→ `npm ci && npm run build && pm2 restart wowpvp-guide`。注意：public/uploads 和 data/admin-config.json 不入 git，服务器上单独维护；服务器后台密码是独立强密码（不是 wowpvp-admin）。

## 典型迭代场景怎么改

- 改攻略文字/图片/视频 → 让用户用 `/admin`，或直接编辑 `content/` 下 md
- 加新专精/新攻略 → content 加 md + classes.json 登记 + `npm run build` 验证
- 改版式/样式 → 只动 `app/` 页面组件和 `globals.css`，不动 lib
- 加聚合源 → `scripts/aggregate/` 加脚本，写 JSON 进 `data/aggregation/`，在 `app/news/page.tsx` 加分区
- 飞书源文档更新 → 替换根目录源 md，重跑 `node scripts/migrate-content.mjs`（会覆盖 content/，先备份后台手改过的内容）

## 技能数据库链接（大金井 tooltip）

- `data/spell-ids.json`：技能中文名 → 大金井技能ID（当前收录 120 个，已用 `scripts/verify-spell-ids.py` 全部验证）。
- `lib/markdown.ts` 的 `linkifySpells()` 在渲染前把正文中的【技能名】替换为 `<a href="https://db.damijing.com/spell/{id}">` 链接；代码块/行内代码不替换；未收录名称保持纯文本。
- 悬停 tooltip 由大金井官方脚本实现，`app/layout.tsx` 引入 `https://static.damijing.com/wow/open/tooltips.min.js`（API 在 open.damijing.com，CORS 为 *）。
- 样式用 href 属性选择器（`.prose-wow a[href*="db.damijing.com/spell/"]`），不要给链接加 class（rehype-sanitize 会清空）。
- 新增技能映射：编辑 `data/spell-ids.json` 后跑 `python scripts/verify-spell-ids.py` 验证名称匹配，再构建部署。
- 部分 Midnight 新技能（腐化、死灵缠绕、乾元之巅等）大金井尚未收录，暂时不链接，待数据库更新后补 ID。
- 注意：大金井要求域名白名单才能显示部分图片，需站长邮件联系 db.damijing.com 开通 wowpvp.top。
