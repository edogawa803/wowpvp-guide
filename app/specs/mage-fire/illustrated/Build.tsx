import Link from "next/link";
import { ArrowUpRight, ChevronRight } from "lucide-react";
import { CopyBuild, OriginalImage, ZoomImages } from "./Controls";
import { Spell } from "./Spells";
import { ladder } from "./chapters";

const tree = { src: "/uploads/talents/mage-fire-talents.jpg", alt: "日怒火法的职业、英雄、专精和 PvP 天赋" };
const enchants = [
  ["头盔", "强化加速祝福"], ["护肩", "埃基尔松的迅捷"], ["胸甲", "世界之魂印记"],
  ["腿部", "阳炎丝绸魔线"], ["靴子", "远行者的狩猎"], ["戒指", "鹰眼神视"], ["武器", "朗多雷之锐"],
];

export default function Build({ code }: { code: string }) {
  return (
    <>
      <div className="fg-build">
        <figure>
          <ZoomImages images={[tree]} className="fg-photo"><OriginalImage pic={tree} /></ZoomImages>
          <figcaption>原文天赋树 · 点图放大查看节点</figcaption>
        </figure>
        <div>
          <h3>日怒火法</h3>
          <p>种族首选至高岭牛头人，暗夜精灵也很接近。专精树保持不变，按对手调整职业树。</p>
          <ul className="fg-bullets">
            <li>遇到盗贼、野德、战士，保留强化闪现解晕。其他对局可以换成<Spell name="闪光术" />，读条中也能换位。</li>
            <li>对痛苦术，把强化法术吸取换成强化解除诅咒。</li>
          </ul>
          <div className="fg-actions">
            <CopyBuild code={code} />
            <Link href={ladder} prefetch={false}>对照天梯玩家 <ArrowUpRight size={16} /></Link>
          </div>
        </div>
      </div>
      <div className="fg-pvp">
        <h4>PvP 常驻天赋</h4>
        <Spell name="超强能量屏障" /><Spell name="群体隐形" label="强化群体隐形" /><Spell name="牧羊大师" />
      </div>
      <p>跟盗贼或野德一起打定点击杀时，可以考虑带<Spell name="冰墙" />，在队友打晕目标时隔开治疗的视线。</p>
      <div className="fg-gear">
        <div>
          <h3>属性怎么排</h3>
          <div className="fg-stats"><b>急速</b><span>≥</span><b>全能</b><ChevronRight /><b>精通</b></div>
          <p>火法经常挨打，急速略高于全能即可。四件套留出胸甲，用高急速胸甲补属性。</p>
        </div>
        <dl className="fg-list">
          <div><dt>散件</dt><dd>工程全能鞋，制造业全能急速护腕、披风和一枚戒指。其他散件以高全能、低急速为主。</dd></div>
          <div><dt>美化</dt><dd>护腕和披风各用一个奥纹内衬。</dd></div>
          <div><dt>宝石</dt><dd>感知鸡血石，搭配无瑕万能榄石补急速与全能。</dd></div>
          <div><dt>万奥宝典</dt><dd>2 → 3 → 精通 → 1。遇到冰 DK、毁灭术、刺杀贼等高爆发对手，第二项可从 3 换成 2。</dd></div>
        </dl>
      </div>
      <details className="fg-details">
        <summary>逐件查看附魔与魔线</summary>
        <dl className="fg-enchants">{enchants.map(([slot, name]) => <div key={slot}><dt>{slot}</dt><dd>{name}</dd></div>)}</dl>
      </details>
      <p className="fg-muted">原文中特效布甲头的收益来自测试服，数值可能已调整。这里沿用常规四件套方案。</p>
    </>
  );
}
