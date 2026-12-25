# 火法图文攻略与天梯查询测试

测试分支 `preview/fire-guide-ladder`。可直接部署这个分支验证，现有火法正文和原链接都保留。

## 部署

依赖有变化，使用 Node.js 20 或更新版本，在独立的测试目录安装和构建。

```sh
git clone --branch preview/fire-guide-ladder --single-branch https://github.com/edogawa803/wowpvp-guide.git wowpvp-guide-preview
cd wowpvp-guide-preview
npm ci --include=dev
npm run test:lab
npm run build
npm run start -- -H 127.0.0.1 -p 3218
```

也可以按站点现有流程同步这个分支的变更文件，再安装依赖、构建并重启对应的 Next.js 服务。保留服务器已有的攻略内容、上传图片、聚合数据、评论和后台配置。需要同时部署 `app/api/v1`、`lib/ladder` 和 `data/ladder-trees.json`，反向代理应将两个 API 路径转发给 Next.js。

## 验收入口

| 路径 | 重点 |
| --- | --- |
| `/specs/mage-fire/illustrated` | 切换燃烧、火焰冲撞和平稳期。对比站位，放大天赋图，复制天赋码。右上角可返回原文。 |
| `/lab?spec=mage-fire&bracket=3v3&view=tree#talents` | 检查欧美服合榜、地区标记、角色切换、天赋树、全身装备和玩家对比。 |
| `/lab?spec=mage-frost&bracket=shuffle#talents` | 检查单排轮斗和切换专精。 |
| `/lab#basics` | 打开基础教学，检查目录、图解和练习。 |

## 天梯数据

- 服务器通过 HTTPS 读取 `worldofwarcraft.blizzard.com` 上公开的欧美服天梯和英雄榜，不需要配置 Battle.net 密钥。浏览器从 `render.worldofwarcraft.com` 加载游戏图标。非必需的技能译名由服务端向 `nether.wowhead.com` 查询，取不到时保留原名。
- 普通请求复用十分钟内的进程内缓存。手动刷新最短间隔一分钟。合榜按评分降序选同专精最多五名，单服不完整或角色资料有变时页面会提示。上游页面格式与服务器网络都会影响查询结果。
- 启动后可在另一终端运行 `node scripts/test-ladder.mjs 3218` 检查真实天梯接口。使用其他端口时替换数字。天梯不足五人或上游限流时，检查 `/api/v1/leaderboards/3v3/mage-fire?view=roster` 返回的 `data.sources` 和错误提示。
- 本地天赋树定义来自 [Raidbots](https://www.raidbots.com/developers)。补丁更新后可运行 `npm run update:trees`，核对数据、运行测试，再重新构建。
