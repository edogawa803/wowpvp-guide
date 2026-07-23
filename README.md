# 魔兽PVP指南 — 使用与维护手册

纯中文魔兽世界 PVP 攻略网站（当前内容：12.1 至暗之夜 S1 赛季全专精指南）。

## 快速开始

```bash
start-dev.bat      # 双击启动（Windows，自动配置 Node 环境，默认 http://localhost:3000）
start-dev.bat 7100 # 指定端口
npm run dev        # 或手动启动（需先自行配置 Node.js 环境）
npm run build      # 生产构建
npm run aggregate  # 运行信息聚合（exwind蓝帖 / NGA精华帖 / B站UP主视频）
```

## 目录结构

```
app/                 页面与 API 路由
  page.tsx           首页（职业导航）
  classes/           职业总览（13 职业 × 39 专精）
  specs/[slug]/      专精详情页（章节导航 + 版本改动/社区精华/推荐视频栏目）
  guides/            通用攻略（装备获取/强度排行/种族选择/常用网站）
  news/              资讯聚合页
  admin/             管理后台（需登录）
  api/               搜索与后台 API
components/          共享组件（SiteHeader/SiteFooter/ClassCard/SpecBadge/SearchBox + admin/）
content/             攻略内容（管理员维护的核心数据）
  specs/*.md         39 个专精攻略（frontmatter: title/classId/specId/role/updated/order）
  guides/*.md        4 篇通用攻略
  meta/classes.json  13 职业元数据（职业色、专精列表）
data/
  admin-config.json  赛季、NGA判定日期、B站UP主、后台密码
  aggregation/*.json 聚合结果（patch-notes / nga-threads / bilibili-videos）
lib/                 markdown.ts（安全渲染）/ content.ts（内容读取）/ admin.ts（后台读写）
scripts/
  migrate-content.mjs    从飞书导出 md 重新生成 content/（幂等，可复用）
  aggregate/             聚合脚本（fetch-exwind / fetch-nga / fetch-bilibili / run-all）
public/uploads/      后台上传的图片
```

## 管理员日常操作

1. **登录后台**：访问 `/admin`，默认密码 `wowpvp-admin`。
   修改密码：编辑 `data/admin-config.json` 添加 `"adminPassword": "新密码"`。
2. **更新攻略（文字/图片/视频）**：后台首页点任意攻略的「编辑」→ 左侧改 Markdown、右侧实时预览 → 工具栏可插入图片（上传到 `public/uploads/`）或 B 站视频（输入 BV 号自动嵌入）→ 保存即生效，无需重启。
3. **聚合信息**：
   - 自动：运行 `npm run aggregate`（可设为每天定时运行）。三个源相互独立，单个失败不影响其他。
   - 手动：后台「聚合数据管理」可增删任意条目、给条目勾选所属专精。
   - NGA 判定规则：后台修改「NGA 精华帖判定起始日期」（如 2026-07-01），下次聚合只保留该日期后的帖子；「当前赛季」文本同样在后台改。
4. **B 站风控**：B 站接口偶发 412/-352 风控，表现为某 UP 主本次无数据，重跑 `npm run aggregate` 通常可补齐；UP 主的 mid 已自动解析并保存，不会重复解析。

## 迭代维护约定（防冗余）

- **内容只改 `content/` 与 `data/`**，代码不需要动；新增专精攻略只需在 `content/specs/` 加 md 文件并在 `content/meta/classes.json` 登记。
- Markdown 渲染统一走 `lib/markdown.ts`，内容读取统一走 `lib/content.ts`，不要在新页面里另写解析逻辑。
- 专精 slug 全局唯一（如 `death-knight-unholy`），聚合数据的 `specIds` 优先使用 slug。
- 飞书源文档更新后，替换根目录的源 md 并重跑 `node scripts/migrate-content.mjs` 可全量再生成（会覆盖 `content/`，后台手工改过的内容请先备份）。
- 每次迭代后跑一遍 `npm run build` 验证，删除不再使用的组件/脚本。

## 已知事项

- 初稿中约 374 张图片是飞书内部链接，公网无法加载，需在后台编辑时逐篇重新上传替换（编辑器有图片上传按钮）。
- 强度排行页的 2 张分布图同理。
- 本站为非官方粉丝站点，与暴雪娱乐无关。
