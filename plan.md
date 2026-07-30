# 划线评论功能实施计划（2026-07-30）

## 目标
为 wowpvp.top 攻略文章页增加类似微信公众号的"划线评论"：读者选中正文文字 → 弹出"划线评论"气泡 → 匿名提交评论 → 被评论段落显示下划线标记+评论数 → 点击查看评论列表。匿名可评，带反垃圾与管理员删除能力。

## 架构决策（已定，不可更改）
- 存储：服务器文件系统 `data/comments/<pageKey>.json`（运行期数据，不入 git；pageKey = `specs--<slug>` / `guides--<slug>`）。沿用 lib/admin.ts 的 readJsonFile/writeJsonFile 容错模式。
- API：Next.js Route Handler（服务器 PM2 `next start` 支持），`export const dynamic = "force-dynamic"`。
- 前端：单客户端组件 `components/HighlightComments.tsx`，挂载在 specs/guides 文章页；客户端 DOM 高亮（不动 SSG 渲染管线）。
- 鉴权：公开读/匿名写；删除走现有 `isAdminAuthed()` cookie。
- 反垃圾：IP 内存限流（PM2 单进程有效）+ 长度限制 + 基础违禁词。

## Stage 1 — 实现（委派 coder：划线评论开发）
新建：
1. `app/api/comments/route.ts` — GET(page) 返回分组评论；POST(page, quote, text, nickname?) 匿名提交（校验+限流+违禁词）；DELETE(page, id) 管理员删除。
2. `components/HighlightComments.tsx` — 全部交互：划词气泡、评论表单弹层、高亮渲染、评论查看弹层、右下角"评论"浮动按钮（含孤立评论兜底）。
3. `app/admin/comments/page.tsx` + `app/admin/comments/CommentList.tsx` — 管理端评论列表与删除。
修改：
4. `app/specs/[slug]/page.tsx`、`app/guides/[slug]/page.tsx` — 正文容器加 `data-article`，挂载 `<HighlightComments page="...">`。
5. `app/globals.css` — 高亮/气泡/弹层样式（沿用暗色暖调 base/accent 变量）。
6. `.gitignore` — 加 `data/comments/`。

## Stage 2 — 验证（Orchestrator 自验，二元门禁）
- `npm run build` 通过
- dev server 起服 → curl 测 POST/GET/DELETE 全链路（含限流触发、违禁词拦截、非管理员删除 401）
- 测试后 taskkill 干净 dev server

## Stage 3 — 部署（Orchestrator 执行）
- git 提交推送（GitHub 偶发被墙，失败重试）
- paramiko 上传改动文件 → 服务器 npm run build + pm2 restart wowpvp-guide
- curl 验证线上 API 与页面

## 行为细则
- 选中正文 4–200 字符才出现气泡；选区必须在 [data-article] 内。
- 高亮按 quote 精确匹配（空白归一化），支持跨 DOM 文本节点；重叠跳过；找不到的 quote 不高亮但评论仍列在浮动面板。
- 昵称可填（≤20字，localStorage 记忆），默认"匿名玩家"；评论 ≤500 字。
- 限流：同 IP 10 分钟 5 条、每天 30 条（超限返回 429 中文提示）。
- 时间显示相对时间（x分钟前/x小时前/x天前）。
- 样式：暗色暖调，高亮用 accent 虚线下划线+评论数小角标，不破坏现有排版与 SpellTooltips（[data-spell-id] 悬停）共存。
