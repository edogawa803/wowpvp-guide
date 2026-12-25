"use client";

import { useState } from "react";
import { Check, CircleHelp, CornerDownRight } from "lucide-react";
import { specIconBySlug } from "@/components/icons-manifest";
import { Choices } from "./Controls";
import { Spell, SpellIcon } from "./Spells";

const reactions = [
  ["对手没打断", "读完这只羊", "变形术生效，对手暂时帮不上队友。马上转回击杀目标打伤害，别浪费控制时间。"],
  ["对手空断", "趁打断冷却读关键法术", "你在打断命中前停了手。需要控制就再读羊，目标已经危险就读强化炎爆。"],
  ["变形被断", "换一个法术系继续打", "奥术系被锁，闪现和反制暂时用不了。需要接控就读冰霜之环，需要伤害就读炎爆，被追则先用冰霜新星或龙息术拉开。"],
];

export function FakeCast() {
  const [pick, setPick] = useState(0);
  return (
    <div className="fg-cast">
      <div>
        <h3>直接读羊，对手会怎么接？</h3>
        <p>在伤害和走位的间隙试探。被近战贴住、马上要靠闪现保命时，先别冒险把奥术系交给对方锁。</p>
        <Choices label="变形术结果" items={reactions.map(([label]) => label)} value={pick} onChange={setPick} />
      </div>
      <div className="fg-cast-result" aria-live="polite">
        <div className={"fg-cast-bar result-" + pick}>
          <SpellIcon name="变形术" size={34} />
          <div><strong>变形术</strong><span>{["施法完成", "主动停手", "被打断"][pick]}</span></div>
        </div>
        <h4><CornerDownRight size={17} />{reactions[pick][1]}</h4>
        <p>{reactions[pick][2]}</p>
      </div>
    </div>
  );
}

const matchups = [
  {
    label: "法师与术士",
    rows: [
      ["mage-frost", "冰法", "治疗身上的接羊、冰霜之环", "优先保住治疗的行动时间。冰川尖刺和裸羊都可能是在骗反制。"],
      ["mage-fire", "火法", "治疗身上的接羊、冰霜之环", "先判断控制会不会接上。普通炎爆读条和裸羊可以等一等，留意对手停手。"],
      ["mage-arcane", "奥法", "奥术飞弹", "其次看奥术涌动、棱光冲击和变形术，奥术冲击排后。对手可能随时取消读条。"],
      ["warlock-affliction", "痛苦术", "鬼影缠身后的吸取灵魂", "没等到这组连招就看鬼影缠身，再看幽冥收割、痛苦无常。记得解痛楚。"],
      ["warlock-destruction", "毁灭术", "混乱之箭", "灵魂之火次之，再看恐惧。对方也可能用混乱之箭骗断。浩劫可以解，爆燃可以偷。"],
      ["warlock-demonology", "恶魔术", "把反制留给治疗", "恶魔术本身打断多，原文也不建议把他当主要击杀目标。"],
      ["priest-shadow", "暗牧", "把反制留给治疗", "留意沉默爆发，预留徽章保命。对方开能量灌注时可尝试法术吸取。"],
    ],
  },
  {
    label: "六系治疗",
    rows: [
      ["paladin-holy", "奶骑", "观察牺牲祝福", "裸羊逼出牺牲祝福就有收益。没交牺牲并成功控住，马上回头压血线。"],
      ["shaman-restoration", "奶萨", "骗根基，防风剪", "保持距离，留意闪电磁锁。也可以读羊时用闪光术绕到他身后，让他来不及风剪。"],
      ["evoker-preservation", "奶龙", "限制位移，再接变形术", "防止对方用青翠之拥避羊。见到青翠之拥，优先反制随后的梦境吐息，其次梦游和裂解。"],
      ["druid-restoration", "奶德", "先把击杀目标血线压低", "血线健康时用龙息术和积雪铺控制，再接羊。反制留给旋风或宁静，防旋风骗断。"],
      ["monk-mistweaver", "奶僧", "逼出转移或治疗大招", "读羊逼他回法阵，就能打乱站位。如果换出了还魂术或天神，下一轮进攻机会更好。"],
      ["priest-discipline", "牧师", "骗灭或渐隐", "用变形术试探暗言术：灭和渐隐术。更稳的办法是龙息术接积雪，限制行动后再羊。"],
    ],
  },
  {
    label: "猎人与近战",
    rows: [
      ["hunter-beast-mastery", "兽王猎", "让猎人本体看不到你", "杀戮命令和倒刺射击都需要视野。用闪光术或操控时间绕柱，宠物集中爆发时用冰霜新星、冰霜之环拦住它们。"],
      ["hunter-marksmanship", "射击猎", "百发百中期间接力拆火", "队友先交减伤，你等减伤快结束再羊猎人。想击杀猎人时，积雪接寒冰新星也能逼章。"],
      ["warrior-arms", "战士", "等冲锋，再换位移", "留闪现解晕，或在冲锋路径上用寒冰新星截住他。破胆怒吼还在时，不和治疗挤同一根柱。"],
      ["death-knight-frost", "冰 DK", "防拉人、群晕接沉默", "看到己方治疗被一起拉走，准备交章解沉默。接闪现和操控时间离开爆发区。"],
      ["death-knight-unholy", "邪 DK", "控制宠物群", "宠物扑上来时，冰霜新星或冰霜之环能同时限制多个目标，给自己留出拉开的时间。"],
      ["rogue-subtlety", "敏锐贼", "预判控制链", "治疗吃闷棍时，用强化隐形术拖时间。队友被肾击接烟雾弹，可以群隐，或闪现进烟雾弹接龙息。"],
      ["rogue-assassination", "刺杀贼", "为沉默留徽章", "别为了多打一发炎爆提前交掉徽章。沉默接爆发时尽快解出来，再用位移和控制止损。"],
    ],
  },
];

export function Matchups() {
  const [group, setGroup] = useState(0);
  return (
    <>
      <Choices label="对位分类" items={matchups.map((x) => x.label)} value={group} onChange={setGroup} />
      <ul className="fg-opponents" aria-live="polite">
        {matchups[group].rows.map(([slug, opponent, skill, reason]) => (
          <li key={slug}>
            <span><img loading="lazy" width={32} height={32} alt="" src={specIconBySlug[slug] ?? undefined} />{opponent}</span>
            <strong>{skill}</strong>
            <p>{reason}</p>
          </li>
        ))}
      </ul>
    </>
  );
}

export function Peel() {
  const [answer, setAnswer] = useState<number | null>(null);
  return (
    <div className="fg-quiz">
      <div>
        <h3><CircleHelp size={20} />对面贼法同时爆发，你先羊谁？</h3>
        <p>盗贼肾击了你的治疗，又偷袭了你的队友。对面火法开了燃烧，手里还有徽章。盗贼的徽章已经交了。</p>
      </div>
      <div>
        <div className="fg-quiz-options" role="group" aria-label="先控制谁">
          {["先羊盗贼", "先羊火法"].map((label, i) => (
            <button key={label} type="button" aria-pressed={answer === i} onClick={() => setAnswer(i)}>
              <img width="28" height="28" alt="" src={i ? "/icons/spec_mage-fire.jpg" : "/icons/spec_rogue-subtlety.jpg"} />
              {label}{answer === i && <Check size={16} />}
            </button>
          ))}
        </div>
        <p aria-live="polite">
          {answer === null && "选一个目标，看看能给队友争取多少机会。"}
          {answer === 0 && <>盗贼没章，羊得住。接上<Spell name="龙息术" />，给队友时间从偷袭中醒来，开出自己的减伤。</>}
          {answer === 1 && "火法可以交章继续打，盗贼也还在输出。先控没章的盗贼，更有把握让队友撑到能开减伤。"}
        </p>
      </div>
    </div>
  );
}
