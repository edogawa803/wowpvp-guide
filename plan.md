# 魔兽世界PVP攻略中文网站 — 执行计划

## 目标
纯中文 WoW PVP 攻略网站（12.1 至暗之夜 S1），包含：
- 按职业/专精分类的攻略（39 个专精，内容来自 `12.1至暗之夜S1赛季PVP全专精指南.md`）
- 管理员可在浏览器中便捷更新攻略（文字 / 图片 / 视频）
- 信息聚合：exwind 蓝帖职业改动（专精页单独栏目）、NGA 刀锋山精华帖（管理员设定时间判定）、B站特定UP主视频更新
- UI 参考 skill-capped（职业分类）/ mvqdh（章节排布）/ rudarz（落地页质感），全中文
- 代码可迭代、避免冗余

## 技术选型
- Next.js (App Router) + TypeScript + Tailwind CSS，纯自托管，`npm run dev` 可预览
- 内容即数据：`content/` 下 Markdown + frontmatter，管理员通过 /admin 页面在浏览器编辑保存（API route 写文件）
- 聚合脚本：`scripts/aggregate/` 抓取 exwind / NGA / bilibili → `data/aggregation/*.json`，管理员可在 /admin 手动增补与设置判定参数
- 低饱和暖色暗色设计，避免蓝紫渐变

## 数据契约（所有子代理必须遵守）
- `content/specs/<slug>.md` — 每专精一个文件，frontmatter: `title, classId, specId, role(dps/healer/tank), updated, order`
- `content/guides/<slug>.md` — 通用攻略（装备获取、常用网站、种族选择、强度排行）
- `content/meta/classes.json` — 13 职业元数据（id、中文名、颜色、专精列表、slug 映射）
- `data/aggregation/patch-notes.json` — `[{id,date,title,url,source,specIds[],contentHtml/summary}]`
- `data/aggregation/nga-threads.json` — `[{id,title,url,author,date,specIds[],digest}]`
- `data/aggregation/bilibili-videos.json` — `[{bvid,title,url,cover,upName,mid,date,duration}]`
- `data/admin-config.json` — `{ ngaCutoffDate, currentSeason, bilibiliUps:[{name,mid}] }`
- 共享组件（由首页代理创建，其他代理直接 import）：`components/ClassCard.tsx`, `components/SpecBadge.tsx`, `components/SiteHeader.tsx`, `components/SiteFooter.tsx`
- Markdown 渲染统一走 `lib/markdown.ts`（scaffold 提供）；内容读取统一走 `lib/content.ts`

## 阶段划分
- 阶段1（并行）：
  - A. 项目脚手架 + 设计系统 + 布局 + lib（markdown/content）
  - B. 内容管线：解析 MD → content/（39 专精 + 通用攻略 + classes.json）
- 阶段2（并行，依赖阶段1）：
  - C. 首页 + 职业/专精导航 + 共享卡片组件
  - D. 专精详情页（章节化 + 版本改动栏目 + NGA帖 + B站视频区块）
  - E. 管理后台 /admin（Markdown 编辑、图片/视频嵌入、聚合数据管理、参数设置）
  - F. 聚合脚本（exwind / NGA / bilibili）+ 资讯聚合页
  - G. 通用攻略页（装备/排行/种族/网站）+ 全站搜索
- 阶段3：集成审查 + 修复 + `npm run build` 验证 + 去冗余
