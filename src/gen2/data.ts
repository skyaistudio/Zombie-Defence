import {
  DerivedHeroStats,
  DraftCard,
  EquipSlotDef,
  EquipSlotId,
  Gen2Progress,
  Gen2Stage,
  RarityTier,
  SkillFamily,
  SkillMeta,
  SynergyDef,
  SynergyId,
  TacticalGem,
  WallModuleDef,
  WallModuleId,
} from './types';

export const GEN2_ASSETS = {
  battlefieldBg: '/src/assets/images/gen2_portrait_battlefield_1796622355218.jpg',
  lobbyBaseBg: '/src/assets/images/gen2_portrait_lobby_base_1796622357792.jpg',
  heroPortrait: '/src/assets/images/gen2_commander_hero_1796622356938.jpg',
  stageHighwayPreview: '/src/assets/images/map_highway_outpost_1796621394903.jpg',
  stageHarborPreview: '/src/assets/images/map_industrial_bridge_1796621396780.jpg',
  stageCanyonPreview: '/src/assets/images/map_red_canyon_1796621397804.jpg',
  equipHelmet: '/src/assets/images/equip_tactical_helmet_1796627007768.jpg',
  equipArmor: '/src/assets/images/equip_heavy_armor_1796627008419.jpg',
  equipGloves: '/src/assets/images/equip_exo_gloves_1796627009681.jpg',
  equipBracer: '/src/assets/images/equip_electro_bracer_1796627008956.jpg',
  equipPants: '/src/assets/images/equip_combat_pants_1796627012189.jpg',
  equipBoots: '/src/assets/images/equip_swift_boots_1796627012175.jpg',
  uiPanelMilitary: '/src/assets/images/ui_panel_military.png',
  uiHudPlate: '/src/assets/images/ui_hud_plate.png',
  uiBtnAmber: '/src/assets/images/ui_btn_amber.png',
  uiBtnEmerald: '/src/assets/images/ui_btn_emerald.png',
  uiBtnCrimson: '/src/assets/images/ui_btn_crimson.png',
  uiBtnSteel: '/src/assets/images/ui_btn_steel.png',
  uiBtnUltimate: '/src/assets/images/ui_btn_ultimate.png',
} as const;

export const EQUIP_SLOTS: EquipSlotDef[] = [
  { id: 'HELMET', name: '战术头盔', image: GEN2_ASSETS.equipHelmet, statType: 'ATK', baseValue: 26, perLevel: 9, desc: '增强瞄准火控，提升全局基础攻击' },
  { id: 'ARMOR', name: '重型防弹衣', image: GEN2_ASSETS.equipArmor, statType: 'WALL_HP', baseValue: 260, perLevel: 95, desc: '联动堡垒防线，提升最大城墙耐久' },
  { id: 'GLOVES', name: '外骨骼手套', image: GEN2_ASSETS.equipGloves, statType: 'CRIT', baseValue: 4, perLevel: 1.5, desc: '稳定枪械后坐力，大幅提高暴击率' },
  { id: 'BRACER', name: '电磁护腕', image: GEN2_ASSETS.equipBracer, statType: 'ATK', baseValue: 22, perLevel: 8, desc: '强化元素核心输出与基础伤害' },
  { id: 'PANTS', name: '防化作战裤', image: GEN2_ASSETS.equipPants, statType: 'WALL_HP', baseValue: 210, perLevel: 80, desc: '提升防线抗冲击与耐久上限' },
  { id: 'BOOTS', name: '疾行战靴', image: GEN2_ASSETS.equipBoots, statType: 'CRIT', baseValue: 3, perLevel: 1.2, desc: '提升战术响应速度与弱点暴击' },
];

export function getEquipRarity(level: number): { tier: RarityTier; label: string; border: string; bg: string; text: string } {
  if (level >= 10) {
    return {
      tier: 'LEGENDARY',
      label: '传说',
      border: 'border-amber-400',
      bg: 'from-amber-600/35 to-amber-950/85',
      text: 'text-amber-300',
    };
  }
  if (level >= 5) {
    return {
      tier: 'EPIC',
      label: '史诗',
      border: 'border-purple-400',
      bg: 'from-purple-600/35 to-purple-950/85',
      text: 'text-purple-300',
    };
  }
  return {
    tier: 'RARE',
    label: '精良',
    border: 'border-sky-400',
    bg: 'from-sky-600/30 to-slate-900/90',
    text: 'text-sky-300',
  };
}

export const TACTICAL_GEMS: TacticalGem[] = [
  {
    id: 'gem_start_cryo',
    name: '极寒核心宝石',
    rarity: 'EPIC',
    effectKey: 'START_CRYO',
    shortTag: '开局干冰弹',
    desc: '进入战斗立即解锁【干冰弹】，更快成型冰雷/冰光元素融合',
    color: '#38BDF8',
  },
  {
    id: 'gem_crit_boost',
    name: '狙击鹰眼宝石',
    rarity: 'RARE',
    effectKey: 'CRIT_BOOST',
    shortTag: '暴击率 +12%',
    desc: '全局枪械与技能暴击率永久提升 12%',
    color: '#F59E0B',
  },
  {
    id: 'gem_shield_break',
    name: '穿甲高压宝石',
    rarity: 'EPIC',
    effectKey: 'ELECTRO_SHIELD_BREAK',
    shortTag: '破盾 +60%',
    desc: '对重装防暴盾与领主护甲造成 +60% 额外破盾伤害',
    color: '#A78BFA',
  },
  {
    id: 'gem_wall_guard',
    name: '铁壁减伤宝石',
    rarity: 'RARE',
    effectKey: 'WALL_DAMAGE_REDUCE',
    shortTag: '城墙减伤 18%',
    desc: '堡垒防线受到的所有丧尸攻击伤害降低 18%',
    color: '#4ADE80',
  },
  {
    id: 'gem_start_thermo',
    name: '烈焰先遣宝石',
    rarity: 'LEGENDARY',
    effectKey: 'START_THERMO',
    shortTag: '开局温压弹',
    desc: '开局直接装配【温压弹】，极大缓解前期尸潮清场压力',
    color: '#F97316',
  },
  {
    id: 'gem_ult_speed',
    name: '核能蓄电宝石',
    rarity: 'LEGENDARY',
    effectKey: 'ULT_CHARGE_SPEED',
    shortTag: '大招充能 +45%',
    desc: '击杀丧尸获得的核爆大招能量提升 45%',
    color: '#FB7185',
  },
];

export const SKILL_META: Record<SkillFamily, SkillMeta> = {
  RIFLE: {
    id: 'RIFLE',
    name: '突击步枪',
    element: 'PHYSICAL',
    color: '#F59E0B',
    desc: '主力连发步枪，稳定压制前排并支持齐射与火焰弹改造',
    milestones: [
      { level: 3, label: 'Lv.3 质变：基础穿透 +1' },
      { level: 6, label: 'Lv.6 质变：开局自带双发齐射' },
    ],
  },
  CRYO: {
    id: 'CRYO',
    name: '干冰弹',
    element: 'ICE',
    color: '#38BDF8',
    desc: '低温急冻弹幕，冻结减速尸潮，触发冰系融合的核心枢纽',
    milestones: [
      { level: 3, label: 'Lv.3 质变：初始干冰齐发数 +1' },
      { level: 6, label: 'Lv.6 质变：冻结持续时间 +0.8秒' },
    ],
  },
  THERMO: {
    id: 'THERMO',
    name: '温压弹',
    element: 'FIRE',
    color: '#F97316',
    desc: '高爆火球范围轰炸并附带击退灼烧，克制极寒与密集尸群',
    milestones: [
      { level: 3, label: 'Lv.3 质变：爆炸范围扩大 20%' },
      { level: 6, label: 'Lv.6 质变：温压弹冷却缩减 20%' },
    ],
  },
  ELECTRO: {
    id: 'ELECTRO',
    name: '电磁穿刺',
    element: 'ELECTRIC',
    color: '#818CF8',
    desc: '天降雷击直穿重盾护甲并附带麻痹，酸雾与重装关卡王牌',
    milestones: [
      { level: 3, label: 'Lv.3 质变：初始落雷目标 +1' },
      { level: 6, label: 'Lv.6 质变：无视护盾暴击率 +20%' },
    ],
  },
  JEEP: {
    id: 'JEEP',
    name: '装甲战车',
    element: 'PHYSICAL',
    color: '#84CC16',
    desc: '从城门冲出带探照灯一路碾压击飞整条防线上的丧尸',
    milestones: [
      { level: 3, label: 'Lv.3 质变：发车冷却 -15%' },
      { level: 6, label: 'Lv.6 质变：撞击击退力度 +40%' },
    ],
  },
  LASER: {
    id: 'LASER',
    name: '高能射线',
    element: 'LASER',
    color: '#22D3EE',
    desc: '持续聚焦激光柱贯通防线，精准点杀精英与攻城巨兽',
    milestones: [
      { level: 3, label: 'Lv.3 质变：射线持续时间 +0.6秒' },
      { level: 6, label: 'Lv.6 质变：对 Boss 额外伤害 +30%' },
    ],
  },
};

export const SKILL_ORDER: SkillFamily[] = ['RIFLE', 'CRYO', 'THERMO', 'ELECTRO', 'JEEP', 'LASER'];

export const WALL_MODULES: Record<WallModuleId, WallModuleDef> = {
  SHOCK_FENCE: {
    id: 'SHOCK_FENCE',
    name: '高压电网栅栏',
    shortName: '高压电网',
    color: '#60A5FA',
    maxLevel: 3,
    desc: '城墙前沿架设高压电网，持续电击并减速贴墙丧尸',
  },
  SENTRY_TURRET: {
    id: 'SENTRY_TURRET',
    name: '双联哨戒副炮',
    shortName: '哨戒炮台',
    color: '#FBBF24',
    maxLevel: 3,
    desc: '左右城垛部署自动机枪炮塔，提供立体交叉压制火力',
  },
  WALL_FLAME: {
    id: 'WALL_FLAME',
    name: '城门烈焰喷口',
    shortName: '烈焰喷口',
    color: '#FB923C',
    maxLevel: 3,
    desc: '定期向城墙前方喷射高温火墙，蒸发近身尸潮',
  },
  REPAIR_DRONE: {
    id: 'REPAIR_DRONE',
    name: '工程维修坞',
    shortName: '维修无人机',
    color: '#4ADE80',
    maxLevel: 3,
    desc: '纳米焊修无人机定期修复城墙耐久，冲击完美三星',
  },
};

export const SYNERGIES: Record<SynergyId, SynergyDef> = {
  SHATTER_NOVA: {
    id: 'SHATTER_NOVA',
    name: '绝对零度碎裂',
    requires: ['CRYO', 'LASER'],
    color: '#38BDF8',
    shortDesc: '干冰弹 + 高能射线',
    effectDesc: '高能射线扫过冻结目标引爆【碎冰冲击】，造成 240% 范围爆裂！',
  },
  SUPERCONDUCT_CHAIN: {
    id: 'SUPERCONDUCT_CHAIN',
    name: '超导连锁雷网',
    requires: ['ELECTRO', 'CRYO'],
    color: '#A78BFA',
    shortDesc: '电磁穿刺 + 干冰弹',
    effectDesc: '天雷击中冰冻目标后自动传导 5 段超导链式闪电，全屏麻痹！',
  },
  INFERNO_JEEP: {
    id: 'INFERNO_JEEP',
    name: '烈焰推土战车',
    requires: ['THERMO', 'JEEP'],
    color: '#F97316',
    shortDesc: '温压弹 + 装甲战车',
    effectDesc: '装甲战车燃起烈焰装甲，冲锋留下火海并触发二次爆燃击飞！',
  },
};

// 4 Truly Differentiated 10-Wave Stages (Distinct Weather, Elemental Modifiers, Enemy Mix, & Loot!)
export const GEN2_STAGES: Gen2Stage[] = [
  {
    id: 1,
    code: '01',
    name: '废弃高架隧道',
    regionTag: '荒野公路 · 尘雾黄昏',
    subtitle: '常规尸潮探路防线，高频刷新可引爆红油桶，适合熟悉构筑与节奏',
    traitTitle: '战场特性 · 油罐补给线',
    traitDesc: '道路高频投放高爆红油桶，火系与物理伤害均衡（全系 100%）。',
    recommendedPower: 950,
    weather: 'DUST',
    bgTint: 'rgba(245, 158, 11, 0.05)',
    mapPreview: GEN2_ASSETS.stageHighwayPreview,
    wallHp: 2200,
    enemyScale: 1.0,
    elementModifiers: { FIRE: 1.0, ICE: 1.0, ELECTRIC: 1.0, PHYSICAL: 1.0 },
    rewardGold: 380,
    rewardBlueprints: 6,
    rewardManuals: 5,
    rewardGems: 32,
    waves: [
      { wave: 1, title: '先遣游荡尸群', spawnInterval: 1.35, totalCount: 11, weights: { RUNNER: 0.85, FAT_BILE: 0.15 }, hazardKind: 'OIL_BARREL' },
      { wave: 2, title: '饥饿变异潮', spawnInterval: 1.2, totalCount: 14, weights: { RUNNER: 0.68, FAT_BILE: 0.32 } },
      { wave: 3, title: '公路油桶伏击', spawnInterval: 1.1, totalCount: 16, weights: { RUNNER: 0.55, FAT_BILE: 0.35, RIOT_SHIELD: 0.1 }, hazardKind: 'OIL_BARREL' },
      { wave: 4, title: '防暴队残骸', spawnInterval: 1.05, totalCount: 18, weights: { RUNNER: 0.45, FAT_BILE: 0.25, RIOT_SHIELD: 0.3 } },
      { wave: 5, title: '入夜精英突袭', spawnInterval: 0.96, totalCount: 20, weights: { RUNNER: 0.38, FAT_BILE: 0.27, RIOT_SHIELD: 0.2, BOMBER: 0.15 }, hazardKind: 'OIL_BARREL' },
      { wave: 6, title: '暗夜狂潮', spawnInterval: 0.88, totalCount: 24, weights: { RUNNER: 0.5, FAT_BILE: 0.25, BOMBER: 0.25 } },
      { wave: 7, title: '重盾推进阵', spawnInterval: 0.92, totalCount: 22, weights: { RUNNER: 0.3, RIOT_SHIELD: 0.4, FAT_BILE: 0.3 }, hazardKind: 'EMP_CELL' },
      { wave: 8, title: '爆破工兵连', spawnInterval: 0.82, totalCount: 26, weights: { RUNNER: 0.4, BOMBER: 0.35, FAT_BILE: 0.25 }, hazardKind: 'OIL_BARREL' },
      { wave: 9, title: '终末前哨波', spawnInterval: 0.76, totalCount: 28, weights: { RUNNER: 0.35, FAT_BILE: 0.25, RIOT_SHIELD: 0.22, BOMBER: 0.18 } },
      { wave: 10, title: '领主降临 · 公路巨兽', spawnInterval: 0.95, totalCount: 20, weights: { RUNNER: 0.45, FAT_BILE: 0.3, RIOT_SHIELD: 0.25 }, spawnBoss: true, bossName: '公路屠夫领主', hazardKind: 'OIL_BARREL' },
    ],
  },
  {
    id: 2,
    code: '02',
    name: '毒雾工业码头',
    regionTag: '生化港区 · 酸雨迷雾',
    subtitle: '酸雨倾盆与大批剧毒胖尸压境，弱电+40% / 抗火-25%，高压电箱频发',
    traitTitle: '战场特性 · 酸雨导电（弱电 +40% / 抗火 -25%）',
    traitDesc: '潮湿酸雨使【电磁穿刺】与【干冰弹】伤害暴涨；建议携带高压电箱与超导雷网！',
    recommendedPower: 1550,
    weather: 'ACID_RAIN',
    bgTint: 'rgba(34, 197, 94, 0.1)',
    mapPreview: GEN2_ASSETS.stageHarborPreview,
    wallHp: 2400,
    enemyScale: 1.38,
    elementModifiers: { FIRE: 0.75, ICE: 1.2, ELECTRIC: 1.4, PHYSICAL: 1.0 },
    rewardGold: 560,
    rewardBlueprints: 9,
    rewardManuals: 8,
    rewardGems: 48,
    waves: [
      { wave: 1, title: '港区酸液感染体', spawnInterval: 1.3, totalCount: 12, weights: { FAT_BILE: 0.55, RUNNER: 0.45 }, hazardKind: 'EMP_CELL' },
      { wave: 2, title: '剧毒吞噬潮', spawnInterval: 1.15, totalCount: 15, weights: { FAT_BILE: 0.65, RUNNER: 0.35 } },
      { wave: 3, title: '高压配电危机', spawnInterval: 1.05, totalCount: 18, weights: { FAT_BILE: 0.5, RUNNER: 0.32, BOMBER: 0.18 }, hazardKind: 'EMP_CELL' },
      { wave: 4, title: '生化盾墙', spawnInterval: 1.0, totalCount: 19, weights: { FAT_BILE: 0.45, RIOT_SHIELD: 0.35, RUNNER: 0.2 } },
      { wave: 5, title: '酸雨深夜突袭', spawnInterval: 0.9, totalCount: 22, weights: { FAT_BILE: 0.48, BOMBER: 0.27, RIOT_SHIELD: 0.25 }, hazardKind: 'EMP_CELL' },
      { wave: 6, title: '腐蚀狂奔潮', spawnInterval: 0.82, totalCount: 26, weights: { RUNNER: 0.52, FAT_BILE: 0.48 } },
      { wave: 7, title: '毒爆军团', spawnInterval: 0.85, totalCount: 25, weights: { FAT_BILE: 0.42, BOMBER: 0.38, RIOT_SHIELD: 0.2 }, hazardKind: 'EMP_CELL' },
      { wave: 8, title: '重装生化队', spawnInterval: 0.8, totalCount: 27, weights: { RIOT_SHIELD: 0.42, FAT_BILE: 0.38, RUNNER: 0.2 } },
      { wave: 9, title: '港口全面失控', spawnInterval: 0.72, totalCount: 30, weights: { FAT_BILE: 0.45, BOMBER: 0.25, RIOT_SHIELD: 0.3 }, hazardKind: 'EMP_CELL' },
      { wave: 10, title: '领主降临 · 剧毒海怪', spawnInterval: 0.9, totalCount: 22, weights: { FAT_BILE: 0.58, BOMBER: 0.22, RIOT_SHIELD: 0.2 }, spawnBoss: true, bossName: '港区毒液泰坦', hazardKind: 'EMP_CELL' },
    ],
  },
  {
    id: 3,
    code: '03',
    name: '赤岩重盾峡谷',
    regionTag: '红岩隔离带 · 沙尘暴',
    subtitle: '防暴重盾军团密集推进，常规子弹受阻，考验破盾与装甲战车冲锋',
    traitTitle: '战场特性 · 钢铁重盾（物理 -20% / 电与火 +30%）',
    traitDesc: '大量防暴盾尸正面格挡步枪子弹；使用【电磁穿刺】【温压弹】【装甲战车】强行破盾！',
    recommendedPower: 2250,
    weather: 'SANDSTORM',
    bgTint: 'rgba(234, 88, 12, 0.11)',
    mapPreview: GEN2_ASSETS.stageCanyonPreview,
    wallHp: 2600,
    enemyScale: 1.78,
    elementModifiers: { FIRE: 1.3, ICE: 1.0, ELECTRIC: 1.3, PHYSICAL: 0.8 },
    rewardGold: 780,
    rewardBlueprints: 13,
    rewardManuals: 11,
    rewardGems: 68,
    waves: [
      { wave: 1, title: '峡谷重盾先锋', spawnInterval: 1.25, totalCount: 13, weights: { RIOT_SHIELD: 0.55, RUNNER: 0.45 }, hazardKind: 'OIL_BARREL' },
      { wave: 2, title: '盾墙方阵', spawnInterval: 1.1, totalCount: 16, weights: { RIOT_SHIELD: 0.6, FAT_BILE: 0.4 } },
      { wave: 3, title: '烈焰爆破突袭', spawnInterval: 1.0, totalCount: 19, weights: { RIOT_SHIELD: 0.45, BOMBER: 0.35, RUNNER: 0.2 }, hazardKind: 'OIL_BARREL' },
      { wave: 4, title: '沙暴疾行队', spawnInterval: 0.94, totalCount: 22, weights: { RUNNER: 0.55, RIOT_SHIELD: 0.45 } },
      { wave: 5, title: '铁甲中场冲锋', spawnInterval: 0.86, totalCount: 24, weights: { RIOT_SHIELD: 0.5, BOMBER: 0.25, FAT_BILE: 0.25 }, hazardKind: 'EMP_CELL' },
      { wave: 6, title: '双翼爆破潮', spawnInterval: 0.8, totalCount: 27, weights: { BOMBER: 0.4, RUNNER: 0.35, RIOT_SHIELD: 0.25 } },
      { wave: 7, title: '钢铁重步兵团', spawnInterval: 0.82, totalCount: 26, weights: { RIOT_SHIELD: 0.65, FAT_BILE: 0.35 }, hazardKind: 'OIL_BARREL' },
      { wave: 8, title: '狂沙混合军团', spawnInterval: 0.75, totalCount: 29, weights: { RIOT_SHIELD: 0.4, BOMBER: 0.3, RUNNER: 0.3 } },
      { wave: 9, title: '峡谷总攻', spawnInterval: 0.7, totalCount: 32, weights: { RIOT_SHIELD: 0.45, BOMBER: 0.3, FAT_BILE: 0.25 }, hazardKind: 'OIL_BARREL' },
      { wave: 10, title: '领主降临 · 赤岩重甲王', spawnInterval: 0.88, totalCount: 24, weights: { RIOT_SHIELD: 0.55, BOMBER: 0.25, RUNNER: 0.2 }, spawnBoss: true, bossName: '赤岩钢铁巨兽', hazardKind: 'OIL_BARREL' },
    ],
  },
  {
    id: 4,
    code: '04',
    name: '极寒核电防线',
    regionTag: '冻土反应堆 · 暴风雪',
    subtitle: '暴雪覆盖的终极防线，丧尸抗冰-35% / 极度弱火+50%，第5与10波双领主压境',
    traitTitle: '战场特性 · 极寒冻土（弱火 +50% / 抗冰 -35%）',
    traitDesc: '推荐【温压弹 + 装甲战车】烈焰推土流！第 5 波与第 10 波将遭遇双领主级 Boss！',
    recommendedPower: 3000,
    weather: 'BLIZZARD',
    bgTint: 'rgba(56, 189, 248, 0.14)',
    mapPreview: GEN2_ASSETS.battlefieldBg,
    wallHp: 2800,
    enemyScale: 2.25,
    elementModifiers: { FIRE: 1.5, ICE: 0.65, ELECTRIC: 1.15, PHYSICAL: 1.0 },
    rewardGold: 1080,
    rewardBlueprints: 18,
    rewardManuals: 16,
    rewardGems: 95,
    waves: [
      { wave: 1, title: '霜冻感染者', spawnInterval: 1.2, totalCount: 14, weights: { RUNNER: 0.55, FAT_BILE: 0.45 }, hazardKind: 'OIL_BARREL' },
      { wave: 2, title: '冰原重盾队', spawnInterval: 1.05, totalCount: 18, weights: { RIOT_SHIELD: 0.45, FAT_BILE: 0.35, RUNNER: 0.2 } },
      { wave: 3, title: '暴雪爆破手', spawnInterval: 0.96, totalCount: 21, weights: { BOMBER: 0.35, RUNNER: 0.4, RIOT_SHIELD: 0.25 }, hazardKind: 'OIL_BARREL' },
      { wave: 4, title: '冻土狂袭', spawnInterval: 0.88, totalCount: 24, weights: { RUNNER: 0.5, FAT_BILE: 0.3, BOMBER: 0.2 } },
      { wave: 5, title: '中场警报 · 霜甲先锋王', spawnInterval: 0.98, totalCount: 18, weights: { RUNNER: 0.5, RIOT_SHIELD: 0.5 }, spawnBoss: true, bossName: '极寒先锋领主', hazardKind: 'OIL_BARREL' },
      { wave: 6, title: '核电失控潮', spawnInterval: 0.8, totalCount: 28, weights: { FAT_BILE: 0.4, BOMBER: 0.3, RUNNER: 0.3 } },
      { wave: 7, title: '冰霜盾阵', spawnInterval: 0.78, totalCount: 29, weights: { RIOT_SHIELD: 0.5, FAT_BILE: 0.3, BOMBER: 0.2 }, hazardKind: 'EMP_CELL' },
      { wave: 8, title: '极夜绝命冲锋', spawnInterval: 0.72, totalCount: 31, weights: { RUNNER: 0.4, BOMBER: 0.35, RIOT_SHIELD: 0.25 } },
      { wave: 9, title: '反应堆决战前夜', spawnInterval: 0.68, totalCount: 34, weights: { RIOT_SHIELD: 0.35, FAT_BILE: 0.35, BOMBER: 0.3 }, hazardKind: 'OIL_BARREL' },
      { wave: 10, title: '最终领主 · 冻土毁灭者', spawnInterval: 0.85, totalCount: 26, weights: { RIOT_SHIELD: 0.4, BOMBER: 0.3, FAT_BILE: 0.3 }, spawnBoss: true, bossName: '核电毁灭泰坦', hazardKind: 'OIL_BARREL' },
    ],
  },
];

export const GEN2_MISSIONS = [
  {
    id: 'g2_gear_3',
    title: '军械武装升级',
    desc: '在【角色】页累计强化装备 3 次',
    statKey: 'gearUpgrades' as const,
    target: 3,
    gold: 320,
    blueprints: 10,
    manuals: 6,
  },
  {
    id: 'g2_skill_2',
    title: '核心技能研习',
    desc: '在【核心】页永久升级技能 2 次',
    statKey: 'skillUpgrades' as const,
    target: 2,
    gold: 350,
    blueprints: 8,
    manuals: 10,
  },
  {
    id: 'g2_synergy_1',
    title: '元素超武共鸣',
    desc: '局内成功触发 1 次跨技能元素融合',
    statKey: 'synergiesActivated' as const,
    target: 1,
    gold: 400,
    blueprints: 10,
    manuals: 10,
  },
  {
    id: 'g2_barrel_3',
    title: '精准定点爆破',
    desc: '拖拽集火引爆 3 个路边油桶或高压电箱',
    statKey: 'barrelsDetonated' as const,
    target: 3,
    gold: 320,
    blueprints: 8,
    manuals: 8,
  },
  {
    id: 'g2_clear_1',
    title: '突破第一防区',
    desc: '完整击退 10 波尸潮通关任意关卡',
    statKey: 'stagesCleared' as const,
    target: 1,
    gold: 500,
    blueprints: 14,
    manuals: 12,
  },
];

export const DEFAULT_GEN2_PROGRESS: Gen2Progress = {
  heroLevel: 1,
  heroRank: 1,
  xp: 0,
  gold: 420,
  gems: 45,
  blueprints: 6,
  manuals: 5,
  stamina: 120,
  stageStars: { 1: 0, 2: 0, 3: 0, 4: 0 },
  equipmentLevels: {
    HELMET: 1,
    ARMOR: 1,
    GLOVES: 1,
    BRACER: 1,
    PANTS: 1,
    BOOTS: 1,
  },
  skillLevels: {
    RIFLE: 1,
    CRYO: 1,
    THERMO: 1,
    ELECTRO: 1,
    JEEP: 1,
    LASER: 1,
  },
  wallMetaLevels: {
    SHOCK_FENCE: 0,
    SENTRY_TURRET: 0,
    WALL_FLAME: 0,
    REPAIR_DRONE: 0,
  },
  ownedGemIds: ['gem_crit_boost', 'gem_wall_guard'],
  equippedGemIds: ['gem_crit_boost'],
  stats: {
    totalKills: 0,
    synergiesActivated: 0,
    barrelsDetonated: 0,
    wallModulesBuilt: 0,
    stagesCleared: 0,
    gearUpgrades: 0,
    skillUpgrades: 0,
  },
  claimedMissions: [],
  sfxEnabled: true,
};

const GEN2_STORAGE_KEY = 'iron_bastion_gen2_rpg_v3';

export function loadGen2Progress(): Gen2Progress {
  try {
    const raw = localStorage.getItem(GEN2_STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_GEN2_PROGRESS);
    const parsed = JSON.parse(raw) as Partial<Gen2Progress>;
    return {
      ...DEFAULT_GEN2_PROGRESS,
      ...parsed,
      stageStars: { ...DEFAULT_GEN2_PROGRESS.stageStars, ...(parsed.stageStars ?? {}) },
      equipmentLevels: { ...DEFAULT_GEN2_PROGRESS.equipmentLevels, ...(parsed.equipmentLevels ?? {}) },
      skillLevels: { ...DEFAULT_GEN2_PROGRESS.skillLevels, ...(parsed.skillLevels ?? {}) },
      wallMetaLevels: { ...DEFAULT_GEN2_PROGRESS.wallMetaLevels, ...(parsed.wallMetaLevels ?? {}) },
      stats: { ...DEFAULT_GEN2_PROGRESS.stats, ...(parsed.stats ?? {}) },
    };
  } catch {
    return structuredClone(DEFAULT_GEN2_PROGRESS);
  }
}

export function saveGen2Progress(p: Gen2Progress) {
  try {
    localStorage.setItem(GEN2_STORAGE_KEY, JSON.stringify(p));
  } catch {
    // ignore quota errors
  }
}

export function computeHeroStats(p: Gen2Progress): DerivedHeroStats {
  let totalAtk = 42 + p.heroRank * 18 + p.heroLevel * 2;
  let bonusWallHp = p.heroRank * 180;
  let critPct = 8 + p.heroRank * 2;
  let wallDamageReduction = 0;

  for (const slot of EQUIP_SLOTS) {
    const lvl = p.equipmentLevels[slot.id] ?? 1;
    const rarityMult = lvl >= 10 ? 1.35 : lvl >= 5 ? 1.18 : 1.0;
    const val = (slot.baseValue + (lvl - 1) * slot.perLevel) * rarityMult;
    if (slot.statType === 'ATK') totalAtk += val;
    else if (slot.statType === 'WALL_HP') bonusWallHp += val;
    else if (slot.statType === 'CRIT') critPct += val;
  }

  for (const gid of p.equippedGemIds) {
    const gem = TACTICAL_GEMS.find((g) => g.id === gid);
    if (!gem) continue;
    if (gem.effectKey === 'CRIT_BOOST') critPct += 12;
    if (gem.effectKey === 'WALL_DAMAGE_REDUCE') wallDamageReduction += 0.18;
  }

  const skillSum = Object.values(p.skillLevels).reduce((a, b) => a + b, 0);
  const wallSum = Object.values(p.wallMetaLevels).reduce((a, b) => a + b, 0);
  const combatPower = Math.round(
    totalAtk * 5.2 + bonusWallHp * 0.45 + critPct * 16 + skillSum * 65 + wallSum * 85 + p.equippedGemIds.length * 140
  );

  return {
    totalAtk: Math.round(totalAtk),
    critChance: Math.min(0.65, critPct / 100),
    bonusWallHp: Math.round(bonusWallHp),
    wallDamageReduction: Math.min(0.4, wallDamageReduction),
    combatPower,
  };
}

export function rollDraftCards(
  unlockedSkills: Set<SkillFamily>,
  skillMetaLevels: Record<SkillFamily, number>,
  wallLevels: Record<WallModuleId, number>,
  rifleFlame: boolean,
  jeepHeavy: boolean
): DraftCard[] {
  const pool: DraftCard[] = [];

  const getSynergyHint = (candidate: SkillFamily): string | undefined => {
    for (const syn of Object.values(SYNERGIES)) {
      const [a, b] = syn.requires;
      if (candidate === a && unlockedSkills.has(b)) return `激活【${syn.name}】融合！`;
      if (candidate === b && unlockedSkills.has(a)) return `激活【${syn.name}】融合！`;
    }
    return undefined;
  };

  const unlockDefs: Array<{ fam: SkillFamily; key: DraftCard['effectKey']; title: string; sub: string }> = [
    { fam: 'CRYO', key: 'UNLOCK_CRYO', title: '干冰弹', sub: '学习干冰弹，冻结并脆化前方尸潮' },
    { fam: 'THERMO', key: 'UNLOCK_THERMO', title: '温压弹', sub: '学习温压弹，高爆火球轰击并击退群尸' },
    { fam: 'ELECTRO', key: 'UNLOCK_ELECTRO', title: '电磁穿刺', sub: '学习电磁穿刺，天降高压雷击麻痹破盾' },
    { fam: 'JEEP', key: 'UNLOCK_JEEP', title: '装甲战车', sub: '学习装甲战车，城门发车碾压整条道路' },
    { fam: 'LASER', key: 'UNLOCK_LASER', title: '高能射线', sub: '学习高能射线，持续聚焦激光横扫战场' },
  ];

  for (const u of unlockDefs) {
    if (!unlockedSkills.has(u.fam)) {
      const hint = getSynergyHint(u.fam);
      const sLvl = skillMetaLevels[u.fam] ?? 1;
      pool.push({
        id: u.key,
        kind: 'SKILL_UNLOCK',
        skillFamily: u.fam,
        title: `${u.title} Lv.${sLvl}`,
        subtitle: u.sub,
        tag: hint ? 'SYNERGY' : 'NEW',
        synergyHint: hint,
        accentColor: SKILL_META[u.fam].color,
        effectKey: u.key,
      });
    }
  }

  pool.push(
    {
      id: 'RIFLE_MULTISHOT',
      kind: 'SKILL_UPGRADE',
      skillFamily: 'RIFLE',
      title: '弹道齐射 +1',
      subtitle: '主武器连发弹道 +1，火力覆盖大幅提升',
      accentColor: SKILL_META.RIFLE.color,
      effectKey: 'RIFLE_MULTISHOT',
    },
    {
      id: 'RIFLE_DAMAGE',
      kind: 'SKILL_UPGRADE',
      skillFamily: 'RIFLE',
      title: '穿甲弹头增幅',
      subtitle: '突击步枪伤害 +45%，穿透 +1',
      accentColor: SKILL_META.RIFLE.color,
      effectKey: 'RIFLE_DAMAGE',
    }
  );
  if (!rifleFlame) {
    pool.push({
      id: 'RIFLE_FLAME',
      kind: 'SKILL_UPGRADE',
      skillFamily: 'RIFLE',
      title: '高爆火焰子弹',
      subtitle: '步枪子弹点燃目标并造成持续灼烧',
      tag: 'EVOLVE',
      accentColor: '#FB923C',
      effectKey: 'RIFLE_FLAME',
    });
  }

  if (unlockedSkills.has('CRYO')) {
    pool.push({
      id: 'CRYO_FREEZE',
      kind: 'SKILL_UPGRADE',
      skillFamily: 'CRYO',
      title: '深寒齐发',
      subtitle: '干冰弹数量 +2，冻结持续时间 +1.0 秒',
      accentColor: SKILL_META.CRYO.color,
      effectKey: 'CRYO_FREEZE',
    });
  }
  if (unlockedSkills.has('THERMO')) {
    pool.push(
      {
        id: 'THERMO_BLAST',
        kind: 'SKILL_UPGRADE',
        skillFamily: 'THERMO',
        title: '热能核爆',
        subtitle: '温压弹爆炸伤害 +55%，冲击波范围扩大',
        accentColor: SKILL_META.THERMO.color,
        effectKey: 'THERMO_BLAST',
      },
      {
        id: 'THERMO_DOUBLE',
        kind: 'SKILL_UPGRADE',
        skillFamily: 'THERMO',
        title: '温压双连发',
        subtitle: '额外释放 1 枚温压弹，连续轰炸尸群',
        accentColor: SKILL_META.THERMO.color,
        effectKey: 'THERMO_DOUBLE',
      }
    );
  }
  if (unlockedSkills.has('ELECTRO')) {
    pool.push(
      {
        id: 'ELECTRO_SPLIT',
        kind: 'SKILL_UPGRADE',
        skillFamily: 'ELECTRO',
        title: '电磁分流雷暴',
        subtitle: '电磁穿刺额外释放 1 道雷击并延长麻痹',
        accentColor: SKILL_META.ELECTRO.color,
        effectKey: 'ELECTRO_SPLIT',
      },
      {
        id: 'ELECTRO_DAMAGE',
        kind: 'SKILL_UPGRADE',
        skillFamily: 'ELECTRO',
        title: '高压电弧增幅',
        subtitle: '电磁穿刺伤害 +65%，破盾效率翻倍',
        accentColor: SKILL_META.ELECTRO.color,
        effectKey: 'ELECTRO_DAMAGE',
      }
    );
  }
  if (unlockedSkills.has('JEEP')) {
    if (!jeepHeavy) {
      pool.push({
        id: 'JEEP_HEAVY',
        kind: 'SKILL_UPGRADE',
        skillFamily: 'JEEP',
        title: '重装推土战车',
        subtitle: '进化为重型装甲车，车体更宽碾压伤害 +75%',
        tag: 'EVOLVE',
        accentColor: SKILL_META.JEEP.color,
        effectKey: 'JEEP_HEAVY',
      });
    }
    pool.push({
      id: 'JEEP_COOLDOWN',
      kind: 'SKILL_UPGRADE',
      skillFamily: 'JEEP',
      title: '涡轮急速冲锋',
      subtitle: '装甲战车冷却 -20%，冲锋频率提升',
      accentColor: SKILL_META.JEEP.color,
      effectKey: 'JEEP_COOLDOWN',
    });
  }
  if (unlockedSkills.has('LASER')) {
    pool.push({
      id: 'LASER_DAMAGE',
      kind: 'SKILL_UPGRADE',
      skillFamily: 'LASER',
      title: '过载离子聚焦',
      subtitle: '高能射线伤害 +65%，持续时间延长',
      accentColor: SKILL_META.LASER.color,
      effectKey: 'LASER_DAMAGE',
    });
  }

  const wallCardDefs: Array<{ mod: WallModuleId; key: DraftCard['effectKey'] }> = [
    { mod: 'SHOCK_FENCE', key: 'WALL_SHOCK' },
    { mod: 'SENTRY_TURRET', key: 'WALL_SENTRY' },
    { mod: 'WALL_FLAME', key: 'WALL_FLAME' },
    { mod: 'REPAIR_DRONE', key: 'WALL_REPAIR' },
  ];

  const wallCandidates: DraftCard[] = [];
  for (const w of wallCardDefs) {
    const curLvl = wallLevels[w.mod];
    if (curLvl < WALL_MODULES[w.mod].maxLevel) {
      const def = WALL_MODULES[w.mod];
      wallCandidates.push({
        id: `${w.key}_${curLvl + 1}`,
        kind: 'WALL_MODULE',
        wallModule: w.mod,
        title: curLvl === 0 ? `扩建 · ${def.shortName}` : `升级 · ${def.shortName} Lv.${curLvl + 1}`,
        subtitle: def.desc,
        tag: 'WALL',
        accentColor: def.color,
        effectKey: w.key,
      });
    }
  }

  const chosen: DraftCard[] = [];
  const shuffle = <T,>(arr: T[]) => [...arr].sort(() => Math.random() - 0.5);

  const synergyCards = shuffle(pool.filter((c) => c.tag === 'SYNERGY'));
  const unlockCards = shuffle(pool.filter((c) => c.kind === 'SKILL_UNLOCK' && c.tag !== 'SYNERGY'));
  const upgradeCards = shuffle(pool.filter((c) => c.kind === 'SKILL_UPGRADE'));
  const wallPool = shuffle(wallCandidates);

  if (synergyCards.length > 0) chosen.push(synergyCards.shift()!);
  else if (unlockCards.length > 0 && unlockedSkills.size < 4) chosen.push(unlockCards.shift()!);

  if (wallPool.length > 0 && (Object.values(wallLevels).every((v) => v === 0) || Math.random() < 0.5)) {
    chosen.push(wallPool.shift()!);
  }

  const remaining = shuffle([...synergyCards, ...unlockCards, ...upgradeCards, ...wallPool]);
  while (chosen.length < 3 && remaining.length > 0) {
    const next = remaining.shift()!;
    if (!chosen.some((c) => c.effectKey === next.effectKey)) chosen.push(next);
  }

  return chosen.slice(0, 3);
}
