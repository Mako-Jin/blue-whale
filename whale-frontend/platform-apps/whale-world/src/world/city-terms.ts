// 蓝鲸城本体文案词表：殿名坊名 + 界面固定词 + 参数化整句 + 引导词。
//
// 为什么与 screen-terms.ts 分开：
// 屏风页（screen-terms）是**业务数据**的词表——表头、状态、空态，随 156 个页配置增长；
// 这里是**城本身**的词表——殿名、时辰、天气、HUD、导览词，随城建规模增长。
// 两者生命周期不同（改一坊 vs 加一坊），混在一张表里会让门禁无法分别判"漏翻数据"与"漏翻城名"。
//
// 命名口径：
// 1. 殿名坊名以 city-layout.json 的 nodeKey 为键（数据改中文名不会漏翻英文）；
// 2. 同一座殿在屏风题头里的写法与布局名不同（布局写「工部」、题头写「工部坊」），
//    这些历史变体登记为 alias，不复制第二份英文名；
// 3. 固定词与整句沿用「中文原文即键」，与屏风页词表同一口径，作者加文案只写中文。
//
// 组合解析：`户部 · 采购台账` 这类题头不单独登记整句——按 ` · ` 切开逐段解析，
// 殿名段走本表、页名段走屏风页词表，新增一坊不必再补一条"坊名 · 页名"。

import { getUiLanguage } from './uiLang';
import { t as screenText } from './screen-terms';
import rawCityLayout from './city-layout.json';

/** 一座殿坊的英文名与副题（中文名由 city-layout.json 提供，不在这里抄第二份） */
export interface CityNodeLabel {
  /** 英文殿名 */
  name: string;
  /** 英文副题（`系统 · 说明` 的形式） */
  sub: string;
  /** 屏风题头里出现过的历史写法（布局名之外的变体） */
  alias?: readonly string[];
}

/** 全部节点（35 处：三圈城域 + 皇城十二殿阁 + 内城十二坊 + 外城九处） */
export const CITY_NODE_LABELS: Record<string, CityNodeLabel> = {
  'outer-city': { name: 'Outer City', sub: 'Outer ring · markets & scenery' },
  'inner-city': { name: 'Inner City', sub: 'Twelve bureaus · business' },
  'royal-city': { name: 'Royal City', sub: 'Central halls · core data' },

  'shushu-hall': { name: 'Hall of the Pivot', sub: 'Core data · Royal City' },
  'dianji-pavilion': { name: 'Archives Pavilion', sub: 'Records · west Royal City' },
  'yuheng-pavilion': { name: 'Jade Balance Pavilion', sub: 'Calendar · east Royal City' },

  'hubu-hall': { name: 'Ministry of Revenue', sub: 'ERP · Enterprise resources' },
  'gongbu-hall': { name: 'Ministry of Works', sub: 'MES · Smart manufacturing', alias: ['工部坊'] },
  'libu-hall': { name: 'Ministry of Personnel', sub: 'OA · Collaboration', alias: ['吏部坊'] },
  'libu-ritual-hall': { name: 'Ministry of Rites', sub: 'CRM · Customer relations', alias: ['礼部坊'] },
  'bingbu-hall': { name: 'Ministry of War', sub: 'IoT · Device sensing', alias: ['兵部坊'] },
  'hanlin-academy': { name: 'Hanlin Academy', sub: 'DOC · Documents & knowledge' },
  'xingtan-hall': { name: 'Apricot Altar', sub: 'LMS · Learning', alias: ['杏坛坊'] },
  'shibosi-hall': { name: 'Maritime Trade Office', sub: 'MALL · Commerce' },
  'jiangzuo-bureau': { name: 'Directorate of Works', sub: 'PDM · Product data', alias: ['将作坊'] },
  'yingzao-bureau': { name: 'Bureau of Construction', sub: 'PM · Projects', alias: ['营造坊'] },
  'mengfu-hall': { name: 'Covenant House', sub: 'CONTRACT · Contracts' },
  'xuanfu-court': { name: 'Pacification Court', sub: 'PARTY · Party affairs', alias: ['宣抚坊'] },

  'shumi-hall': { name: 'Privy Council Hall', sub: 'AUTH · Identity & access' },
  'duzhi-hall': { name: 'Treasury Hall', sub: 'PAY · Settlement' },
  'cangshu-hall': { name: 'Scriptorium Hall', sub: 'FILE · File storage' },
  'shichen-hall': { name: 'Hourglass Hall', sub: 'JOB · Scheduled jobs' },
  'zhengshi-hall': { name: 'State Affairs Hall', sub: 'WORKFLOW · Processes' },
  'kaogong-hall': { name: 'Merit Hall', sub: 'FORM · Form engine' },
  'tongzheng-hall': { name: 'Despatch Hall', sub: 'MESSAGE · Notifications' },
  'qiju-hall': { name: 'Chronicle Hall', sub: 'AUDIT · Audit trail' },

  'yuefang-stage': { name: 'Music Quarter', sub: 'MUSIC · Songs' },
  'yingxi-stage': { name: 'Shadow Theatre', sub: 'VIDEO · Content' },
  'qingyi-stage': { name: 'Debate Hall', sub: 'FORUM · Discussion' },
  'youyi-stage': { name: 'Post Station', sub: 'MAIL · Mail' },
  'chuanxin-stage': { name: 'Dispatch Office', sub: 'IM · Messaging' },
  'yutu-stage': { name: 'Cartography Office', sub: 'MAP · Maps & fences' },
  'guanxing-stage': { name: 'Observatory', sub: 'TWIN · Sky & twin' },
  'zhinang-stage': { name: 'Council of Advisors', sub: 'AGENT · Advisory' },
  'wenku-stage': { name: 'Archive Vault', sub: 'ARCHIVE · Archival' },
};

/** 布局里的中文名（nodeKey → 中文名），用于组合解析与兜底 */
const LAYOUT_NAMES: Record<string, string> = (() => {
  const map: Record<string, string> = {};
  const data = rawCityLayout as unknown as { buildings?: Array<{ nodeKey: string; name: string }> };
  for (const node of data.buildings ?? []) {
    map[node.nodeKey] = node.name;
  }
  return map;
})();

/**
 * 中文殿名 → 英文殿名索引。
 *
 * <p>屏风题头是 `殿名 · 页名` 的拼接串，解析时拿不到 nodeKey，只能按中文名反查；
 * 索引同时收录布局名与历史变体（工部 / 工部坊），所以两种写法都能解析到同一个英文名。</p>
 */
const NODE_NAME_INDEX: Record<string, string> = (() => {
  const index: Record<string, string> = {};
  for (const [nodeKey, label] of Object.entries(CITY_NODE_LABELS)) {
    const zh = LAYOUT_NAMES[nodeKey];
    if (zh) {
      index[zh] = label.name;
    }
    for (const alias of label.alias ?? []) {
      index[alias] = label.name;
    }
  }
  return index;
})();

/** 固定词表（中文原文即键）：时辰、季候、天象、城门、HUD 用词与短句 */
export const CITY_TERMS: Record<string, string> = {
  // ---- 十二时辰 ----
  子: 'Zi',
  丑: 'Chou',
  寅: 'Yin',
  卯: 'Mao',
  辰: 'Chen',
  巳: 'Si',
  午: 'Wu',
  未: 'Wei',
  申: 'Shen',
  酉: 'You',
  戌: 'Xu',
  亥: 'Hai',

  // ---- 四季与天象 ----
  春: 'Spring',
  夏: 'Summer',
  秋: 'Autumn',
  冬: 'Winter',
  晴: 'Clear',
  雨: 'Rain',
  雪: 'Snow',
  雾: 'Fog',
  北: 'N',

  // ---- 四座外城门楼（匾额是建筑题字，HUD 与提示里按名显示） ----
  南薰門: 'Nanxun Gate',
  望江門: 'Wangjiang Gate',
  朝陽門: 'Chaoyang Gate',
  鯨津門: 'Jingjin Gate',
  '通道，不是殿：全城的请求都从这道门入城——鉴权、限流、路由都在这儿。':
    'A passage, not a hall: every request enters the city here — auth, rate limiting and routing.',
  通道非殿: 'Gateway, not a hall',

  // ---- HUD 固定词 ----
  蓝鲸城: 'BlueWhale City',
  城图: 'City map',
  你: 'You',
  小鲸宝: 'Little Whale',
  传送门: 'Portals',
  '点卡片城内瞬移 · 点「进入」前往对应 2D 宫殿 · 也可按数字键 1–9':
    'Tap a card to move inside the city · tap Enter to open the 2D hall · or press 1–9',
  '录名入城 · C': 'Set name · C',
  '同城喊话 · Q': 'Shout · Q',
  '问小鲸宝 · T': 'Ask whale · T',
  '带路导览 · G': 'Guided tour · G',
  '城图显隐 · M': 'Map · M',
  '传送门 · E': 'Portals · E',
  '视角复位 · R': 'Reset view · R',

  // ---- 帮助条（键位说明，逐词换） ----
  行走: 'Walk',
  疾行: 'Sprint',
  右键: 'Right-click',
  点地自动寻路: 'the ground to auto-walk',
  停步: 'Stop',
  拖拽: 'Drag',
  转视角: 'to orbit',
  滚轮: 'Wheel',
  远近: 'to zoom',
  传送: 'Teleport',
  交谈: 'Talk',
  问小鲸宝: 'Ask the whale',
  导览: 'Tour',
  喊话: 'Shout',
  静音: 'Mute',
  形象: 'Look',
  复位: 'Reset',
  '声：开': 'Sound on',
  '声：静': 'Muted',
  '天象：晴': 'Sky: Clear',
  '时节：秋': 'Season: Autumn',
  '时辰：常速': 'Time: Normal',
  '时辰：疾行': 'Time: Fast',
  单机模拟: 'Solo',
  联机: 'Online',
  屏风: 'Screen',
  '进入 ›': 'Enter ›',
  总控: 'Command center',
  演示数据: 'Demo data',
  城民: 'Citizen',
  委托人: 'Client',
  数据厅: 'Data hall',

  城中已静音: 'City muted',
  城中已开声: 'City sound on',
  '按 N 或点「声」恢复': 'Press N or tap Sound to restore',
  '钟声 · 雨声 · 脚步声': 'Bells · rain · footsteps',
  '← → 切厅 · Esc 出厅 · 30s 自动刷新': '← → halls · Esc to exit · auto-refresh 30s',

  // ---- 城内短提示（toast 主/副标与提示条） ----
  '到了，主公': 'Here we are, my lord.',
  留步: 'Hold on',
  '八方宫署走完，往后主公自己认路': 'All eight bureaus visited — you can find your way now.',
  初次入城: 'First visit',
  '录个姓名与形貌 · 按 C 可随时重录': 'Set your name and look · press C to change anytime',
  入城须知: 'City notice',
  '城中殿坊皆可查看。走近立屏，<b>点击</b>或按 <b>E</b> 入内。':
    'Every hall can be viewed. Walk up to a screen and <b>click</b> it, or press <b>E</b>.',
  '皇城九殿司中枢，内城十二坊理业务，外城九处备游观。':
    'Nine royal halls run the core, twelve inner bureaus run the business, nine outer sites are for visiting.',
  喊话未发出: 'Shout not sent',
  '尚未连上同城频道，稍后再试': 'Not connected to the city channel yet — try later',
  形象已存档: 'Look saved',
  四下无人: 'No one around',
  '走近城民再按 F 交谈': 'Walk up to a citizen and press F',
  独立运行模式: 'Standalone mode',
  '2D 宫殿跳转需在平台基座内访问 /world': '2D hall navigation needs the platform shell at /world',
  就在脚下: 'Right underfoot',
  '点远一点的地方': 'Pick a spot further away',
  过不去: 'No way through',
  '那道墙后面得先走城门': 'That wall needs a gate — go through the city gate first',
  已改道: 'Route adjusted',
  自动寻路中: 'Auto-walking',
  已停止: 'Stopped',
  已抵达: 'Arrived',
  导览结束: 'Tour finished',
  已停止寻路: 'Auto-walk cancelled',
  '路上受阻，先停下': 'Blocked on the way — stopping',
  已切回手动: 'Back to manual control',
  接下此事: 'Accept',
  回禀: 'Report back',
  回去向委托人复命: 'Return to the client',

  // ---- 小鲸宝的闲聊（整句，不做拼装） ----
  '主公，皇城里的「数枢殿」今日灯火通明。': 'My lord, the Hall of the Pivot is brightly lit today.',
  '户部那边账目已平，要不要去看看？': 'The Revenue ledgers are balanced — shall we take a look?',
  '我闻到河风了……城北的水面在发光呢。': 'I smell the river wind… the water north of the city is glowing.',
  '这里的四季，是我游过最好的风景。': 'These four seasons are the finest scenery I have ever swum through.',
  '跨过传送门就能到别的宫殿，我帮你看着风向。':
    'Step through a portal to reach another hall — I will watch the wind for you.',
  '若是找不到路，跟着我背上的光就行。': 'If you lose the way, just follow the light on my back.',
  '城外的山，冬天会披上一层白。': 'In winter the mountains outside the city wear a coat of white.',
  '主公，走累了就在石阶上坐一会儿吧。': 'My lord, rest on the stone steps whenever you tire.',
  '主公，欢迎回城。我是小鲸宝，跟着我走。': 'Welcome back, my lord. I am Little Whale — follow me.',
  '那就先到这儿。主公想再走，按 G 唤我。': 'Let us stop here. Press G whenever you want to walk again.',
  '主公随我来。先绕八方宫署看一圈，最后进数枢殿看全城的账。':
    'Follow me, my lord. We will circle the eight bureaus first, then see the whole city ledger at the Hall of the Pivot.',

  // ---- 语言切换提示（按钮本身不变，提示语说明切到了哪种语言） ----
  '语言 · 中文': 'Language · Chinese',

  // ---- 屏风题头里的页名（屏风页词表未收录的才补在这里） ----
  采购台账: 'Purchase ledger',

  // ---- 屏风副题里夹着的中文（保留系统代号，只译中文段） ----
  'CONTRACT / 契约': 'CONTRACT / Contracts',
  'PARTY / 党务': 'PARTY / Party affairs',
  'DOC / 文档知识': 'DOC / Documents',
  'MALL / 商城交易': 'MALL / Commerce',
  'MUSIC / 曲库运营': 'MUSIC / Song library',
  'VIDEO / 内容运营': 'VIDEO / Content',
  'FORUM / 议事与秩序': 'FORUM / Debate',
  'MAIL / 驿站传书': 'MAIL / Mail',
  'IM / 即时传信': 'IM / Messaging',
  'MAP / 舆图与疆界': 'MAP / Maps & fences',
  'TWIN / 星象与孪生': 'TWIN / Sky & twin',
  'AGENT / 问策与谋士': 'AGENT / Advisory',
  'ARCHIVE / 归档与销毁': 'ARCHIVE / Archival',
  'HUB / OVERVIEW': 'HUB / OVERVIEW',
};

/** 参数化整句（中文模板即键，`{name}` 为占位符） */
export const CITY_TEMPLATES: Record<string, string> = {
  '{chen}时 · {time}': '{chen} hour · {time}',
  '同屏 {count} 人 · NPC {npc} · {net}': '{count} on screen · NPC {npc} · {net}',
  '天象：{weather}': 'Sky: {weather}',
  '时节：{season}': 'Season: {season}',
  '天象 · {weather}': 'Sky · {weather}',
  '时节 · {season}': 'Season · {season}',
  '时辰 · 常速': 'Time · Normal',
  '时辰 · 疾行': 'Time · Fast',
  '导览 {step}/{total}': 'Tour {step}/{total}',
  '下一站 · {name}': 'Next · {name}',
  '按 G 结束': 'G to exit',
  '按 <b>E</b> 或点击进入 · {title}': 'Press <b>E</b> or click to enter · {title}',
  '按 <b>E</b> 打开传送门 · {name}': 'Press <b>E</b> for portals · {name}',
  '按 <b>E</b> 过门': 'Press <b>E</b> to pass the gate',
  '按 <b>F</b> 与 {name} 交谈': 'Press <b>F</b> to talk to {name}',
  '{name} · 通道非殿': '{name} · Gateway, not a hall',
  '已传送至 · {name}': 'Teleported to · {name}',
  '城门楼 · {name}': 'Gate tower · {name}',
  '委托 · {title}': 'Quest · {title}',
  '{count} 处要走 · 右键点地即可前往': '{count} stops · right-click the ground to go',
  '委托已成 · {title}': 'Quest complete · {title}',
  '委托可回禀 · {title}': 'Quest ready · {title}',
  '回去找{name}复命': 'Report back to {name}',
  '还差 {dist} 米': '{dist} m to go',
  '委托人 {dist} 米外': 'Client {dist} m away',
  '还差：{label}': '{label} to go',
  '落点站不住，改到 {dist} 米外的空地': 'Spot blocked — moved to open ground {dist} m away',
  '{dist} 米 · 按方向键或 Esc 中断': '{dist} m · arrow keys or Esc to stop',
  '按下 E 与 {name} 交谈': 'Press E to talk to {name}',
  '屏风 · {title}': 'Screen · {title}',
};

/**
 * 逐段解析（`殿名 · 页名` 这类拼接串）。
 *
 * @param text 整串中文
 * @returns 各段译文用 ` · ` 重新拼接的结果
 */
function compose(text: string): string {
  const parts = text.split(' · ');
  if (parts.length < 2) {
    return resolve(text);
  }
  return parts
    .map((part) => resolve(part.trim()))
    .join(' · ');
}

/**
 * 解析单段词条：固定词 → 殿名索引 → 屏风页词表 → 原文。
 *
 * @param text 中文原文（单段，不含分隔符）
 * @returns 英文；未收录走屏风页词表，仍未收录返回原文
 */
function resolve(text: string): string {
  return CITY_TERMS[text] ?? NODE_NAME_INDEX[text] ?? screenText(text);
}

/**
 * 翻译一条城内文案（固定词或 `殿名 · 页名` 拼接串）。
 *
 * <p>中文界面原样返回，连查表都不做——中文路径必须与加 i18n 之前逐字一致。</p>
 *
 * @param text 中文原文
 * @returns 当前语言下的文案
 */
export function ct(text: string): string {
  if (!text || getUiLanguage() !== 'en-US') {
    return text;
  }
  const exact = CITY_TERMS[text] ?? CITY_TEMPLATES[text];
  if (exact) {
    return exact;
  }
  return compose(text);
}

/**
 * 翻译一条参数化文案并填充占位符。
 *
 * @param pattern 中文模板（同时是词条键）
 * @param vars 占位符取值
 * @returns 渲染后的文案
 */
export function ctf(pattern: string, vars: Record<string, string | number>): string {
  const template = getUiLanguage() === 'en-US' ? (CITY_TEMPLATES[pattern] ?? pattern) : pattern;
  return template.replace(/\{(\w+)\}/g, (_, key: string) => String(vars[key] ?? ''));
}

/**
 * 取一座殿坊的显示名。
 *
 * @param nodeKey 节点 key
 * @param fallback 英文缺失时的原文（通常是布局里的中文名）
 * @returns 当前语言下的殿名
 */
export function cityName(nodeKey: string, fallback: string): string {
  if (getUiLanguage() !== 'en-US') {
    return fallback;
  }
  // 缺 nodeKey（调试探针造的临时门户）时退回按中文名解析，不让空白 key 吃掉译文
  return (nodeKey ? CITY_NODE_LABELS[nodeKey]?.name : undefined) ?? ct(fallback);
}
/**
 * 取一座殿坊的显示副题。
 *
 * @param nodeKey 节点 key
 * @param fallback 英文缺失时的原文
 * @returns 当前语言下的副题
 */
export function citySub(nodeKey: string, fallback: string): string {
  if (getUiLanguage() !== 'en-US') {
    return fallback;
  }
  return (nodeKey ? CITY_NODE_LABELS[nodeKey]?.sub : undefined) ?? ct(fallback);
}

/** 八方宫署的英文讲解词（按 nodeKey 索引，与 guide.ts 的 GUIDE_LINES 一一对应） */
const GUIDE_LINES_EN: Record<string, string> = {
  'hubu-hall': 'This is the Ministry of Revenue — income, orders, stock and alerts all start here.',
  'gongbu-hall':
    'Works runs the workshops: line attainment, failed equipment and production exceptions.',
  'libu-hall': 'Personnel runs people and paperwork: tasks, notices and meetings all pass through.',
  'libu-ritual-hall': 'Rites handles guests: new customers, opportunities and target attainment.',
  'bingbu-hall': 'War keeps the watch: city-wide alerts and device heartbeats land here first.',
  'hanlin-academy': 'The Hanlin Academy is the archive: platform documents and knowledge live here.',
  'xingtan-hall': 'Apricot Altar teaches: learners, courses and completion rates at a glance.',
  'shibosi-hall': 'Maritime Trade handles commerce: orders, turnover and goods pass this gate.',
  'shushu-hall':
    'Here is the Hall of the Pivot. All bureau data converges here — this is where you watch the city.',
};

/**
 * 取一站的讲解词。
 *
 * @param nodeKey 站点节点 key
 * @param fallback 中文原文（未收录时按殿名现拼）
 * @param name 当前语言下的殿名（现拼兜底用）
 * @param sub 当前语言下的副题（现拼兜底用）
 * @returns 当前语言下的讲解词
 */
export function guideLine(nodeKey: string, fallback: string, name: string, sub: string): string {
  if (getUiLanguage() !== 'en-US') {
    return fallback;
  }
  const known = GUIDE_LINES_EN[nodeKey];
  if (known) {
    return known;
  }
  // 兜底：与 guide.ts 的 fallbackLine 同构，但用英文句式拼，不把中文塞进英文句子
  const brief = sub.split('·').pop()?.trim();
  return brief ? `This is the ${name}, in charge of ${brief}.` : `This is the ${name}.`;
}
