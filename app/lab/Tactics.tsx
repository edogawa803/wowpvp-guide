import { useId, useState } from "react";
import { CircleCheck, CircleAlert } from "lucide-react";

type Point = [number, number];
type Spot = [number, number, string, ("top" | "bottom")?];
type Scene = {
  label: string;
  point: string;
  note: string;
  player: Spot;
  enemy: Spot;
  ally?: Spot;
  pillar?: boolean;
  // 玩家与另外两人的连线。被遮挡时标记交点。
  sight?: { side: "ally" | "enemy"; edge: Point };
  route?: string;
  retreat?: boolean;
  danger?: Point;
  facing?: number;
};
const diagrams: Record<string, [Scene, Scene]> = {
  position: [
    {
      label: "贴柱站位",
      point: "挡住敌方，留出治疗角度",
      note: "你在柱子靠近队友的一侧。敌方法师的视野被柱子挡住，己方治疗仍然看得到你。",
      player: [156, 125, "你"],
      ally: [56, 164, "己方治疗"],
      enemy: [366, 79, "敌方法师", "top"],
      pillar: true,
      sight: { side: "enemy", edge: [272, 100] },
    },
    {
      label: "绕柱过深",
      point: "治疗被挡住了",
      note: "你绕到另一侧，离敌方法师更近了。现在法师可以对你读条，治疗却得先绕过柱子。",
      player: [311, 130, "你"],
      ally: [56, 164, "己方治疗"],
      enemy: [366, 79, "敌方法师", "top"],
      pillar: true,
      sight: { side: "ally", edge: [191, 146] },
    },
  ],
  movement: [
    {
      label: "侧身横移",
      point: "拉开距离，还能看见对手",
      note: "向左下方横移，身体仍朝向敌人。金色扇形表示你的朝向，可以边走边找施法机会。",
      player: [119, 128, "你"],
      enemy: [337, 100, "目标"],
      route: "M152 33 L129 99",
      facing: 19,
    },
    {
      label: "背身直跑",
      point: "距离有了，朝向丢了",
      note: "路线相同，但你背对目标。需要面向敌人的技能得先转身，容易错过这次出手机会。",
      player: [119, 128, "你"],
      enemy: [337, 100, "目标"],
      route: "M152 33 L129 99",
      facing: 109,
    },
  ],
  kite: [
    {
      label: "横向拉开",
      point: "经过治疗视野，保持分散",
      note: "从右向左拉，和己方治疗隔开一段距离。追兵如果继续跟你，就得离开原来的位置。",
      player: [124, 167, "你"],
      ally: [66, 59, "己方治疗", "top"],
      enemy: [283, 140, "追兵", "top"],
      route: "M368 162 Q246 201 152 171",
    },
    {
      label: "跑向治疗",
      point: "追兵能同时威胁两个人",
      note: "你把近战带到治疗旁边。红圈示意一次范围控制可能同时命中你和治疗，尽快横向分开。",
      player: [109, 95, "你"],
      ally: [66, 59, "己方治疗", "top"],
      enemy: [153, 74, "追兵", "top"],
      route: "M368 162 Q250 174 136 111",
      danger: [108, 78],
    },
  ],
  chase: [
    {
      label: "提前截路",
      point: "抢在对方前面到达出口",
      note: "对手正从右侧向柱子下方退。你从左侧直接切到出口，能留住突进应对他的下一次位移。",
      player: [201, 180, "你"],
      enemy: [325, 143, "目标"],
      retreat: true,
      pillar: true,
      route: "M65 78 Q76 154 173 176",
    },
    {
      label: "沿外圈追",
      point: "对手转向，你还在绕远",
      note: "你绕着大半根柱子去追对手现在的位置。等你赶到，他可能已经从下方拐走了。",
      player: [310, 64, "你", "top"],
      enemy: [325, 143, "目标"],
      retreat: true,
      pillar: true,
      route: "M65 78 Q162 -3 282 54",
    },
  ],
  healer: [
    {
      label: "提前换角度",
      point: "一步能躲控，队友也在视野内",
      note: "你是治疗。沿己方一侧跟随队友，柱子仍挡着敌方控制，队友也能接到你的治疗。",
      player: [164, 147, "你 · 治疗"],
      ally: [70, 68, "队友", "top"],
      enemy: [365, 85, "敌方控制", "top"],
      pillar: true,
      sight: { side: "enemy", edge: [275, 113] },
    },
    {
      label: "换位太晚",
      point: "被迫从危险的一侧探头",
      note: "队友已经去了另一侧。你留在原地会看不到队友，敌方却能对你施放控制。",
      player: [316, 152, "你 · 治疗"],
      ally: [70, 68, "队友", "top"],
      enemy: [365, 85, "敌方控制", "top"],
      pillar: true,
      sight: { side: "ally", edge: [189, 109] },
    },
  ],
};
const colors = { ally: "#84deb4", player: "#ffcc77", enemy: "#ff8e7f" };
function Marker({
  spot,
  side,
  facing,
}: {
  spot: Spot;
  side: keyof typeof colors;
  facing?: number;
}) {
  const [x, y, label, edge] = spot;
  const color = colors[side];
  return (
    <g transform={"translate(" + x + " " + y + ")"} stroke={color}>
      <circle r="20" strokeOpacity=".32" fill="#151514" />
      <circle r="16" strokeWidth="1.7" fill={color} fillOpacity=".14" />
      {side === "ally" ? (
        <path fill={color} d="M-2.5 -8h5v5.5H8v5H2.5V8h-5V2.5H-8v-5h5.5Z" />
      ) : side === "enemy" ? (
        <path
          fill="none"
          strokeWidth="2.4"
          strokeLinecap="round"
          d="M-7 -7L7 7M7 -7L-7 7M-7 -7h4M-7 -7v4M7 -7h-4M7 -7v4"
        />
      ) : (
        <path
          fill={color}
          transform={
            facing !== undefined ? "rotate(" + (90 + facing) + ")" : undefined
          }
          strokeLinejoin="round"
          d="M0 -9 L8 7 L0 3 L-8 7Z"
        />
      )}
      <text
        y={edge === "top" ? -28 : 39}
        fontSize="15"
        fontWeight="600"
        textAnchor="middle"
        stroke="#171614"
        strokeWidth="4"
        paintOrder="stroke"
        fill={color}
      >
        {label}
      </text>
    </g>
  );
}
function ArenaMap({ scene: s }: { scene: Scene }) {
  const id = useId();
  const [x, y] = s.player;
  const [ex, ey] = s.sight?.edge ?? [0, 0];
  return (
    <svg
      className="bs-map"
      viewBox="0 0 430 236"
      role="img"
      aria-label={s.label + "。" + s.note}
    >
      <defs>
        <pattern
          id={id + "grid"}
          height="24"
          width="24"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M24 0H0V24"
            fill="none"
            stroke="#e3c38f"
            strokeOpacity=".085"
          />
        </pattern>
        <marker
          id={id + "arrow"}
          markerHeight="7"
          markerWidth="7"
          refX="5"
          refY="3"
          orient="auto"
        >
          <path d="M0 0L6 3L0 6L1.5 3Z" fill={colors.player} />
        </marker>
      </defs>
      <rect width="430" height="236" fill={"url(#" + id + "grid)"} />
      <g fill="none" stroke="#c1a268" opacity=".19">
        <path d="M10 40L40 10H390L420 40V196L390 226H40L10 196Z" />
        <path d="M10 68V10H68 M362 10H420V68 M420 168V226H362 M68 226H10V168" />
        <circle cx="215" cy="118" r="98" strokeDasharray="2 8" />
      </g>
      {s.danger && (
        <circle
          cx={s.danger[0]}
          cy={s.danger[1]}
          r="61"
          fill="#fa71582e"
          stroke={colors.enemy}
          strokeDasharray="5 5"
        />
      )}
      {s.facing !== undefined && (
        <path
          transform={"translate(" + x + " " + y + ") rotate(" + s.facing + ")"}
          d="M0 0L79 -57A97.4 97.4 0 0 1 79 57Z"
          fill="#ffd07b28"
          stroke="#ffd07b88"
        />
      )}
      {s.sight &&
        (["ally", "enemy"] as const).map((side) => {
          const other = s[side]!;
          const blocked = s.sight?.side === side;
          return (
            <line
              key={side}
              x1={other[0]}
              y1={other[1]}
              x2={blocked ? ex : x}
              y2={blocked ? ey : y}
              stroke={colors[side]}
              strokeWidth="2.6"
              strokeDasharray={blocked ? "6 5" : undefined}
            />
          );
        })}
      {s.pillar && (
        <g transform="translate(232 117)">
          <circle r="49" fill="#100f0e" stroke="#9a8468" strokeOpacity=".5" />
          <path
            d="M-18 -43H18L43 -18V18L18 43H-18L-43 18V-18Z"
            fill="#38332c"
            stroke="#78644a"
            strokeWidth="2"
          />
          <circle r="34" fill="#27221e" stroke="#71614c" />
          <text textAnchor="middle" y="5" fill="#ddc9ab" fontSize="15">
            石柱
          </text>
        </g>
      )}
      {s.sight && (
        <path
          d="M-6 -6L6 6M-6 6L6 -6"
          strokeWidth="3.6"
          strokeLinecap="round"
          stroke={colors[s.sight.side]}
          transform={"translate(" + ex + " " + ey + ")"}
        />
      )}
      {s.retreat && (
        <g stroke={colors.enemy} strokeWidth="2.3" fill="none">
          <path d="M305 153Q273 179 233 181" strokeDasharray="5 4" />
          <path d="M244 175L232 181L245 186" />
        </g>
      )}
      {s.route && (
        <>
          <circle
            cx={s.route.split(" ")[0].slice(1)}
            cy={s.route.split(" ")[1]}
            r="6"
            fill="none"
            stroke={colors.player}
          />
          <path
            d={s.route}
            stroke={colors.player}
            strokeWidth="2.4"
            strokeDasharray="6 6"
            fill="none"
            markerEnd={"url(#" + id + "arrow)"}
          />
        </>
      )}
      {s.ally && <Marker side="ally" spot={s.ally} />}
      <Marker side="enemy" spot={s.enemy} />
      <Marker side="player" spot={s.player} facing={s.facing} />
    </svg>
  );
}

const casts = [
  {
    label: "骗到打断",
    point: "这一次打断已经交空",
    note: "你停读后，对手才按下打断。确认没有第二个人能断你，再读关键技能。",
    event: "对方交空",
    last: "接上关键读条",
  },
  {
    label: "对方没交",
    point: "停读了，威胁还在",
    note: "没有看到打断交掉，就不要把下一根条当成安全读条。血线告急时，先用瞬发或找队友帮忙。",
    event: "对方保留打断",
    last: "换角度或用瞬发",
  },
];
function CastChart({ index }: { index: number }) {
  const cast = casts[index];
  return (
    <div className="bs-cast" role="img" aria-label={cast.note}>
      <div>
        <span>你的施法</span>
        <b>读条</b>
        <em>停读</em>
        <b>{cast.last}</b>
      </div>
      <div>
        <span>对手动作</span>
        <strong>{cast.event}</strong>
      </div>
      <p>按先后顺序示意，停读时机因人而异。</p>
    </div>
  );
}
export default function Tactics({ id }: { id: string }) {
  const [index, change] = useState(0);
  const choices = id === "juke" ? casts : diagrams[id];
  if (!choices) return null;
  const entry = choices[index];
  return (
    <figure className="bs-tactics">
      {id === "juke" ? (
        <CastChart index={index} />
      ) : (
        <ArenaMap scene={diagrams[id][index]} />
      )}
      <figcaption>
        <div className="bs-options" role="group" aria-label="切换战术示意">
          {choices.map((c, i) => (
            <button
              key={c.label}
              onClick={() => change(i)}
              aria-pressed={i === index}
            >
              {c.label}
            </button>
          ))}
        </div>
        <div aria-live="polite">
          <strong className={index ? "risky" : ""}>
            {index ? <CircleAlert /> : <CircleCheck />}
            {entry.point}
          </strong>
          <p>{entry.note}</p>
        </div>
      </figcaption>
    </figure>
  );
}
