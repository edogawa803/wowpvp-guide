"use client";

import { useState } from "react";
import { ArrowUpRight, CheckCircle2, XCircle } from "lucide-react";
import { Choices, OriginalImage, ZoomImages } from "./Controls";
import { diagrams, maps, situations } from "./positions";

const roles = ["火法", "队友", "我疗", "近战", "远程", "敌疗"];
const colors = ["#ffc46a", "#8eddd1", "#8eddd1", "#ff8e83", "#ff8e83", "#ff8e83"];
const pillars = [[118, 82], [442, 82], [118, 258], [442, 258]];

export default function Arena() {
  const [index, setIndex] = useState(0);
  const [error, setError] = useState(false);
  const scene = situations[index];
  const side = error ? scene.bad : scene.good;
  const ink = error ? "#ffa299" : "#ffcf79";

  return (
    <>
      <Choices label="站位场景" items={situations.map((s) => s.label)} value={index}
        onChange={(n) => { setIndex(n); setError(false); }} />
      <div className="fg-tactics">
        <figure>
          <svg className="fg-board" viewBox="0 0 560 336" role="img" aria-label={scene.label + "，" + side.title}>
            <title>{side.title}</title>
            <desc>{side.advice} {side.result}</desc>
            <defs>
              <marker id="fg-arr" markerWidth="6" markerHeight="6" refX="4.7" refY="3" orient="auto">
                <path d="M0 0 5.4 3 0 6 1.25 3Z" fill={ink} />
              </marker>
              <linearGradient id="fg-stone" x1="0" y1="0" x2="0.8" y2="1">
                <stop stopColor="#86745f" /><stop offset="1" stopColor="#41372f" />
              </linearGradient>
              <g id="fg-pillar">
                <rect x="-21" y="-17" width="50" height="50" rx="4" fill="#080503" opacity=".62" />
                <rect x="-23" y="-23" width="46" height="46" rx="3" fill="url(#fg-stone)" stroke="#1e1611" strokeWidth="2" />
                <path d="M-22 -22 H22 L16 -16 H-16 V16 L-22 22Z" fill="#c7b395" opacity=".68" />
                <path d="M22 -22 V22 H-22 L-16 16 H16 V-16Z" fill="#302721" />
                <rect x="-15" y="-15" width="30" height="30" fill="none" stroke="#392e26" />
                <path d="M0 -9 9 0 0 9 -9 0Z" fill="none" stroke="#aa9376" />
              </g>
            </defs>
            <image href="/guides/mage-fire/arena.webp" width="560" height="336" />
            <rect width="560" height="336" fill="#110d08" opacity=".28" />
            {side.danger && <circle cx={side.danger[0]} cy={side.danger[1]} r={84} fill="#f832252e" stroke="#ff8876" strokeDasharray="6 4" strokeWidth="2" />}
            {side.sight && <path d={side.sight} fill={side.sight.endsWith("Z") ? "#66e9c219" : "none"}
              stroke={error ? "#e6aaa1" : "#93e7cf"} strokeWidth="2.5" strokeDasharray="7 5" />}
            {side.blocked && <path d={side.blocked[0]} stroke="#ff8e83" strokeDasharray="7 5" strokeWidth="3" />}
            {pillars.map(([x, y]) => <use key={x + "-" + y} href="#fg-pillar" x={x} y={y} />)}
            {side.blocked && (
              <g transform={`translate(${side.blocked[1].join(" ")})`}>
                <circle r="13" fill="#521c12" /><path d="M-6 -6 6 6 M6 -6 -6 6" stroke="#ff9d91" strokeWidth={4} />
              </g>
            )}
            {side.route && <path d={side.route} markerEnd="url(#fg-arr)" fill="none" stroke={ink} strokeWidth="4" strokeLinecap="round" />}
            {side.players.map(([x, y], i) => (
              <g key={roles[i]} transform={`translate(${x} ${y})`}>
                {i === 0 && <circle r="26" stroke={colors[i]} strokeWidth={1} fill="#c27131" fillOpacity={0.28} />}
                {i < 3
                  ? <circle r="22" stroke={colors[i]} strokeWidth="2.5" fill={i ? "#153633" : "#713514"} />
                  : <path d="M-12 -22 H12 L23 -10 V10 L12 22 H-12 L-23 10 V-10Z" fill="#502222" stroke={colors[i]} strokeWidth="2.5" />}
                <text y="1" textAnchor="middle" dominantBaseline="central" fontSize="17" fontWeight="700" fill="#fff8eb">{roles[i]}</text>
              </g>
            ))}
          </svg>
          <figcaption>
            <span><i className="ally" />我方</span><span><i className="enemy" />敌方</span>
            {side.route && <span><i className="route" style={{ backgroundColor: ink, color: ink }} />移动</span>}
            {(side.sight || side.blocked) && <span><i className="sight" />视线</span>}
            {side.blocked && <span>红叉表示视线受阻</span>}
            {side.danger && <span>红圈表示两人可能同时被控</span>}
          </figcaption>
        </figure>
        <div className="fg-call">
          <div className="fg-compare" role="group" aria-label="对照站位">
            <button type="button" onClick={() => setError(false)} aria-pressed={!error}><CheckCircle2 size={16} />推荐走法</button>
            <button type="button" onClick={() => setError(true)} aria-pressed={error}><XCircle size={16} />常见失误</button>
          </div>
          <div aria-live="polite">
            <h3>{side.title}</h3>
            <p>{side.advice}</p>
            <p>{side.result}</p>
          </div>
          <ZoomImages images={diagrams} start={scene.source}>翻看原文的 21 张站位图</ZoomImages>
        </div>
      </div>
      <div className="fg-map-title"><h3>换张地图，路线也要换</h3><small>点图放大</small></div>
      <div className="fg-maps">
        {maps.map(({ label, note }, i) => (
          <figure key={label}>
            <ZoomImages images={diagrams.slice(12, 16)} start={i} className="fg-photo">
              <OriginalImage pic={diagrams[i + 12]} />
            </ZoomImages>
            <figcaption><h4>{label}</h4><p>{note}</p></figcaption>
          </figure>
        ))}
      </div>
      <details className="fg-details">
        <summary>进阶站位 · 什么时候该越过中线？</summary>
        <div className="fg-more">
          <p><strong>先让对方走出来。</strong>队友追去另一边，你可以和治疗留在己方半场，一起压住过来的近战。敌方治疗越靠前，你就越容易接控。若只是为了羊到他就连交两段位移，你的治疗也会被迫离开柱子。</p>
          <p><strong>双方都是双远程时，看谁压得住。</strong>我方占优就分开压柱消耗对方的法力，劣势就回柱等控制。双方伤害接近，跟着爆发来回换位，等治疗抑制升高。</p>
          <p><strong>原文的“牵牛”有前提。</strong>如果己方治疗始终不换位置，作者提到可以短暂离开视野引导他跟进。先确认自己能独立扛住十秒以上，做不到就保留治疗视野。</p>
          <ZoomImages images={diagrams.slice(16)}>看原文的战鸟对猎惩分线示例</ZoomImages>
          <a href="/lab#basics">练习基础走位和风筝 <ArrowUpRight size={15} /></a>
        </div>
      </details>
    </>
  );
}
