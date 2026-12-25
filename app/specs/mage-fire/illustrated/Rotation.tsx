"use client";

import { useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, Lightbulb, Repeat2 } from "lucide-react";
import { Spell, SpellIcon, type SpellName } from "./Spells";
import { Choices } from "./Controls";

type Step = {
  spell: SpellName;
  label: string;
  title: string;
  text: string;
  badge?: string;
};

const rotations: { name: string; heading: string; intro: string; steps: Step[] }[] = [
  {
    name: "燃烧爆发",
    heading: "一轮燃烧怎么打？",
    intro: "先攒出一发瞬发炎爆，再开燃烧。接下来让炎爆和火冲交替出手。",
    steps: [
      { spell: "火焰冲击", label: "攒连击", badge: "×2", title: "先把大括号打出来", text: "从零起手，连用两次必爆的火冲，触发炽热连击。已有小括号就只补一次，有大括号可直接开燃烧。" },
      { spell: "燃烧", label: "开爆发", title: "手里有炎爆，再开燃烧", text: "按这套打法，燃烧约每 60 秒一次。能打到目标就尽早开，不必先花好几秒追着治疗读变形术。" },
      { spell: "炎爆术", label: "瞬发", title: "先打掉手上的瞬发", text: "用炎爆消耗炽热连击。出手的同时可以调整站位，让目标一直留在视野里。" },
      { spell: "火焰冲击", label: "补爆击", title: "用火冲续上连击", text: "火冲不占公共冷却，可以穿插在施法中。配合燃烧期间的炎爆补出下一次炽热连击，有大括号时别先把火冲花掉。" },
      { spell: "炎爆术", label: "再瞬发", title: "重复一发炎爆、一次火冲", text: "继续用瞬发炎爆压血线。火冲用完，能站定就读炎爆，需要边跑边打就用灼烧，接回下一轮连击。" },
    ],
  },
  {
    name: "火焰冲撞",
    heading: "燃烧冷却时，怎么打小爆发？",
    intro: "燃烧还在冷却时，把火焰冲撞留到能读完炎爆的机会。它最多能攒两层。",
    steps: [
      { spell: "火焰冲撞", label: "等触发", title: "先看打断和视野", text: "触发后不必立刻站住读条。等对手交出打断，或队友把人控住，再开始这轮小爆发。" },
      { spell: "炎爆术", label: "读条", title: "把读条炎爆送出去", text: "在这套 S2 两件套加持下，火焰冲撞强化的炎爆必爆。若正好要开大爆发，也可以在这次读条中开启燃烧。" },
      { spell: "火焰冲击", label: "读条中穿插", title: "火冲能在读条中按", text: "火冲和这发必爆的炎爆配合，凑出炽热连击。若有两层冲撞且施法安全，也可以连续读两发强化炎爆。" },
      { spell: "炎爆术", label: "瞬发收尾", title: "读完再补一发瞬发", text: "确认大括号亮起，接瞬发炎爆。这样即使没有燃烧，对手也可能要再交一张减伤。" },
    ],
  },
  {
    name: "平稳期",
    heading: "平稳期先按哪个技能？",
    intro: "按优先级从左往右看，满足哪一项就先打哪一项。每次出手后重新判断。",
    steps: [
      { spell: "炎爆术", label: "有连击或冲撞", title: "两种炎爆要分清", text: "炽热连击给你瞬发炎爆。火焰冲撞强化的是读条炎爆，先看敌方打断是否可用。" },
      { spell: "灼烧", label: "高亮时", title: "灼烧亮了就利用这次爆击", text: "热能闪光触发后的灼烧可以在移动间隙补上爆击。打出小括号后，再判断手里有没有火冲。" },
      { spell: "火焰冲击", label: "有小括号", title: "差一次爆击再补火冲", text: "热力迸发亮起时，用必爆的火冲把它变成炽热连击。读火焰冲撞强化的炎爆时，也能穿插火冲。" },
      { spell: "灼烧", label: "没有触发", title: "没有触发就用灼烧填空", text: "移动中用灼烧维持伤害。留意连击提示，也别为了追着治疗读羊，把当前目标放出视野。" },
    ],
  },
];

export default function Rotation() {
  const [mode, setMode] = useState(0);
  const [step, setStep] = useState(0);
  const { steps, intro, name, heading } = rotations[mode];
  const current = steps[step];
  return (
    <div className="fg-rotation">
      <h2 id="rotation-heading"><span aria-hidden>01</span>{heading}</h2>
      <Choices label="输出场景" items={rotations.map((x) => x.name)} value={mode}
        onChange={(next) => { setMode(next); setStep(0); }} />
      <p className="fg-lead">{intro}</p>
      <div className="fg-combo">
        <div className="fg-steps" role="group" aria-label={name + (mode === 2 ? "技能优先级" : "出手顺序")}>
          {steps.map((s, i) => (
            <div key={i}>
              {i > 0 && mode !== 2 && <span className="fg-arrow" aria-hidden><ArrowRight /></span>}
              <button type="button" aria-pressed={i === step} onClick={() => setStep(i)}
                aria-label={`${mode === 2 ? "优先级 " + (i + 1) : "第" + (i + 1) + "步"} ${s.spell}${s.badge ?? ""}，${s.label}`}>
                <span className="fg-frame">
                  <SpellIcon name={s.spell} size={56} />
                  {s.badge && <b>{s.badge}</b>}
                  {mode === 2 && <b>{i + 1}</b>}
                </span>
                <strong>{s.spell}</strong>
                <small>{s.label}</small>
              </button>
            </div>
          ))}
        </div>
        <div className="fg-step-note">
          <span className="fg-counter">0{step + 1}<small> / 0{steps.length}</small></span>
          <div aria-live="polite" aria-atomic="true">
            <h3>{current.title}</h3>
            <p>{current.text}</p>
          </div>
          <div className="fg-step-actions">
            <button type="button" aria-label="上一步" disabled={!step} onClick={() => setStep(step - 1)}><ChevronLeft size={19} /></button>
            <button type="button" aria-label={step === steps.length - 1 ? "从头看" : "下一步"} onClick={() => setStep((step + 1) % steps.length)}>
              {step === steps.length - 1 ? <Repeat2 size={18} /> : <ChevronRight size={19} />}
            </button>
          </div>
        </div>
      </div>
      <p className="fg-tip">
        <Lightbulb size={18} />
        {mode === 0 && <span>如果已经触发<Spell name="火焰冲撞" />，可以先读炎爆，在读条中开燃烧，把第一发火冲留给后面的连击。</span>}
        {mode === 1 && <span>攒够两层、对手又断不了你时，可以读两发强化炎爆，再接一发瞬发炎爆。</span>}
        {mode === 2 && <span>看到<Spell name="过热高温" />的“超级大括号”，连续打瞬发炎爆，先把这次触发用足。</span>}
      </p>
    </div>
  );
}
