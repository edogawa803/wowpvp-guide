# AGENTS.md — 给 AI 的项目上下文（每次新对话先读我）

> 你是接手「魔兽世界PVP竞技场指南」网站的 AI。本文件 + README.md 就是你的全部记忆，
> 读完即可开始工作，不要推翻已有架构另起炉灶。

## 一句话现状

Next.js 15 + TS + Tailwind v4 的中文 WoW PVP 攻略站，位于 `D:\wowpvp\wowpvp`，
功能已完整上线可用（33 专精攻略、后台编辑、三源信息聚合），已通过 build + 全路由冒烟验证。

## 必须先知道的 10 件事

1. **启动**：`npm run dev`（dev 脚本是 `scripts/dev-server.mjs` 包装器，负责把 `--host` 翻译成 Next 的 `--hostname`，**不要改回 `next dev`**，否则 Kimi 预览会挂）。双击 `start-dev.bat` 也行。
2. **Node 环境**：系统 PATH 已配置；若失效，PATH 加 `C:\Users\28293\AppData\Local\Programs\kimi-desktop\resources\resources\runtime`，npm 用 `npm.cmd`，装包用 `--registry=https://registry.npmmirror.com`。
3. **内容即文件**：攻略在 `content/specs/*.md`（33 篇，八章标准结构：一、种族天赋 二、装备属性 三、核心机制 四、输出循环 五、CD技能解析 六、位置追击与风筝 七、专精对位技巧 八、致胜策略；空章节标 *（待补充）*；2026-08-06 下架坦克专精（防战/防骑/守护德）与增辉唤魔师，龙/鹤僧合并为 monk-mistweaver「织雾武僧」、白/黑戒律合并为 priest-discipline「戒律牧师」，合并页内用 ### 子标题区分流派，旧 slug 在 next.config.ts 配了 301）和 `content/guides/*.md`（5 篇，含插件指南 addons-guide），改内容不需要动代码。管理员也可在 `/admin` 网页后台编辑（密码在 `data/admin-config.json` 的 adminPassword，默认 `wowpvp-admin`）。
4. **职业元数据与图标**：`content/meta/classes.json`（13 职业 33 专精，slug 全局唯一）。官方图标已下载到 `public/icons/`（classicon_<class>.jpg + spec_<slug>.jpg），映射在 `components/icons-manifest.ts`（手工维护，新增/删除专精时同步改）。专精图标已改为**官方 DBC 数据**（ChrSpecialization.SpellIconFileID → ManifestInterfaceData.FileName → render CDN），重跑 `python scripts/fix-spec-icons.py` 可全部刷新（脚本内含 slug→官方 SpecID 映射，噬灭 DH=1480 按中文名反查）；`scripts/download-icons.mjs` 的旧“猜技能图标”方案已废弃。新增专精 = 加 md + classes.json 登记 + 在 fix-spec-icons.py 加 SpecID 后重跑。
5. **聚合数据**：`data/aggregation/{patch-notes,nga-threads,bilibili-videos}.json`，由 `npm run aggregate` 抓取（exwind 蓝帖 / NGA 刀锋山精华（recommend=1）/ B 站 UP 主），specIds 用 slug。判定参数在 `data/admin-config.json`（ngaCutoffDate 等，后台可改）。/news 页**展示限量**：exwind 最近 4 条、NGA 精华最近 3 条、B 站按 UP 主分组各取最近 3 个（在 `app/news/page.tsx` 顶部 slice/分组逻辑）。**注意 /news 是构建期静态页，聚合数据更新后必须重新 `npm run build` 才生效**（服务器 cron 聚合后需跟 build+restart）。`data/ptr-changes.json` 是 12.1 PTR 前瞻改动数据（/changes 页渲染，通用PVP+32专精 × 6个PTR日期；重跑 `node scripts/import-ptr-changes.mjs` 更新）。插件指南图片在 `public/uploads/addons/`（90 张已压缩，重跑 `python scripts/import-addons-guide.py` 可重新导入）。
6. **统一入口**：Markdown 渲染走 `lib/markdown.ts`（已消毒，只放行 player.bilibili.com 的 iframe）；内容读取走 `lib/content.ts`；后台读写走 `lib/admin.ts`。**不要在新页面里另写解析逻辑**。
7. **设计系统**：`app/globals.css`，暗色暖调（bg-base-900、border-base-700、accent-400 琥珀、13 个职业色工具类、.prose-wow 排版）。**禁止蓝紫渐变**。
8. **已知坑**：
   - 初稿 ~374 张飞书图片外链已失效，需在后台逐篇重新上传替换（用户知道的长期任务）。
   - B 站接口偶发 412/-352 风控，聚合脚本已做降级，重跑可补齐。
   - NGA 抓取靠 guestJs cookie，若失效需更新 `scripts/aggregate/fetch-nga.mjs`。
   - 批处理文件（.bat）必须是纯 ASCII，cmd 不认 UTF-8 中文。
9. **验证纪律**：改完跑 `npm run build`；dev server 测试完必须 kill（taskkill /T /F），不留后台进程。Git 已关联私有远程 `github.com/edogawa803/wowpvp-guide`（main 分支），改动验证通过后可提交推送。
10. **部署**：已上线！腾讯云轻量服务器 Ubuntu 24.04（119.45.127.176，大陆机房），代码在 `/opt/wowpvp-guide`，PM2 守护（`pm2 status`），Nginx 反代 443→3000（**HTTPS 证书已用 Certbot 配好**，80 端口重定向 443；AGENTS 旧文「证书待配置」已过时）。**注意：服务器 /opt/wowpvp-guide 不是 git 仓库**，更新靠 paramiko 上传改动文件 → `npm run build` → `pm2 restart wowpvp-guide`（scripts/deploy-*.py 模式）。cron 每天 12:00 跑聚合+构建+重启，12:30 刷新浏览量+构建+重启。public/uploads 和 data/admin-config.json 不入 git，服务器上单独维护；服务器后台密码是独立强密码（不是 wowpvp-admin）。

## 典型迭代场景怎么改

- 改攻略文字/图片/视频 → 让用户用 `/admin`，或直接编辑 `content/` 下 md
- **content/specs/*.md 有任何提交后** → 重跑 `python scripts/gen-section-updates.py` 重新生成 `data/spec-section-updates.json`（章节目录 NEW 徽章数据源，近 3 天更新的章节标 NEW），与内容一起提交
- 加新专精/新攻略 → content 加 md + classes.json 登记 + `npm run build` 验证
- 改版式/样式 → 只动 `app/` 页面组件和 `globals.css`，不动 lib
- 改导航 → `components/SiteHeader.tsx` 的 navItems（当前顺序：首页/职业攻略/近期改动/装备指南/插件指南/资讯聚合）；移动端汉堡菜单是客户端组件 `components/MobileNav.tsx`（md 断点切换）
- 加聚合源 → `scripts/aggregate/` 加脚本，写 JSON 进 `data/aggregation/`，在 `app/news/page.tsx` 加分区
- 飞书源文档更新 → 替换根目录源 md，重跑 `node scripts/migrate-content.mjs`（会覆盖 content/，先备份后台手改过的内容）
- 飞书在线文档按章导入（推荐，不再靠手动导出 md）→ 用 lark-cli（本地安装在 `.tmp/larkcli/`，`node .tmp/larkcli/scripts/run.js`，已完成应用配置+bot 授权，配置在 ~/.config/lark-cli；二进制重装见 install.js 手动解压流程，npm 全局安装会因缺 powershell 失败）`docs +fetch --api-version v2 --doc <wiki链接> --scope outline` 拿章节目录，再 `--scope section --start-block-id <h1-id> --doc-format markdown` 按章拉取存 `.tmp/feishu/chN.md`，然后跑 `python scripts/import-feishu-ch1-5.py`（章节按关键词映射到网站八章标准，注意飞书"七致胜/八对位"与网站"七对位/八致胜"顺序不同；天赋图自动下载压缩到 public/uploads/talents/<slug>-talents.jpg）。部署用 `scripts/deploy-feishu-ch1-5.py`

## 技能 tooltip（自建官方数据卡片）

- 数据来源：wago.tools 的游戏客户端 DBC 数据（12.1 最新 build，zhCN 简体中文，与 wowhead 同源；wowhead 在大陆被墙不可用）。**大金井方案已废弃**（错误多、ID 过期，如痛苦无常旧 ID 316099 在 12.1 已不存在）。
- `data/spell-ids.json`：技能中文名 → 官方 spell ID（当前 133 个，含 15 个 Midnight 新技能；`data/spell-ids-resolved.json` 记录反查候选供复核）。注意 key 是攻略原文用词，可能与官方名不同（如 魂割索命→割魂索命 377514、棱光冲击→棱彩飞弹 1295923）；tooltip 卡片显示官方名。
- `data/spell-tooltips.json`：每个 ID 的 {name, desc, cost, castTime, range, cooldown, duration, icon}，由 `scripts/fetch-spell-tooltips.py` 生成。
- 渲染链路：`lib/markdown.ts` 的 `linkifySpells()` 把【技能名】转成 `<span data-spell-id="{id}" class="spell-tip">`（代码块不替换）→ 客户端组件 `components/SpellTooltips.tsx`（挂在 app/layout.tsx，事件委托）悬停显示卡片。样式在 globals.css 的 `.spell-tip` / `.spell-tip-card`。
- 图标：spellmisc.SpellIconFileDataID → ManifestInterfaceData 查图标名 → `https://render.worldofwarcraft.com/us/icons/56/{name}.jpg`（暴雪官方 CDN，大陆直连）。
- 更新数据：重跑 `python scripts/fetch-spell-tooltips.py`（断点续跑，缓存在 scripts/spell-cache/，不在 git 内；支持 `--max-seconds N` 限时）；新增技能先跑 `python scripts/resolve-missing-spells.py` 按名反查 ID 并人工复核。wago 接口要点：`/api/db2-find/{table}?filter[{field}]=exact:{值}&locale=zhCN` 快；`/db2/{table}` 需 X-Inertia 头（version 从页面 data-page JSON 提取）；filter 默认模糊匹配，必须加 `exact:` 前缀，否则小 ID 会卡死。
- 描述变量已渲染：$s/$t/$d/$<id>s/${算式}/$?条件[]/$@spelldesc 递归引用；伤害类技能显示 AP/SP 系数（如"211.8%攻击强度"），因 12.1 客户端不再存绝对数值。个别描述仍有空值缺口（官方数据本身如此）。
- 已知取舍：消耗只显示主消耗行；符文能量/恶魔之怒/痛苦值 ÷10；瞄准射击图标手工兜底（ICON_OVERRIDES）。

## 划线评论（匿名划词评论）

- 用法：攻略正文（`[data-article]` 区域）选中 4–200 字 → 气泡 → 写评论（昵称可选，默认"匿名玩家"，存 localStorage）；高亮带角标，点击看该处评论；右下角浮动按钮开全部评论抽屉；原文改动后孤立高亮标"原文已更新"。
- API：`app/api/comments/route.ts` — GET(?page=specs/xxx) / POST{page,quote,text,nickname?} / PATCH{page,id,delta:±1}（点赞/取消，独立宽松限流 10 分钟 60 次）/ DELETE(?page&id，需管理员 cookie)。page 白名单正则 `^(specs|guides)/[a-z0-9][a-z0-9-]*$`；quote 4–200、text 1–500、昵称≤20。评论含 likes 字段，旧数据读取时自动补 0。
- 数据存服务器 `data/comments/<pageKey>.json`（`/` 换成 `--`），运行期生成、不入 git（.gitignore 已排除）、部署不覆盖。PM2 重启后内存限流清零（可接受）。
- 限流/违禁词在 route.ts 顶部常量（评论 IP 10 分钟 5 条 + 每天 30 条；点赞 10 分钟 60 次；违禁词表含代练/外挂/博彩等）。
- 前端组件 `components/HighlightComments.tsx`：划词气泡、跨 DOM 节点高亮（归一化空白匹配、splitText 包裹 sup.hl-count 角标、unwrap 重建）、抽屉。点赞：localStorage `hl_likes` 记录已赞 id（每浏览器每评论一次、可再点取消），乐观更新失败回滚；**组内评论按赞数降序（同赞按时间），抽屉分组按组总赞数降序**，摘要显示获赞最多的评论。样式 globals.css `.hl-*`（点赞按钮 `.hl-like-btn`）；z-index 9000，低于 spell-tip-card 的 9999，与技能 tooltip 共存（只操作文本节点，不用 innerHTML）。
- 管理入口：`/admin/comments`（未登录 307 到 /admin），按赞数排序、可删除。部署用 `python scripts/deploy-likes.py`（或旧的 deploy-comments.py）。

## 访问统计与首页热度/NEW（GoatCounter 自托管，2026-09-08 接入）

- 统计：GoatCounter v2.7.0（单二进制 + SQLite），systemd 服务 `goatcounter.service`，监听 127.0.0.1:8081，Nginx 443 的 `/stats/` 反代。后台 https://wowpvp.top/stats/（admin@wowpvp.top，密码问用户/私存）。DB 在 `/opt/goatcounter/goatcounter.sqlite3`，**需纳入备份**。跟踪脚本在 `app/layout.tsx`（`data-goatcounter="https://wowpvp.top/stats/count"`）。curl 等爬虫 UA 会被自动丢弃。
- 首页/职业页职业卡片的「🔥 热度」= 旗下专精页历史浏览量合计，专精行内「🔥1.3万」为该专精页自己的历史浏览量（≥1万显示 X.X万 紧凑格式）。数据源 `data/pageviews.json`（**服务器生成、不入 git**），由 `scripts/update-pageviews.py` 汇总：GoatCounter hit_stats 全量 + Nginx 日志中 2026-09-08 16:45（统计接入时刻）之前的页面访问，与旧值逐路径取 max 保证只增不减；脚本内 `PROBE_RE` 过滤扫描器探测路径（wp-login/xmlrpc/.git/.env 等）。服务器 cron 每天 12:30 刷新后重建。注意：真实用户 UA 分布已分析确认无大规模伪装爬虫，勿再随意加 UA 过滤。
- **首页 NEW 徽章数据源已改**：`getSpecUpdatedMap()` 不再用 frontmatter.updated（会被批量改动带偏，导致 33 专精全亮），改用 `data/spec-section-updates.json` 各章节最新日期（7 天窗口，与章节目录 NEW 同源）；该 json 由 `python scripts/gen-section-updates.py` 在 content/specs 提交后重跑生成。
