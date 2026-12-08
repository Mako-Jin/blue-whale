/**
 * 殿内主题表：一座殿进去以后「像不像它自己」。
 *
 * <p>改造前 30 余座殿共用一个 `InteriorSpec`（只有名字与主色），进户部与进观星台
 * 看到的是同一间厅——玩家第二次进殿就能识破。这里把「每殿三个记忆点」落成数据：
 * 分区（皇城 / 内城 / 外城）、主题陈设（2–3 件按殿定制的家具）、庭院背景、
 * 光色与地毯色。几何由 `interior-props.ts` 按这些 id 生成，`interior.ts` 只负责
 * 复用同一间厅壳与合批。</p>
 *
 * <p><b>为什么是数据而不是三十套几何：</b>按传统建模，30 座殿 × 内外景是数百
 * 人天，且会立刻把 `city.ts` 变成第二个巨文件。主题表让「加一座殿 = 加一条记录」，
 * 单测可钉住覆盖率（新增 nodeKey 漏登记会在 CI 失败）。</p>
 */

/** 室内分区：决定默认光色与庭院背景基调 */
export type InteriorZone = 'royal' | 'district' | 'outer';

/** 门外庭院背景（Canvas 直接画，不占 GLB 体积） */
export type InteriorBackdrop =
  | 'royal-court'
  /** S 级主殿：门外直接是皇城中轴（广场 + 御道 + 金水桥 + 太和门） */
  | 'royal-axis'
  | 'royal-garden'
  | 'district-yard'
  | 'district-lane'
  | 'outer-street'
  | 'outer-stage'
  | 'outer-observatory';

/** 支持的主题陈设 id（几何实现见 `interior-props.ts`） */
export const INTERIOR_PROP_KINDS = [
  'archiveScrolls',
  'seal',
  'coffer',
  'clepsydra',
  'documentRacks',
  'roster',
  'letterBoxes',
  'chronicle',
  'orrery',
  'granary',
  'toolRack',
  'weaponRack',
  'ritualVessels',
  'studyDesk',
  'academyDrum',
  'goodsShelf',
  'forge',
  'timber',
  'oathCauldron',
  'pacifyDesk',
  'stage',
  'screenBooth',
  'teaSeats',
  'mailBoxes',
  'armillary',
  'lectern',
  'bookStacks',
  'mapTable',
] as const;

export type InteriorPropKind = (typeof INTERIOR_PROP_KINDS)[number];

export interface InteriorTheme {
  /** 主题标识（等于 nodeKey；缺省兜底为 fallback） */
  key: string;
  zone: InteriorZone;
  /** 一句话记忆点（HUD 与调试用） */
  hint: string;
  /** 主题陈设：至少 1 件，建议 2–3 件 */
  props: InteriorPropKind[];
  backdrop: InteriorBackdrop;
  /** 地毯主色 */
  carpet: number;
  /** 灯罩 / 点光色 */
  lamp: number;
  /** 环境光色 */
  ambient: number;
  /**
   * 灯的亮度系数（缺省 1 = 与全城一致）。
   *
   * <p>留给"这殿该更暗一点"的殿（观星台、书库深处）：改一个数，不必动几何或加灯。
   * 只缩放拨亮那一档，拨暗仍是"暂时不要光"。合法区间 0.4–2，越界在校验里报。</p>
   */
  brightness?: number;
}

const ZONE_DEFAULTS: Record<InteriorZone, Pick<InteriorTheme, 'carpet' | 'lamp' | 'ambient'>> = {
  royal: { carpet: 0x7a2f28, lamp: 0xffc07a, ambient: 0xffe7c8 },
  district: { carpet: 0x6e2a24, lamp: 0xffd7a0, ambient: 0xe8f0e0 },
  outer: { carpet: 0x5a2a3a, lamp: 0xffc98a, ambient: 0xdce8ff },
};

function make(
  key: string,
  zone: InteriorZone,
  hint: string,
  props: InteriorPropKind[],
  backdrop: InteriorBackdrop,
  overrides: Partial<Pick<InteriorTheme, 'carpet' | 'lamp' | 'ambient' | 'brightness'>> = {},
): InteriorTheme {
  return { key, zone, hint, props, backdrop, ...ZONE_DEFAULTS[zone], ...overrides };
}

/**
 * 32 个可进入节点的主题。
 *
 * <p>与 `HALL_MODEL_FILES` 一一对应：皇城 11（数枢 + 8 中枢 + 2 阁）、内城 12 坊、
 * 外城 9 处。新增建筑必须同时登记模型与主题，`interior-themes.test.ts` 钉住这条。</p>
 */
export const INTERIOR_THEMES: Record<string, InteriorTheme> = {
  /* ---- 皇城：九中枢 + 两阁 ---- */
  'shushu-hall': make(
    'shushu-hall',
    'royal',
    '总控中枢 · 中轴御道',
    /* P1.7 3D 落位：九中枢殿各三件记忆陈设，签名两两不同 */
    ['orrery', 'documentRacks', 'chronicle'],
    'royal-axis',
  ),
  'shumi-hall': make(
    'shumi-hall',
    'royal',
    '印信重地 · 符印架',
    ['seal', 'roster', 'documentRacks'],
    'royal-court',
  ),
  'duzhi-hall': make(
    'duzhi-hall',
    'royal',
    '钱柜账房 · 算盘',
    ['coffer', 'documentRacks', 'seal'],
    'royal-court',
  ),
  'cangshu-hall': make(
    'cangshu-hall',
    'royal',
    '藏书万卷 · 书格',
    ['archiveScrolls', 'bookStacks', 'documentRacks'],
    'royal-court',
    /* 藏书阁避光：纸墨怕晒，进来该比别的殿暗一档，眼睛要"适应"一下才看得清书格 */
    { brightness: 0.8 },
  ),
  'shichen-hall': make(
    'shichen-hall',
    'royal',
    '漏刻报时 · 铜壶',
    ['clepsydra', 'roster', 'documentRacks'],
    'royal-court',
  ),
  'zhengshi-hall': make(
    'zhengshi-hall',
    'royal',
    '案牍流转 · 文牍架',
    ['documentRacks', 'seal', 'chronicle'],
    'royal-court',
  ),
  'kaogong-hall': make(
    'kaogong-hall',
    'royal',
    '名册考功 · 册柜',
    ['roster', 'documentRacks', 'archiveScrolls'],
    'royal-court',
  ),
  'tongzheng-hall': make(
    'tongzheng-hall',
    'royal',
    '通政信匣 · 驿匣',
    ['letterBoxes', 'documentRacks', 'roster'],
    'royal-court',
  ),
  'qiju-hall': make(
    'qiju-hall',
    'royal',
    '起居注 · 史册架',
    ['chronicle', 'archiveScrolls', 'documentRacks'],
    'royal-garden',
  ),
  'dianji-pavilion': make(
    'dianji-pavilion',
    'royal',
    '典籍存档 · 卷轴',
    ['archiveScrolls', 'bookStacks'],
    'royal-garden',
    /* 与藏书阁同口径：都是纸墨库房，暗一档 */
    { brightness: 0.8 },
  ),
  'yuheng-pavilion': make(
    'yuheng-pavilion',
    'royal',
    '历法玉衡 · 浑仪',
    ['armillary'],
    'royal-garden',
  ),

  /* ---- 内城十二坊 ---- */
  'hubu-hall': make(
    'hubu-hall',
    'district',
    '钱粮库 · 粮囤',
    ['granary', 'coffer'],
    'district-yard',
  ),
  'jiangzuo-bureau': make(
    'jiangzuo-bureau',
    'district',
    '匠作院 · 工具架',
    ['toolRack'],
    'district-yard',
  ),
  'yingzao-bureau': make(
    'yingzao-bureau',
    'district',
    '营造工地 · 木料',
    ['timber'],
    'district-lane',
  ),
  'mengfu-hall': make(
    'mengfu-hall',
    'district',
    '盟誓堂 · 铜鼎',
    ['oathCauldron'],
    'district-yard',
  ),
  'xuanfu-court': make(
    'xuanfu-court',
    'district',
    '宣抚衙署 · 舆案',
    ['pacifyDesk'],
    'district-yard',
  ),
  'gongbu-hall': make(
    'gongbu-hall',
    'district',
    '匠作院 · 炉火',
    ['toolRack', 'forge'],
    'district-yard',
  ),
  'libu-hall': make('libu-hall', 'district', '衙署 · 文牍', ['documentRacks'], 'district-yard'),
  'libu-ritual-hall': make(
    'libu-ritual-hall',
    'district',
    '仪典堂 · 礼器',
    ['ritualVessels'],
    'district-yard',
  ),
  'bingbu-hall': make(
    'bingbu-hall',
    'district',
    '武备库 · 兵器架',
    ['weaponRack'],
    'district-yard',
  ),
  'hanlin-academy': make(
    'hanlin-academy',
    'district',
    '书院 · 书案',
    ['studyDesk', 'bookStacks'],
    'district-yard',
  ),
  'xingtan-hall': make(
    'xingtan-hall',
    'district',
    '学宫 · 讲堂鼓',
    ['academyDrum', 'lectern'],
    'district-yard',
  ),
  'shibosi-hall': make('shibosi-hall', 'district', '商号 · 货架', ['goodsShelf'], 'district-lane'),

  /* ---- 外城九处 ---- */
  'yuefang-stage': make(
    'yuefang-stage',
    'outer',
    '乐坊戏台 · 听曲',
    ['stage', 'teaSeats'],
    'outer-stage',
    {
      lamp: 0xffb066,
    },
  ),
  'yingxi-stage': make(
    'yingxi-stage',
    'outer',
    '影戏院 · 幕布',
    ['screenBooth', 'teaSeats'],
    'outer-stage',
    {
      lamp: 0xffc07a,
    },
  ),
  'qingyi-stage': make(
    'qingyi-stage',
    'outer',
    '清议茶楼 · 茶席',
    ['teaSeats', 'lectern'],
    'outer-street',
  ),
  'youyi-stage': make('youyi-stage', 'outer', '邮驿 · 驿匣', ['mailBoxes'], 'outer-street'),
  'chuanxin-stage': make(
    'chuanxin-stage',
    'outer',
    '传信司 · 信格',
    ['mailBoxes', 'documentRacks'],
    'outer-street',
  ),
  'yutu-stage': make('yutu-stage', 'outer', '舆图司 · 舆案', ['mapTable'], 'outer-observatory'),
  'guanxing-stage': make(
    'guanxing-stage',
    'outer',
    '观星台 · 浑仪',
    ['armillary'],
    'outer-observatory',
    {
      ambient: 0xcfe0ff,
      lamp: 0xffd9a0,
      /* 观星要暗适应：灯全开就看不见星象盘了，比别的殿暗三成 */
      brightness: 0.7,
    },
  ),
  'zhinang-stage': make('zhinang-stage', 'outer', '智囊院 · 讲席', ['lectern'], 'outer-street'),
  'wenku-stage': make(
    'wenku-stage',
    'outer',
    '文库 · 书城',
    ['bookStacks', 'archiveScrolls'],
    'outer-street',
  ),
};

const FALLBACK: InteriorTheme = make(
  'fallback',
  'district',
  '庶务厅堂',
  ['documentRacks'],
  'district-yard',
);

/** 取一座殿的室内主题；未登记的 nodeKey 兜底为庶务厅，不影响进殿 */
export function interiorTheme(nodeKey: string): InteriorTheme {
  return INTERIOR_THEMES[nodeKey] ?? FALLBACK;
}

/** 是否登记过主题（单测与调试探针用） */
export function hasInteriorTheme(nodeKey: string): boolean {
  return nodeKey in INTERIOR_THEMES;
}
