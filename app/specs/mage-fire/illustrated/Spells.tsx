import { ChevronRight } from "lucide-react";

// 取自法师天赋树和游戏技能图标。用专精区分同名的 NPC 技能。
const icons = {
  "火焰冲击": "spell_fire_fireball",
  "炎爆术": "spell_fire_fireball02",
  "燃烧": "spell_fire_sealoffire",
  "灼烧": "spell_fire_soulburn",
  "火焰冲撞": "spell_shaman_lavasurge",
  "炽热连击": "spell_fire_burningspeed",
  "过热高温": "spell_fire_burnout",
  "热力迸发": "ability_mage_worldinflames",
  "火球术": "spell_fire_flamebolt",
  "热能闪光": "ability_rhyolith_magmaflow_wave",
  "变形术": "spell_nature_polymorph",
  "龙息术": "inv_misc_head_dragon_01",
  "闪光术": "spell_arcane_massdispel",
  "闪现术": "spell_arcane_blink",
  "冰霜之环": "spell_frost_ring-of-frost",
  "冰霜新星": "spell_frost_frostnova",
  "冰墙": "ability_mage_icewall",
  "法术反制": "spell_frost_iceshock",
  "操控时间": "spell_mage_altertime",
  "强化隐形术": "ability_mage_greaterinvisibility",
  "群体隐形": "ability_mage_massinvisibility",
  "寒冰新星": "spell_mage_icenova",
  "寒冰屏障": "spell_frost_frost",
  "烈焰护体": "ability_mage_moltenarmor",
  "角斗士的勋章": "ability_pvp_gladiatormedallion",
  "炙灼": "spell_fire_rune",
  "法术吸取": "spell_arcane_arcane02",
  "解除诅咒": "spell_nature_removecurse",
  "超强能量屏障": "ability_racial_magicalresistance",
  "牧羊大师": "spell_nature_doublepolymorph2",
  "积雪": "spell_fire_blueflamestrike",
  "肾击": "ability_rogue_kidneyshot",
  "烟雾弹": "ability_rogue_smoke",
  "冲锋": "ability_warrior_charge",
  "百发百中": "ability_trueshot",
  "树皮术": "spell_nature_stoneclawtotem",
  "闷棍": "ability_sap"
} as const;

export type SpellName = keyof typeof icons;

export function SpellIcon({ name, size = 26 }: { name: SpellName; size?: number }) {
  return (
    <img className="fg-icon" src={`/icons/fire/${icons[name]}.jpg`} width={size} height={size} alt="" />
  );
}

export function Spell({ name, label }: { name: SpellName; label?: string }) {
  return <span className="fg-spell"><SpellIcon name={name} />{label ?? name}</span>;
}

export function Chain({ spells }: { spells: SpellName[] }) {
  return (
    <ol className="fg-chain" aria-label="技能顺序">
      {spells.map((name, i) => (
        <li key={i}>
          {i > 0 && <ChevronRight size={16} aria-hidden />}
          <Spell name={name} />
        </li>
      ))}
    </ol>
  );
}
