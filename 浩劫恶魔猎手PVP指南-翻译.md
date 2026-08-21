---
title: "浩劫恶魔猎手"
classId: "demon-hunter"
specId: "havoc"
role: "dps"
updated: 2026-08-20
order: 99
---

# 浩劫恶魔猎手

## 引言

欢迎来到 Mvqdh 恶魔猎手 PVP 攻略。这篇攻略会比我以往做过的任何内容都更加深入。除了像以往视频里那样讲解标准的输出循环、爆发和最优配装之外，我还会深入剖析一些**此前从未公开过**的内容——大到如何选定击杀目标、如何识别获胜条件，小到如何在拆火的同时利用大多数人不知道的技巧为自己创造优势。在这篇攻略里，你将通过文字、图片和视频全方位学习这些内容，因为我相信最好的学习方式之一，就是亲眼看到所讲解的东西在实战中打出来。

### 关于我

大家通常叫我 Mvq。我从暗影国度第一赛季起就只玩恶魔猎手这一个职业，自那以后一直是世界天梯分最高的恶魔猎手，而且经常是世界天梯分最高的**玩家**，也被绝大多数同行认为是世界最强的恶魔猎手。

（原文此处附天梯排名表）

我参加过 AWC 并取得了不错的成绩，在巨龙时代拿到过 VOID 单排轮斗锦标赛亚军，还登上过 Gamescom 的大舞台并拿到亚军。

（原文此处附 Gamescom 现场照片）

### 如何使用这篇攻略

这篇攻略的信息密度非常高，你很难一次性全部消化吸收。因此我建议你一边持续阅读，一边把读到的内容运用到实战中去，这样最终你就能掌握我打游戏时所用的那套思考方式。这篇攻略的终极目标是授人以渔，而不仅仅是给你一条鱼。这一点稍后还会详谈。

使用顶部的**专精切换开关**可以在浩劫和噬灭两个专精之间切换——两个专精内容有差异的章节，会根据你的选择显示对应内容。

## 一、种族天赋

1. 种族：（原文未涉及，待补充）
2. 天赋

### 万奥宝典（Omnium Folio）

> **万奥宝典**（更新于 2026-06-19）：12.0.7 补丁加入了万奥宝典系统。下面这套选择的逻辑是：我们要优先初始伤害而非持续伤害，因为火焰符文的每分钟触发次数（PPM）为 9，这意味着我们会频繁地刷新覆盖掉 DoT。需要特别注意的是，万奥宝典在 PVP 中强度极低。

五个符文选择：

- 【释放烈焰符文】（[Rune of Unleashed Fire](https://www.wowhead.com/spell=1286970/rune-of-unleashed-fire)）
- 【山猫般迅捷符文】（[Rune of Lynxlike Reflexes](https://www.wowhead.com/spell=1279605/rune-of-lynxlike-reflexes)）
- 【萦绕符文】（[Rune of Lingering](https://www.wowhead.com/spell=1287555/rune-of-lingering)）
- 【大师诡诈符文】（[Rune of Masterful Cunning](https://www.wowhead.com/spell=1279612/rune-of-masterful-cunning)）
- 【过载符文】（[Rune of Overload](https://www.wowhead.com/spell=1279614/rune-of-overload)）

### 天赋构筑总述

新套装效果把可行的天赋树限制得很死，这意味着魔殇（Fel-Scarred）目前基本不可行。

### 奥达奇收割者（Aldrachi Reaver）

| 名称 | PVP 天赋 | 导入 |
| --- | --- | --- |
| 奥达奇收割者 | 血月、瞥视 | 见下方导入代码 |

```Plain Text
CEkAp/epaxe7D0A403L+Tvk0iygZmZMjxMjZmJDzAAAAAAAmFjZbMzMzsNzMWmZMjlZGmZbmlZWmlZmZW2mlppZMzYGLAAAAAAIAzMzMYAIAAwA
```

在 Midnight 版本，这个英雄天赋专精曾被大幅削弱：【战斗快感】（[Thrill of the Fight](https://www.wowhead.com/spell=442686/thrill-of-the-fight)）被削成了一个拉胯的急速增益，【奥达奇之怒】（[Fury of the Aldrachi](https://www.wowhead.com/spell=442718/fury-of-the-aldrachi)）也被加上了 8 目标上限，这意味着它在面对带宠物的职业时明显变弱。

然而，在奥达奇收割者吃到一波非常激进的加强之后，这个专精成了毫无争议的赢家。它不仅总伤更高——事实上它很可能是**全近战里伤害最高的专精**——而且还硬得离谱：【孤军奋战】（[Army unto Oneself](https://www.wowhead.com/spell=442714/army-unto-oneself)）提供被动减伤，【破碎之魂】（[Broken Spirit](https://www.wowhead.com/spell=1272143/broken-spirit)）产出大量灵魂碎片带来可观的被动回血。同时你的机动性也无出其右，这得益于【无拘突袭】（[Unhindered Assault](https://www.wowhead.com/spell=444931/unhindered-assault)）。

### PVP 天赋选择逻辑

我推荐你用这套构筑应对所有对局。常驻 PVP 天赋是【瞥视】（[Glimpse](https://www.wowhead.com/spell=354489/glimpse)）和【血月】（[Blood Moon](https://www.wowhead.com/spell=355995/blood-moon)）——值得一提的是，血月最近被改成了固定概率掉落一个大型灵魂碎片，这是个很受欢迎的改动，因为它让我们的强度更加稳定。

第三格可以按局势在【反转魔法】、【拘押】（[Detainment](https://www.wowhead.com/spell=205596/detainment)）和【伊利丹之握】（[Illidan's Grasp](https://www.wowhead.com/spell=205630/illidans-grasp)）之间三选一。我选 PVP 天赋的依据是自己的**输的条件**：如果我觉得会输在控制上，我就带【反转魔法】（[Reverse Magic](https://www.wowhead.com/spell=205604/reverse-magic)）；如果我觉得会输在伤害上（被伤害灌死），我就带【伊利丹之握】或者【拘押】。最近这段时间我个人非常偏爱拘押。

如果你面对的阵容里你谁都打断不到，可以把【恶魔口套】（[Demon Muzzle](https://www.wowhead.com/spell=1266329/demon-muzzle)）换成【强化苦难符印】（[Improved Sigil of Misery](https://www.wowhead.com/spell=320418/improved-sigil-of-misery)）或者【燃尽】（[Burn It Out](https://www.wowhead.com/spell=1266316/burn-it-out)）。【燃尽】专门针对 DK 和暗牧时更好，除此之外【强化苦难符印】更好。

你还可以根据对局长短在【漆黑】（[Pitch Black](https://www.wowhead.com/spell=389783/pitch-black)）和【长夜】（[Long Night](https://www.wowhead.com/spell=389781/long-night)）之间切换。单排轮斗我推荐常驻【长夜】，因为轮斗的场次很少超过 2 分钟。

### 魔殇（Fel-Scarred）

| 名称 | PVP 天赋 | 导入 |
| --- | --- | --- |
| 魔殇 | 血月、瞥视 | 见下方导入代码 |

```Plain Text
CEkAp/epaxe7D0A403L+Tvk0iaAzMjZMzMjZmJDDAAAAAAwsYMbjZmZsMzMWmZMzsMzsMmtZWmZZWmZmZZbWmmmxMjZsBAAAAAgAMzMzgBgAAAD
```

这个专精现在比较小众，但如果你实在想玩，这套构筑大概是最佳选择。攻略的其余部分同样是保持更新的——由于【精华破碎】的加入，连招的变化非常大，但各种变化遵循的逻辑与奥达奇收割者一致。

## 二、装备属性

### 配装总览

魔兽世界里的属性是来自装备或增益等外部效果的角色强化数值。如果你理解每个属性的作用，以及它的强项与代价，你就能快速判断出恶魔猎手的最佳属性预算，而不需要每次都翻攻略。这里我依然会直接给出最强的属性配置，但正如我在引言里说的——我的目标是授人以渔。

### 主属性

> **敏捷**：提高你的攻击强度。你的全部伤害都基于这个属性来缩放。

> **耐力**：提高你的生命值上限。在拥有生命值加成机制的职业身上收益更高，比如点了伊利达雷之意志天赋的恶魔猎手。

### 副属性

> **全能**：提高你造成的伤害，同时降低你受到的伤害。

> **急速**：缩短你的施法时间，并缩短你的公共冷却——也就是你按下绝大多数技能时触发的 1.5 秒基础冷却。

> **精通**：提高你的混乱伤害。混乱伤害几乎就是你的整个伤害构成，所以精通非常接近于一个纯粹的直接增伤。

> **爆击**：提高你打出爆击的几率，爆击会使该次攻击的伤害提高 50%（PVE 中为提高 100%）。

### 属性优先级的推理过程

在推导属性优先级——也就是给"最有价值的属性"排个名次——的时候，最好先搞清楚你的**目标**和**弱点**分别是什么。在过去的版本里，恶魔猎手的目标是在保持干扰能力的同时最大化伤害，而主要弱点是死在晕里。基于这个背景，你觉得以前的属性优先级是什么？

> **问：在 Midnight 之前的版本，恶魔猎手的属性优先级是什么？**
>
> - A. 精通 > 急速 > 全能
> - B. 全能 > 精通 > 急速 ✅
> - C. 精通 > 全能 > 急速
> - D. 急速 > 全能 > 精通

### Midnight 第二赛季最佳属性

恶魔猎手缺乏功能性——由于失去了【邪能爆发】（[Fel Eruption](https://www.wowhead.com/spell=211881/fel-eruption)），我们的干扰能力就算有也非常有限。

另一方面，我们"容易死"的弱点被缓解了：【恶魔韧性】（[Demonic Resilience](https://www.wowhead.com/spell=1266307/demonic-resilience)）让【疾影】（[Blur](https://www.wowhead.com/spell=198589/blur)）获得了第二充能，同时【绝望本能】（[Desperate Instincts](https://www.wowhead.com/spell=205411/desperate-instincts)）提高了疾影期间、以及血量低于 35% 时的减伤。

因此，我们现在在对局里的定位基本上就是尽可能多地打伤害，所以推荐如下属性优先级：

**属性优先级：精通 > 全能 > 急速 > 爆击**

当征服点数解禁、我们可以随意做很多套装备之后，面对贼法这种依赖在晕里把你秒掉的组合时，最好针对性地堆一套硬堆全能的配装，因为被晕死对我们依然是个问题。这套装备的属性优先级则是：

**属性优先级（堆全能）：全能 > 精通 > 急速 > 爆击**

### Midnight 第二赛季最佳美化

上赛季最好的美化是暗月：狩猎（Darkmoon: Hunt），但它不随物品等级缩放，所以现在最好的是【奥纹内衬】（[Arcanoweave Lining](https://www.wowhead.com/item=240167/arcanoweave-lining)）。直接做两件！

### Midnight 第二赛季最佳附魔

最佳附魔如下所列。最需要注意的一点是：由于固定数值主属性的收益缩放很差，【附魔武器 - 奥术精通】（[Enchant Weapon - Arcane Mastery](https://www.wowhead.com/item=244031/enchant-weapon-arcane-mastery)）现在成了最好的武器附魔。

- 【附魔胸甲 - 世界之魂印记】（[Enchant Chest - Mark of the Worldsoul](https://www.wowhead.com/item=243977/enchant-chest-mark-of-the-worldsoul)）
- 【附魔头盔 - 强化吸血妖术】（[Enchant Helm - Empowered Hex of Leeching](https://www.wowhead.com/item=243951/enchant-helm-empowered-hex-of-leeching)）
- 【附魔靴子 - 沙拉达希尔之根】（[Enchant Boots - Shaladrassil's Roots](https://www.wowhead.com/item=243983/enchant-boots-shaladrassils-roots)）
- 【附魔护肩 - 银月城之愈】（[Enchant Shoulders - Silvermoon's Mending](https://www.wowhead.com/item=244021/enchant-shoulders-silvermoons-mending)）
- 【附魔戒指 - 祖尔金之精通】（[Enchant Ring - Zul'jin's Mastery](https://www.wowhead.com/item=243959/enchant-ring-zuljins-mastery)）
- 【森林猎手的护甲片】（[Forest Hunter's Armor Kit](https://www.wowhead.com/item=244641/forest-hunters-armor-kit)）

### 套装

浩劫第二赛季的套装很有意思。两件套和第一赛季非常相似，但四件套就大不相同了——它居然让【精华破碎】（[Essence Break](https://www.wowhead.com/spell=258860/essence-break)）变得能用了？！所有套装奖励在 PVP 里都会被削弱，但有些效果不在这条削弱规则之内，这套套装就是其中之一。四件套奖励会降低【精华破碎】的冷却时间，因为它现在受【仇恨循环】（[Cycle of Hatred](https://www.wowhead.com/spell=258887/cycle-of-hatred)）影响，这一来一回差别非常大。

（套装效果：[浩劫 12.1 职业套装 2 件](https://www.wowhead.com/spell=1296611/demon-hunter-havoc-12-1-class-set-2pc) / [4 件](https://www.wowhead.com/spell=1296612/demon-hunter-havoc-12-1-class-set-4pc)）

关于套装部位的选择，我推荐用肩、胸、腿、手。原因是现在通过化生台转化的套装会继承所用坯子的属性，也就是说你不再需要在套装部位上吃属性差的亏了。我们不要头，因为我们要用工程头。详见下文。

### 结语

这个版本制造业可做的单属性装备数量多了 1 件，我强烈建议你把这个名额利用起来。**标准配装**下，下面这两件装备做精通属性；堆全能的配装就做全能属性：

- 【萨拉斯竞争者皮甲便鞋】（[Thalassian Competitor's Leather Sliders](https://www.wowhead.com/item=244764/thalassian-competitors-leather-sliders)）
- 【萨拉斯竞争者皮甲腕带】（[Thalassian Competitor's Leather Bands](https://www.wowhead.com/item=244740/thalassian-competitors-leather-bands)）

第二赛季的新情况是：我们不需要套装头，这意味着可以用工程头。标准配装做精通属性，堆全能的配装做全能属性：

- 【萨拉斯竞争者皮甲护目镜】（[Thalassian Competitor's Leather Optics](https://www.wowhead.com/item=244736/thalassian-competitors-leather-optics)）

## 三、核心机制

1. 专精定位的变化

过去的恶魔猎手追求"伤害拉满 + 干扰拉满"，但弱点是死在晕里。Midnight 版本失去了【邪能爆发】之后，恶魔猎手的功能性大幅下降，干扰能力约等于没有。

与此同时，生存端的弱点被明显缓解：【恶魔韧性】给了【疾影】第二充能，【绝望本能】提高了疾影期间及血量低于 35% 时的减伤。

因此现在浩劫 DH 的定位很纯粹——一台纯伤害机器：在对局里的任务就是把伤害打到极限，属性优先级（精通 > 全能 > 急速 > 爆击）也是围绕这一点推导出来的；只有在面对贼法这类"晕杀"组合时，才单独配一套硬堆全能的装备保命。

2. 攻略理念：授人以渔

作者的写作理念是"授人以渔"——不只告诉你当前版本最强配置是什么，更教你推导配置的思路（先明确目标和弱点，再推导属性、天赋选择），这样版本更替后你自己也能快速判断最优解。这篇攻略信息密度很高，正确用法是边读边在实战里验证，最终内化成自己的打法哲学。

## 四、输出循环

（原文为付费章节，暂未收录）

## 五、CD技能解析

（原文为付费章节，暂未收录）

## 六、位置追击与风筝

（原文为付费章节，暂未收录）

## 七、致胜策略

（原文为付费章节，暂未收录）

## 八、对位技巧

（原文为付费章节，暂未收录）

## 附：更新日志

> **第二赛季！**（更新于 2026-08-18）：新赛季。浩劫的天赋、配装、引言和输出循环章节已更新。插件与宏章节即将到来！

> **新章节！**（更新于 2026-07-03）：拆火（Peeling）章节已写完——篇幅相当长、内容也很硬核，但希望能帮到你。

> **属性优先级变更**（更新于 2026-07-03）：噬灭最大伤害构筑的属性优先级调整，现在更偏向急速。

> **浩劫与噬灭的小型天赋改动**（更新于 2026-06-30）：浩劫改用魔火加速（Felfire Haste）替换邪能之缚（Felbound）；噬灭的无坍缩之星歼灭者构筑及天赋页底部的速查表也做了小幅调整。

> **UI 导入**（更新于 2026-06-30）：在 UI 导入说明中补充了 UI 缩放数值——0.85。

> **MvqUI**（更新于 2026-06-21）：更新了 MvqUI——修复了一些 bug，并加入了燃烧和还魂术的 CD 监控。现在技术上可以重新监控所有技能了，但对 CPU 的开销太大，所以暂时只保留最关键的几个。

> **更新至 12.0.7**（更新于 2026-06-19）：天赋页加入了万奥宝典内容，同时更新了 MvqUI 及 MvqUI 专精冷却监控的导入代码。另外为浩劫天赋页中的"烈焰净化"技巧（Cleansed by Flame tech）补充了一条注意事项。
