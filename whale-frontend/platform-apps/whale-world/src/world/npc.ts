/* ==========================================================================
 * 城内 NPC —— 巡游 + 身份台词
 *
 * 现在是"人设驱动"的 NPC：按航点巡逻，靠近时说出身份台词；按 F 搭话则由
 * `brain.ts` 接 whale-agent 真答（问户部主事今天有多少异常工单，他会去查库）。
 * 台词（lines）不再只是装饰，同时充当 AI 未接入时的兜底。
 * ========================================================================== */

import * as THREE from 'three';
import { DEFAULT_AVATAR, createAvatar } from './avatar';
import type { AvatarHandle, AvatarParams } from './avatar';
import type { NpcChatPersona } from './npcchat';
import { DISTRICTS } from './layout';
import { teaHousePoint } from './tea-house';
import { FARM } from './farm-layout';

export interface NpcDef {
  id: string;
  name: string;
  role: string;
  /** 驻守/管辖的地点，写进人设（如「皇城·御道」） */
  place?: string;
  /** 职责范围：决定这名 NPC 被允许答什么（写进人设前缀，防止满城 NPC 都说一样的话） */
  brief: string;
  /** 巡逻航点（世界坐标 x,z），循环 */
  route: Array<[number, number]>;
  /** 作息：在 from..to（0–24 时）改走另一组航点；不填则昼夜同一条路线 */
  schedule?: {
    /** 起始小时（含） */
    from: number;
    /** 结束小时（不含），可小于 from 表示跨夜 */
    to: number;
    /** 该时段的航点：单点时原地当值 */
    route: Array<[number, number]>;
  };
  /** 初始朝向（弧度，绕 Y）；缺省 0（朝南），站位型 NPC 用得到 */
  yaw?: number;
  /** 离地高度：站在台基/看台这类抬高的面上时补上，缺省贴地 */
  yOffset?: number;
  /** 移动速度 m/s */
  speed: number;
  lines: string[];
  appearance: Partial<AvatarParams>;
}

export interface NpcRuntime {
  def: NpcDef;
  handle: AvatarHandle;
  pos: THREE.Vector3;
  yaw: number;
  speed: number;
  waypoint: number;
  wait: number;
  /** 当前生效的航点（作息换班时切到 schedule.route） */
  route: Array<[number, number]>;
  /** 当前是否处于 schedule 时段 */
  scheduleOn: boolean;
  /** 与玩家对话中：停步，不再推进航点（否则气泡跟着人跑） */
  hold: boolean;
}

export interface NpcSystem {
  group: THREE.Group;
  list: NpcRuntime[];
  /** 雨强 0..1：撑伞（伞面淡入）/ 收伞。0 时整把伞不参与绘制 */
  setWet: (amount: number) => void;
  /** 当前伞的透明度（0 = 收着）：给探针断言用，正常逻辑不该读它 */
  wetOpacity: () => number;
  /** 玩家位置：58 米外的 NPC 整组隐藏，避免 24 个 NPC 的 draw call 常驻 */
  setViewer: (x: number, z: number) => void;
  /** 昼夜作息：按一天中的 0..1 时刻切换值班航点（P4.5） */
  setTime: (time: number) => void;
  update: (dt: number, groundAt: (x: number, z: number) => number) => void;
  dispose: () => void;
}

/** 茶博士站位：柜台前、面向一层茶座（茶楼局部 (0, 1.6)） */
const TEA_KEEPER_SPOT = teaHousePoint(0, 1.6);

const BASE_NPCS: NpcDef[] = [
  {
    id: 'guard-wei',
    name: '卫临',
    role: '御前侍卫',
    place: '皇城·御道',
    brief:
      '掌城门钥与宵禁、巡防布岗、门禁与告警的规矩；能查告警、门禁相关的接口清单、配置与制度文档。',
    route: [
      [-3.2, 80],
      [-3.2, 34],
    ],
    speed: 2.2,
    lines: ['御道清静，主公慢行。', '夜里巡城，灯影最配这城墙。', '城门钥在我这儿，要出城说一声。'],
    appearance: {
      robe: '#3f5f78',
      hairStyle: 2,
      accessory: 2,
      beard: true,
      height: 1.06,
      build: 1.06,
    },
  },
  {
    id: 'clerk-shen',
    name: '沈文昭',
    role: '户部主事',
    place: '内城·户部',
    brief:
      '掌钱粮账目：订单、合同、应收应付、库存与工单的章程；能查 ERP/CRM 的接口、表结构与业务文档。',
    route: [
      [26, 78],
      [8, 78],
      [8, 66],
      [26, 66],
    ],
    speed: 1.7,
    lines: [
      '户部的账已平了三成，剩下的明日再核。',
      '仓里新到的粮，数目对得上。',
      '城里的买卖，如今都走市舶司的账。',
    ],
    appearance: {
      robe: '#7a5a2e',
      hairStyle: 0,
      accessory: 1,
      beard: true,
      height: 0.98,
      build: 0.98,
    },
  },
  {
    id: 'peddler-chen',
    name: '陈九',
    role: '货郎',
    place: '外城·市集',
    brief:
      '走南闯北的买卖人：商城的商品、价格、活动与履约流程；能查商城的接口、配置与上架规则文档。',
    route: [
      [2.8, -32],
      [2.8, -72],
    ],
    // 入夜收摊：戌时（19 时）后不再沿御道叫卖，回到南市口歇担
    schedule: { from: 19, to: 6, route: [[2.8, -32]] },
    speed: 1.9,
    lines: [
      '南城来的绢，摸一摸就知道好坏。',
      '主公要买什么？我这儿都是实在货。',
      '雪天路滑，担子可不好挑。',
    ],
    appearance: { robe: '#7d8590', hairStyle: 1, accessory: 0, height: 0.94, build: 0.96 },
  },
  {
    id: 'maid-su',
    name: '苏婉',
    role: '女官',
    place: '皇城·典籍阁',
    brief: '掌典籍与文书：制度文档、知识库、审批流与会议纪要；能查文档正文、流程定义与待办规则。',
    route: [
      [-12, 8],
      [12, 8],
      [12, 19],
      [-12, 19],
    ],
    speed: 1.5,
    lines: [
      '典籍阁的卷册，我已按序归好了。',
      '皇城里的灯，比别处暖一些。',
      '公主要在数枢殿议事么？我把灯挑亮。',
    ],
    appearance: {
      robe: '#a3435a',
      hairStyle: 1,
      accessory: 1,
      height: 0.95,
      build: 0.92,
      faceWidth: 0.96,
    },
  },
  {
    id: 'watcher-luan',
    name: '老栾',
    role: '更夫',
    place: '外城·更楼',
    brief: '掌时辰更鼓：定时任务、值班与系统运行；能查任务清单、调度配置与服务端口。',
    // 白天在更楼当值，入夜才提灯巡城
    route: [[0, 40]],
    schedule: {
      from: 18,
      to: 5,
      route: [
        [40, 0],
        [0, 40],
        [-40, 0],
        [0, -40],
      ],
    },
    speed: 1.3,
    lines: ['天干物燥，小心火烛。', '更鼓敲过三巡，主公早些歇息。', '冬夜风硬，城头的旗都冻住了。'],
    appearance: {
      robe: '#5a4a7a',
      hairStyle: 0,
      accessory: 0,
      beard: true,
      height: 0.93,
      build: 1.12,
    },
  },
  {
    id: 'guard-han',
    name: '韩五',
    role: '门吏',
    place: '外城·正门',
    brief: '掌城门与驿道：八方宫署各管什么、传送门通向哪个 2D 系统、路线怎么走；是城里的活地图。',
    route: [
      [2.6, 88],
      [2.6, 68],
    ],
    speed: 1.6,
    lines: [
      '外城门申时落锁，主公留意时辰。',
      '传送到八方宫署，比走快得多。',
      '这条御道，直通数枢殿。',
    ],
    appearance: { robe: '#2f5f78', hairStyle: 0, accessory: 2, height: 1.02, build: 1.04 },
  },
  {
    id: 'musician-yue',
    name: '阿箬',
    role: '乐坊琴师',
    place: '外城·乐坊戏台',
    brief:
      '乐坊戏台的琴师：说曲目、说台前台后的规矩，也能指路去乐坊与影戏院；对城里的灯与更鼓有几分耳力。',
    // 单点航点 + 初始朝向看台外：站在台口不移动
    route: [[23.45, 87.51]],
    yaw: -2.88,
    // 戏台台板顶面 1.12 米：不补高度会陷进台基里
    yOffset: 1.12,
    speed: 1.0,
    lines: [
      '主公坐近些，这一段是《平沙》。',
      '台口的灯亮了，就该起弦了。',
      '琴听三遍，城里的路就不急了。',
    ],
    appearance: {
      robe: '#3f6b5f',
      hairStyle: 1,
      accessory: 1,
      height: 0.96,
      build: 0.94,
    },
  },
  /* ---- 皇城仪仗与侍卫（P1.9）：御道两侧值守，面朝南来的玩家 ---- */
  {
    id: 'guard-lu',
    name: '陆青',
    role: '御前侍卫',
    place: '皇城·御道',
    brief:
      '数枢殿门前当值：宫门开闭、御道巡防与告警处置都归他管；能查门禁、告警相关接口与值班制度。',
    route: [[-4.3, 26.5]],
    yaw: 0,
    speed: 0,
    lines: ['御道禁驰，主公请缓行。', '华表以北便是数枢殿。', '今夜是我当值，有事唤一声。'],
    appearance: {
      robe: '#3f5f78',
      hairStyle: 2,
      accessory: 2,
      beard: true,
      height: 1.05,
      build: 1.04,
    },
  },
  {
    id: 'guard-bai',
    name: '白砚',
    role: '御前侍卫',
    place: '皇城·御道',
    brief: '与陆青轮值御道东侧：掌仪门与值宿，熟记皇城各门的开闭时辰与巡逻路线；能查门禁与排班。',
    route: [[4.3, 26.5]],
    yaw: 0,
    speed: 0,
    lines: ['东侧御道已清。', '主公若要入殿，我先去通传。', '鼓声一响，宫门就该落了。'],
    appearance: {
      robe: '#35526b',
      hairStyle: 2,
      accessory: 2,
      beard: false,
      height: 1.02,
      build: 1.02,
    },
  },
  {
    id: 'banner-zhou',
    name: '周戈',
    role: '仪仗校尉',
    place: '皇城·殿前',
    brief:
      '掌殿前仪仗与大朝排班：礼制、会议与日程的规矩都在他这本册子上；能查会议、日程与礼制文档。',
    route: [[-8.5, 5.2]],
    // 入夜撤仪仗，转守皇城门
    schedule: { from: 18, to: 6, route: [[-4.2, 22]] },
    yaw: Math.PI,
    speed: 0,
    lines: [
      '仪仗已列，主公可从中间过。',
      '殿前不得喧哗，脚步也轻些。',
      '大朝排在辰时，主公莫误了。',
    ],
    appearance: {
      robe: '#7a2f3a',
      hairStyle: 0,
      accessory: 1,
      beard: true,
      height: 1.03,
      build: 1.03,
    },
  },
  {
    id: 'banner-zheng',
    name: '郑戟',
    role: '仪仗校尉',
    place: '皇城·殿前',
    brief: '掌卤簿与旗帜：组织、角色与权限的展示次序由他排定；能查组织架构、角色与权限相关文档。',
    route: [[8.5, 5.2]],
    // 入夜撤仪仗，转守皇城门
    schedule: { from: 18, to: 6, route: [[4.2, 22]] },
    yaw: Math.PI,
    speed: 0,
    lines: ['旗号按品级排，错不得。', '主公今日要见哪一殿的主事？', '殿前的位次，我替主公记着。'],
    appearance: {
      robe: '#6b2a33',
      hairStyle: 0,
      accessory: 1,
      beard: false,
      height: 1.0,
      build: 1.0,
    },
  },
  {
    id: 'keeper-tea',
    name: '陆茶',
    role: '茶博士',
    place: '外城·茶楼',
    brief:
      '守外城茶楼的炉火与茶点：茶谱、待客规矩与楼里旧事都清楚；能查商城、订单与门店服务相关文档。',
    route: [[TEA_KEEPER_SPOT.x, TEA_KEEPER_SPOT.z]],
    yaw: 0,
    speed: 0,
    lines: [
      '客官楼上请，临窗那桌看得最远。',
      '一盏新茶，配两块桂花糕正好。',
      '这楼添了露台以后，城里人都爱来坐。',
    ],
    appearance: {
      robe: '#5b6b4a',
      hairStyle: 1,
      accessory: 1,
      beard: true,
      height: 1.0,
      build: 0.98,
    },
  },
  /* ---- 城外农庄（第一个游戏类）：老农站在门廊前，面向菜畦 ---- */
  {
    id: 'farmer-tian',
    name: '田伯',
    role: '老农',
    place: '外城·南郊农庄',
    brief:
      '南郊农庄的老农：四季种什么、菜畦怎么浇、收成送到哪儿，他都门儿清；能指路去农庄与茶楼，也能说说城外的年景。',
    route: [[FARM.house.x, FARM.house.z - FARM.house.d / 2 - 1.4]],
    yaw: 0,
    speed: 0,
    lines: [
      '地里的菜，一茬接一茬，急不得。',
      '主公若得闲，替我看看那几畦。',
      '菜要趁鲜送，茶楼那边还等着呢。',
    ],
    appearance: {
      robe: '#6b5a3a',
      hairStyle: 0,
      accessory: 0,
      beard: true,
      height: 0.94,
      build: 1.0,
    },
  },
];

/** 十二坊掌柜/书吏：一坊一人，站在坊门内前庭，负责把本坊业务说清楚 */
const STEWARDS: Record<
  string,
  { name: string; role: string; brief: string; lines: string[]; robe: string }
> = {
  'hubu-hall': {
    name: '钱衡',
    role: '户部主事',
    brief: '掌钱粮出入与经营总账：成本、库存、利润口径都归他；能查 ERP 经营看板、单据与库存。',
    lines: [
      '粮仓今日刚盘过，主公要看哪一本账？',
      '钱粮的事，差一升一合都得记。',
      '仓廪实，心里才不慌。',
    ],
    robe: '#7a5a2f',
  },
  'jiangzuo-bureau': {
    name: '鲁墨',
    role: '匠作主事',
    brief: '掌物料、BOM 与图纸版本：城里的匠作都按他的图下料；能查 PDM 物料、BOM 与图纸。',
    lines: ['这张图是第三版，主公别看旧的那张。', '墨斗一弹，线就直了。', '料没到齐，工就开不了。'],
    robe: '#4f5f6b',
  },
  'yingzao-bureau': {
    name: '墨规',
    role: '营造主事',
    brief: '掌在建项目与工期：哪处脚手架该拆、哪段逾期，都记在他的册上；能查 PM 项目与迭代。',
    lines: [
      '东边那段工期紧，主公得空去看看。',
      '脚手架搭起来容易，拆下来要稳。',
      '逾期一日，账上就多一笔。',
    ],
    robe: '#5b4a38',
  },
  'mengfu-hall': {
    name: '唐固',
    role: '盟府主事',
    brief: '掌契约与盟誓：条款、履约与到期日由他核对；能查合同台账、履约与到期提醒。',
    lines: ['盟书在此，主公要核哪一条？', '白纸黑字，落印才算数。', '快到期的约，我都提前记着。'],
    robe: '#6b3a3a',
  },
  'xuanfu-court': {
    name: '周宁',
    role: '宣抚主事',
    brief: '掌宣抚与党建指标：各坊的宣讲、民情与指标都汇到他这里；能查党建指标与宣抚记录。',
    lines: [
      '各坊的民情，今日刚汇总。',
      '宣抚不是传话，是把事办成。',
      '指标好看不好看，都要如实报。',
    ],
    robe: '#3f5a4a',
  },
  'gongbu-hall': {
    name: '铁山',
    role: '工部主事',
    brief: '掌生产、质量与设备：今日哪条线在跑、哪台设备停了，他最先知道；能查 MES 看板。',
    lines: [
      '炉火正旺，主公来得巧。',
      '设备停一盏灯，我这儿就少一炉。',
      '质量的事，不能等明天再说。',
    ],
    robe: '#6b4a2f',
  },
  'libu-hall': {
    name: '陆简',
    role: '吏部主事',
    brief: '掌在册、考勤与调动：谁没来、谁该升，都从他这本册子过；能查 OA 考勤与人事档案。',
    lines: [
      '今日缺卡的名单，我还没合上。',
      '考勤是小事，人心是大事。',
      '调动一纸文书，得走完才算。',
    ],
    robe: '#3f5570',
  },
  'libu-ritual-hall': {
    name: '季常',
    role: '礼部主事',
    brief: '掌仪典、商机与客户：大朝排班与本月赢单都在他手里；能查 CRM 销售看板与商机。',
    lines: ['大朝的位次已排好。', '礼数到了，生意才好谈。', '本月赢单，还差最后两笔。'],
    robe: '#7a3a48',
  },
  'bingbu-hall': {
    name: '韩锋',
    role: '兵部主事',
    brief: '掌设备与哨探：在线率、遥测断流与待回指令都报到他这里；能查 IoT 设备与告警。',
    lines: ['北面两台哨探昨夜断过一回。', '设备在线，心里才踏实。', '待回的指令，我压着没敢忘。'],
    robe: '#4a4f5a',
  },
  'hanlin-academy': {
    name: '苏墨',
    role: '翰林学士',
    brief: '掌文书、空间与审批：城里写出来的每一页都从他案头过；能查文档空间、审批与回收站。',
    lines: ['这一稿还在等批。', '好文章是改出来的，不是急出来的。', '回收站里的东西，也要有人管。'],
    robe: '#5a4a6b',
  },
  'xingtan-hall': {
    name: '颜开',
    role: '杏坛祭酒',
    brief: '掌学宫与课业：在册学员、课程覆盖与考试通过率都由他统计；能查 LMS 学习看板。',
    lines: ['讲堂鼓一响，学生就该到了。', '课开了，还得有人真学。', '考试不是目的，学会才是。'],
    robe: '#3f5f5a',
  },
  'shibosi-hall': {
    name: '海生',
    role: '市舶主事',
    brief: '掌订单、商品与商城运营：哪条船来货、哪笔订单未发，他都清楚；能查商城订单与商品。',
    lines: ['南边的船今日靠岸。', '货好，客自然回头。', '订单未发，我比客人还急。'],
    robe: '#3a5a6b',
  },
};

/**
 * 十二坊掌柜/书吏的世界站位：坊门内前庭左侧，面朝坊门。
 *
 * <p>坊的局部坐标 +z 朝城心（坊门方向），x 为切向；站位取 (-3.0, 9.8)，
 * 避开右侧 +2.04 米的业务屏风与 ±5.6 米的石槽小树。世界坐标按坊的
 * `rotation.y` 旋转，与 `city.ts` 的坊组变换同口径。</p>
 */
const DISTRICT_NPCS: NpcDef[] = DISTRICTS.flatMap((d) => {
  const steward = STEWARDS[d.nodeKey];
  if (!steward) return [];
  const lx = -3.0;
  const lz = 9.8;
  const cos = Math.cos(d.yaw);
  const sin = Math.sin(d.yaw);
  const x = d.x + lx * cos + lz * sin;
  const z = d.z - lx * sin + lz * cos;
  return [
    {
      id: `steward-${d.nodeKey}`,
      name: steward.name,
      role: steward.role,
      place: `${d.name}·前庭`,
      brief: steward.brief,
      route: [[x, z]] as Array<[number, number]>,
      yaw: d.yaw,
      speed: 0,
      lines: steward.lines,
      appearance: {
        robe: steward.robe,
        hairStyle: 1,
        accessory: 1,
        beard: true,
        height: 1.0,
        build: 1.0,
      },
    },
  ];
});

export const NPCS: NpcDef[] = [...BASE_NPCS, ...DISTRICT_NPCS];

/**
 * 造一把伞。
 *
 * <p>不建骨骼、不做收放动画：伞面直接淡入淡出，走起来跟着人平移就够——
 * 这个距离下没人会盯伞骨。真正要避免的是"雨天城里七个人全在淋雨"。</p>
 *
 * <p>高度按 avatar 的头部位置定（头顶约 2.9m，伞面中心 2.62m 正好罩住肩以上）。</p>
 *
 * @param geos 伞面与伞杆的几何。全城 25 把伞同形，由 {@link createNpcs} 建一次
 *   传进来共用——每把伞各建一份的话就是 50 份同样形状（P5.3 第十一片收的）
 */
function makeUmbrella(geos: { canopy: THREE.BufferGeometry; shaft: THREE.BufferGeometry }): {
  group: THREE.Group;
  mats: THREE.MeshStandardMaterial[];
} {
  const group = new THREE.Group();
  const canopyMat = new THREE.MeshStandardMaterial({
    color: 0x24313d,
    roughness: 0.68,
    metalness: 0.08,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const shaftMat = new THREE.MeshStandardMaterial({
    color: 0x6b4e2e,
    roughness: 0.85,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const canopy = new THREE.Mesh(geos.canopy, canopyMat);
  canopy.position.y = 2.62;
  const shaft = new THREE.Mesh(geos.shaft, shaftMat);
  shaft.position.y = 1.92;
  group.add(canopy, shaft);
  group.visible = false;
  return { group, mats: [canopyMat, shaftMat] };
}

/** hour（0–24）是否落在 [from,to)；from > to 表示跨夜，from === to 视为全天。 */
export function withinHours(hour: number, from: number, to: number): boolean {
  if (from === to) return true;
  if (from < to) return hour >= from && hour < to;
  return hour >= from || hour < to;
}

export function createNpcs(list: NpcDef[] = NPCS): NpcSystem {
  const group = new THREE.Group();
  const runtimes: NpcRuntime[] = [];
  const umbrellas: Array<{ group: THREE.Group; mats: THREE.MeshStandardMaterial[] }> = [];
  /** 最近一次 setWet 的值；探针读它，避免去翻场景图判断"伞有没有撑开" */
  let wetAmount = 0;
  /** 玩家位置：58 米外的 NPC 不绘制也不推进，和名牌淡出口径一致 */
  let viewerX = 0;
  let viewerZ = 0;
  let viewerSet = false;
  const CULL_SQ = 58 * 58;

  /* 伞面/伞杆全城同形：建两份给 25 把伞共用，随本系统一起销毁。
     不放到模块顶层——那会跨 qiankun 卸载泄漏（模块不重载，几何却已被 sweep 释放）。 */
  const umbrellaGeos = {
    canopy: new THREE.ConeGeometry(1.04, 0.46, 14, 1, true),
    shaft: new THREE.CylinderGeometry(0.028, 0.028, 1.5, 6),
  };

  for (const def of list) {
    const params: AvatarParams = { ...DEFAULT_AVATAR, name: def.name, ...def.appearance };
    const handle = createAvatar(params);
    const start = def.route[0];
    const pos = new THREE.Vector3(start[0], 0, start[1]);
    handle.group.position.copy(pos);
    handle.group.rotation.y = def.yaw ?? 0;
    // 伞挂在人物 group 上：人物转身、走路，伞跟着，不必单独维护朝向
    const umbrella = makeUmbrella(umbrellaGeos);
    handle.group.add(umbrella.group);
    umbrellas.push(umbrella);
    group.add(handle.group);
    runtimes.push({
      def,
      handle,
      pos,
      yaw: def.yaw ?? 0,
      speed: 0,
      waypoint: 1 % def.route.length,
      wait: Math.random() * 1.5,
      route: def.route,
      scheduleOn: false,
      hold: false,
    });
  }

  return {
    group,
    list: runtimes,
    setWet(amount) {
      const a = Math.max(0, Math.min(1, amount));
      wetAmount = a;
      // 透明度为 0 的物体仍会走一遍绘制调用，低于阈值直接整把藏起来
      const visible = a > 0.02;
      for (const umbrella of umbrellas) {
        umbrella.group.visible = visible;
        for (const mat of umbrella.mats) {
          mat.opacity = a;
        }
      }
    },
    wetOpacity: () => wetAmount,
    setViewer(x, z) {
      viewerX = x;
      viewerZ = z;
      viewerSet = true;
    },
    setTime(time) {
      const hour = ((((time % 1) + 1) % 1) * 24) % 24;
      for (const npc of runtimes) {
        const schedule = npc.def.schedule;
        // 对话中先不换班：等这段问话结束，下一帧再按当前时辰落位
        if (!schedule || npc.hold) continue;
        const on = withinHours(hour, schedule.from, schedule.to);
        if (on === npc.scheduleOn) continue;
        npc.scheduleOn = on;
        npc.route = on ? schedule.route : npc.def.route;
        npc.waypoint = 0;
        npc.wait = 0;
        npc.speed = 0;
        // 站桩型（speed 0）换班直接落位；巡游型从当前点走向新航点
        if (npc.def.speed === 0) {
          const [x, z] = npc.route[0];
          npc.pos.x = x;
          npc.pos.z = z;
          npc.yaw = npc.def.yaw ?? npc.yaw;
          npc.handle.group.position.copy(npc.pos);
          npc.handle.group.rotation.y = npc.yaw;
        }
      }
    },
    update(dt, groundAt) {
      for (const npc of runtimes) {
        if (viewerSet) {
          const dx = npc.pos.x - viewerX;
          const dz = npc.pos.z - viewerZ;
          const visible = dx * dx + dz * dz <= CULL_SQ;
          npc.handle.group.visible = visible;
          if (!visible) continue;
        }
        // 对话中：原地停步（仍要贴地），否则玩家一路追着气泡跑
        if (npc.hold) {
          npc.speed = Math.max(0, npc.speed - dt * 8);
          npc.pos.y = groundAt(npc.pos.x, npc.pos.z) + (npc.def.yOffset ?? 0);
          npc.handle.group.position.copy(npc.pos);
          npc.handle.update(dt, npc.speed);
          continue;
        }
        const target = npc.route[npc.waypoint];

        if (npc.wait > 0) {
          npc.wait -= dt;
          npc.speed = Math.max(0, npc.speed - dt * 6);
        } else {
          const dx = target[0] - npc.pos.x;
          const dz = target[1] - npc.pos.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 0.7) {
            npc.waypoint = (npc.waypoint + 1) % npc.route.length;
            npc.wait = 0.8 + Math.random() * 2.4;
            npc.speed = 0;
          } else {
            const desiredYaw = Math.atan2(dx, dz);
            let diff = desiredYaw - npc.yaw;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            npc.yaw += diff * Math.min(1, dt * 4);
            npc.speed = Math.min(npc.def.speed, npc.speed + dt * 4);
            npc.pos.x += Math.sin(npc.yaw) * npc.speed * dt;
            npc.pos.z += Math.cos(npc.yaw) * npc.speed * dt;
          }
        }

        npc.pos.y = groundAt(npc.pos.x, npc.pos.z) + (npc.def.yOffset ?? 0);
        npc.handle.group.position.copy(npc.pos);
        npc.handle.group.rotation.y = npc.yaw;
        npc.handle.update(dt, npc.speed);
      }
    },
    dispose() {
      for (const npc of runtimes) {
        npc.handle.dispose();
        group.remove(npc.handle.group);
      }
      for (const umbrella of umbrellas) {
        umbrella.group.removeFromParent();
        for (const mat of umbrella.mats) {
          mat.dispose();
        }
      }
      /* 伞面/伞杆是 25 把伞共用的那两份（`umbrellaGeos`），整系统销毁时才收 */
      umbrellaGeos.canopy.dispose();
      umbrellaGeos.shaft.dispose();
      umbrellas.length = 0;
      runtimes.length = 0;
    },
  };
}

/** NPC 人设（送进问话面板与 AI 首轮前缀）：台词第一位当开场白，其余留作离线兜底 */
export function npcPersona(def: NpcDef): NpcChatPersona {
  return {
    id: def.id,
    name: def.name,
    role: def.role,
    place: def.place,
    brief: def.brief,
    greeting: def.lines[0],
    lines: def.lines,
  };
}

/** 小鲸宝：不打烊的引路灵兽，全城通识 + 能替主公查各系统的数 */
export const PET_PERSONA: NpcChatPersona = {
  id: 'pet-whale',
  name: '小鲸宝',
  role: '引路灵兽',
  place: '全城',
  brief:
    '主公的随身灵兽：认得全城每一条路与每一座宫署，也知道平台各系统管什么；' +
    '能替主公翻文档、查接口与配置，说不清的会直说「这个我查不到」。',
  greeting: '主公想问什么？城里的账、路上的人、殿里的文书，我都能去看一眼。',
  lines: [
    '我游得快，主公稍等，我去各殿打听一圈。',
    '这条路我熟——御道直走，尽头就是数枢殿。',
    '眼下连不上中枢，我先陪主公走一走。',
  ],
};
