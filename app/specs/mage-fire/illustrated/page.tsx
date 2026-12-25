import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, ArrowUp, ArrowUpRight, BookOpen, ChevronRight, Swords } from "lucide-react";
import { formatDate, getSpecBySlug, getTalentCode } from "@/lib/content";
import { classIconById } from "@/components/icons-manifest";
import { ChapterNav, CopyBuild } from "./Controls";
import { Chain, Spell, SpellIcon } from "./Spells";
import { chapters, original, ladder } from "./chapters";
import { FakeCast, Matchups, Peel } from "./Fights";
import Arena from "./Arena";
import Rotation from "./Rotation";
import Build from "./Build";
import "./guide.css";

export const metadata: Metadata = {
  title: "火焰法师 PvP 图文攻略",
  description: "日怒火法的竞技场实战图解。逐步拆解燃烧和火焰冲撞，用站位图看懂风筝、骗断与拆火，查阅天赋配装和对位技巧。",
};

function Chapter({ n, title, children }: { n: number; title?: string; children: ReactNode }) {
  const chapter = chapters[n - 1];
  return (
    <section className="fg-chapter" id={chapter.id} aria-labelledby={chapter.id + "-heading"}>
      {title && <h2 id={chapter.id + "-heading"}><span aria-hidden>0{n}</span>{title}</h2>}
      {children}
    </section>
  );
}

function HotStreak() {
  return (
    <>
      <p className="fg-lead">第一次爆击，屏幕上亮起“小括号”。下一发再爆击，就能把原本要读条的炎爆术变成瞬发。</p>
      <div className="fg-mechanic">
        <div className="fg-procs">
          <div>
            <span className="fg-proc half"><SpellIcon name="热力迸发" size={44} /></span>
            <strong>热力迸发</strong><small>小括号</small>
          </div>
          <span>再爆击<ArrowRight /></span>
          <div>
            <span className="fg-proc full"><SpellIcon name="炽热连击" size={44} /></span>
            <strong>炽热连击</strong><small>大括号</small>
          </div>
          <span>消耗<ArrowRight /></span>
          <div>
            <span className="fg-proc"><SpellIcon name="炎爆术" size={44} /></span>
            <strong>瞬发炎爆术</strong><small>移动中可用</small>
          </div>
        </div>
        <div>
          <h3>看到哪个提示，该按什么？</h3>
          <p>手上只有小括号，补一次<Spell name="火焰冲击" />。大括号亮了就先打炎爆。亮起<Spell name="过热高温" />的“超级大括号”时，连续打瞬发炎爆。</p>
        </div>
      </div>
      <details className="fg-details">
        <summary>哪些技能能稳定补出爆击？S2 套装改变了什么？</summary>
        <div className="fg-more">
          <p><Spell name="火球术" />配合纵火者和灼焦，目标生命值至少 90% 或低于 30% 时必爆。<Spell name="灼烧" />则看<Spell name="热能闪光" />的高亮提示。</p>
          <p><Spell name="炎爆术" />在目标生命值至少 90% 时可以打出必爆。燃烧开启后，借助连续爆击维持连击。</p>
          <p><strong>S2 两件套</strong>让火焰冲撞强化的炎爆术和烈焰风暴必爆。<strong>四件套</strong>再将两者的施法时间缩短 30%，伤害加成提高 5%。这就是燃烧冷却时也值得读强化炎爆的原因。</p>
        </div>
      </details>
    </>
  );
}

function Defend() {
  return (
    <>
      <p className="fg-lead">看到敌方开爆发，先看己方治疗能不能动。如果队友已经交了减伤，把控制留到减伤快结束时再接上。</p>
      <dl className="fg-reactions">
        <div>
          <dt><SpellIcon name="冲锋" size={40} />近战交位移</dt>
          <dd><Chain spells={["闪现术", "寒冰新星", "烈焰护体"]} />
            <p>等冲锋落地再闪，定住追兵，开盾解减速。能预判冲锋路线时，寒冰新星也能直接截停战士。</p></dd>
        </div>
        <div>
          <dt><SpellIcon name="强化隐形术" size={40} />远程在读大招</dt>
          <dd><p>先看能不能进柱。混乱之箭或高伤炎爆快读完、你又走不掉时，用强化隐形术让对手失去目标。治疗刚吃<Spell name="闷棍" />时，也可以靠隐形拖过危险期。</p></dd>
        </div>
        <div>
          <dt><SpellIcon name="肾击" size={40} />队友被肾击</dt>
          <dd><p>看见<Spell name="烟雾弹" />跟上，先判断队友能否自己解晕。没章就用群体隐形救人，也可以闪现进烟雾弹，接龙息术拆火。</p></dd>
        </div>
        <div>
          <dt><SpellIcon name="角斗士的勋章" size={40} />自己吃沉默</dt>
          <dd><p>对刺杀贼、暗牧、死亡骑士，徽章优先留给沉默接爆发。其他对局可以考虑在燃烧被控时解掉，让爆发打完整。</p></dd>
        </div>
        <div>
          <dt><SpellIcon name="炙灼" size={40} />炙灼触发</dt>
          <dd><p>先确认治疗还有没有大技能接住你。接不上就用<Spell name="寒冰屏障" />保命，同时留意牧师的群体驱散和战士的碎裂投掷。</p></dd>
        </div>
      </dl>
      <details className="fg-details">
        <summary>怎么用操控时间多拉开一次？</summary>
        <div className="fg-more">
          <Chain spells={["闪现术", "操控时间", "闪现术", "操控时间", "闪现术"]} />
          <p>点出空间操控后，第一闪拉开，在安全处用操控时间记下位置。第二闪把人带走，再回到标记处，用刷新的闪现继续拉开。上下层地图可先在楼上留标记，跳下去引人追，再回楼上。</p>
          <p>操控时间也能回补生命，但会受治疗抑制影响。想边后撤边向后闪，可以去主城法师训练师处学习奥术动能，让闪现跟随移动方向。</p>
        </div>
      </details>
      <Peel />
    </>
  );
}

const partners = [
  ["rogue", "盗贼", "敏锐多晕，狂徒致盲转得快，刺杀能补沉默。让盗贼先卡住目标，再把燃烧压进控制里。"],
  ["warrior", "战士", "战士追人、打持续伤害并限制对方近战。你留在能控治疗的位置，抓住空当补一轮爆发。"],
  ["druid", "野德", "两个人都有读条控制，提前说好谁先控、谁来接。野德打晕目标时，可以用冰墙挡住敌方治疗的视线。"],
];

function Targets() {
  return (
    <>
      <p className="fg-lead">第一轮燃烧逼出了对手的减伤，下一轮就继续打这处缺口。对方开了硬减伤时，可以暂时转火维持伤害，等减伤结束再回来。</p>
      <dl className="fg-list fg-targets">
        <div><dt>优先考虑</dt><dd>近战、奶骑、奶龙。近战追着你打，往往也就留在了你的射程里。</dd></div>
        <div><dt>看对方走位</dt><dd>射击猎、痛苦术、毁灭术、暗牧和元素萨。对方很少绕柱躲伤害时，可以定为击杀目标。</dd></div>
        <div><dt>谨慎选择</dt><dd>噬灭恶魔猎手和奥法的魔法减伤高，恶魔术打断多，冰法有多次冰箱，善于拉距离的兽王猎也很难持续压住。</dd></div>
      </dl>
      <h3 className="fg-sub">队友不同，怎么配合？</h3>
      <div className="fg-partners">
        {partners.map(([id, label, note]) => (
          <div key={id}><h4><img src={classIconById[id] ?? undefined} alt="" loading="lazy" width="33" height="33" />{label}</h4><p>{note}</p></div>
        ))}
      </div>
      <p className="fg-tip"><SpellIcon name="树皮术" size={22} /><span>拆火要接力。野德交树皮术的同时就把<Spell name="百发百中" />的猎人羊住，等于把两张防守牌花在了同一段时间里。</span></p>
    </>
  );
}

export default function IllustratedFire() {
  const source = getSpecBySlug("mage-fire");
  if (!source) notFound();
  const code = getTalentCode(source);
  const date = formatDate(source.frontmatter.updated);
  return (
    <article className="fire-guide" id="fire-top" data-fire-guide>
      <div className="fg-breadcrumb">
        <nav aria-label="面包屑"><Link href="/classes">职业攻略</Link><ChevronRight size={13} />
          <Link href="/classes#mage">法师</Link><ChevronRight size={13} /><span>火焰法师</span>
        </nav>
        <Link href={original}><BookOpen size={15} />查看原文</Link>
      </div>
      <header className="fg-hero">
        <img src="/guides/mage-fire/sunfury.webp" alt="" width="2172" height="724" fetchPriority="high" />
        <div>
          <div className="fg-edition"><Swords size={17} />竞技场图文攻略 <span />12.1 · S2 赛季</div>
          <h1>{source.frontmatter.title}</h1>
          <p>第一轮燃烧逼出减伤，第二轮争取击杀。<br />两轮之间，靠火焰冲撞继续压低血线。</p>
          <div className="fg-actions">
            <CopyBuild code={code} />
            <Link href={ladder} prefetch={false}>天梯天赋与装备 <ArrowUpRight size={16} /></Link>
          </div>
        </div>
      </header>
      <ChapterNav />
      <Chapter n={1}><Rotation /></Chapter>
      <Chapter n={2} title="从小括号到瞬发炎爆"><HotStreak /></Chapter>
      <Chapter n={3} title="往哪走，治疗才看得见你？">
        <p className="fg-lead">先看谁在挨打，再决定往哪根柱子走。换位时，尽量等对方先交位移，把自己的闪现留给真正危险的几秒。</p>
        <Arena />
      </Chapter>
      <Chapter n={4} title="什么时候读羊，什么时候骗断？">
        <p className="fg-lead">有稳定的控制起手，就把羊接上。没有好角度，继续打伤害，别为了变到治疗把两段闪现都交了。</p>
        <div className="fg-control">
          <Chain spells={["龙息术", "变形术"]} />
          <p>龙息命中就接羊。要绕柱或躲近战打断，可以在读羊途中用闪光术换位。也可以先羊会打断你的输出，再转羊治疗。</p>
        </div>
        <FakeCast />
        <details className="fg-details">
          <summary>控制递减、驱散和偷取怎么记？</summary>
          <div className="fg-more">
            <p><Spell name="变形术" />与<Spell name="冰霜之环" />共享递减，连续命中同一个人时控制会缩短。龙息术走恐惧递减，适合用来接羊或打断近战爆发。</p>
            <p><Spell name="冰霜新星" />可以定住近战和宠物群。寒冰新星有独立定身递减，可以留来拦下一次突进。</p>
            <p><Spell name="解除诅咒" />优先看毁灭术的浩劫和痛苦术的痛楚。<Spell name="法术吸取" />可以盯法师的操控时间、暗牧的能量灌注、猎人的主人召唤和骑士的祝福。</p>
          </div>
        </details>
      </Chapter>
      <Chapter n={5} title="挨打时，先交哪张牌？"><Defend /></Chapter>
      <Chapter n={6} title="选定击杀目标，持续逼出减伤"><Targets /></Chapter>
      <Chapter n={7} title="日怒天赋与装备选择"><Build code={code} /></Chapter>
      <Chapter n={8} title="对位速查">
        <p className="fg-lead"><Spell name="法术反制" />先留给最能改变这轮攻防的读条。下面汇总原文在骗断、拆火、目标选择和对位章节里提到的处理方式。</p>
        <Matchups />
      </Chapter>
      <footer className="fg-end">
        <p>根据 <Link href={original}>《火焰法师》</Link> 2026-11-25 版整理 · <a href="https://wowpvp.top/specs/mage-fire" target="_blank" rel="noreferrer">原站攻略 <ArrowUpRight size={14} /></a>
          {date !== "2026-11-25" && <span> · 原文已更新至 {date}，请对照最新调整。</span>}
        </p>
        <a href="#fire-top">回到顶部 <ArrowUp size={16} /></a>
      </footer>
    </article>
  );
}
