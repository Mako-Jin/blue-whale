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
import { SCREEN_TERMS, t as screenText } from './screen-terms';
import { QUEST_TERMS, QUEST_TEMPLATES } from './quest-terms';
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
  'rear-hall': { name: 'Rear Palace', sub: 'Imperial residence · Royal City' },
  'dianji-pavilion': { name: 'Archives Pavilion', sub: 'Records · west Royal City' },
  'yuheng-pavilion': { name: 'Jade Balance Pavilion', sub: 'Calendar · east Royal City' },

  'hubu-hall': { name: 'Ministry of Revenue', sub: 'ERP · Enterprise resources' },
  'gongbu-hall': { name: 'Ministry of Works', sub: 'MES · Smart manufacturing', alias: ['工部坊'] },
  'libu-hall': { name: 'Ministry of Personnel', sub: 'OA · Collaboration', alias: ['吏部坊'] },
  'libu-ritual-hall': {
    name: 'Ministry of Rites',
    sub: 'CRM · Customer relations',
    alias: ['礼部坊'],
  },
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
  'nanjiao-farm': { name: 'Southern Farm', sub: 'FARM · Outside the south gate' },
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
  // 门楼的方位副题与内城门名：目前只在城图/地标表里留着（尚未画到屏上），
  // 但词条先补齐——将来城图上标门名时不会突然冒出一行中文
  '正南 · 御道入口': 'Due south · Imperial Way entrance',
  '正北 · 临江': 'Due north · Riverside',
  '正东 · 日出': 'Due east · Sunrise',
  '正西 · 津渡': 'Due west · Ferry crossing',
  '内城 · 南': 'Inner city · South',
  '内城 · 北': 'Inner city · North',
  内城南门: 'Inner South Gate',
  内城北门: 'Inner North Gate',

  // ---- HUD 固定词 ----
  蓝鲸城: 'BlueWhale City',
  城图: 'City map',
  你: 'You',
  小鲸宝: 'Little Whale',
  传送门: 'Portals',
  '视角：第一人称 · X': 'View: First person · X',
  '视角：第三人称 · X': 'View: Third person · X',
  第一人称: 'First person',
  第三人称: 'Third person',
  切视角: 'toggle view',
  '纪年：古韵 · Y': 'Era: Classic · Y',
  '纪年：霓虹 · Y': 'Era: Neon · Y',
  换纪年: 'switch era',
  '城池纪年 · 霓虹': 'City era · Neon',
  '城池纪年 · 古韵': 'City era · Classic',
  '古建轮廓已换霓虹光语言 · 按 Y 返回': 'Ancient silhouettes lit in neon · press Y to return',
  '砖瓦木石已复原 · 按 Y 入霓虹纪': 'Brick, timber and stone restored · press Y for the Neon era',
  '拖拽转头 · 滚轮后退回第三人称': 'Drag to look · scroll out to return to third person',
  '拖拽环视 360° · 滚轮远近 · X 切第一人称':
    'Drag to orbit 360° · wheel to zoom · X for first person',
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
  '时辰：实时': 'Time: Real',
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
  点远一点的地方: 'Pick a spot further away',
  过不去: 'No way through',
  那道墙后面得先走城门: 'That wall needs a gate — go through the city gate first',
  已改道: 'Route adjusted',
  自动寻路中: 'Auto-walking',
  已停止: 'Stopped',
  已抵达: 'Arrived',
  导览结束: 'Tour finished',
  已停止寻路: 'Auto-walk cancelled',
  '路上受阻，先停下': 'Blocked on the way — stopping',
  已切回手动: 'Back to manual control',

  // ---- 城民（姓名 / 身份 / 驻守地）----
  // 姓名按音译，身份与地名按意译：英文界面里「Han Wu · Gatekeeper」比原文可读。
  // 驻守地写作「城域·地点」且用无空格的分隔点，整串登记——按 ` · ` 切会剩下半句。
  卫临: 'Wei Lin',
  沈文昭: 'Shen Wenzhao',
  陈九: 'Chen Jiu',
  苏婉: 'Su Wan',
  老栾: 'Lao Luan',
  韩五: 'Han Wu',
  田伯: 'Tian Bo',
  御前侍卫: 'Imperial Guard',
  户部主事: 'Revenue Clerk',
  货郎: 'Peddler',
  女官: 'Palace Official',
  更夫: 'Night Watchman',
  门吏: 'Gatekeeper',
  乐坊琴师: 'Music House Luthier',
  老农: 'Old Farmer',
  引路灵兽: 'Guide Spirit',
  '皇城·御道': 'Royal City · Imperial Way',
  '内城·户部': 'Inner City · Revenue',
  '外城·市集': 'Outer City · Market',
  '皇城·典籍阁': 'Royal City · Archives Pavilion',
  '外城·更楼': 'Outer City · Drum Tower',
  '外城·正门': 'Outer City · Main Gate',
  '外城·乐坊戏台': 'Outer City · Music House Stage',
  '外城·南郊农庄': 'Outer City · Southern Farm',
  全城: 'City-wide',
  周宁: 'Zhou Ning',
  周戈: 'Zhou Ge',
  唐固: 'Tang Gu',
  墨规: 'Mo Gui',
  季常: 'Ji Chang',
  海生: 'Hai Sheng',
  白砚: 'Bai Yan',
  苏墨: 'Su Mo',
  郑戟: 'Zheng Ji',
  铁山: 'Tie Shan',
  陆简: 'Lu Jian',
  陆茶: 'Lu Cha',
  韩锋: 'Han Feng',
  颜开: 'Yan Kai',
  鲁墨: 'Lu Mo',
  宣抚主事: 'Outreach Clerk',
  仪仗校尉: 'Honor Guard Captain',
  盟府主事: 'Covenant Clerk',
  营造主事: 'Construction Clerk',
  礼部主事: 'Rites Ministry Clerk',
  市舶主事: 'Maritime Trade Clerk',
  翰林学士: 'Hanlin Academician',
  工部主事: 'Works Ministry Clerk',
  吏部主事: 'Personnel Ministry Clerk',
  茶博士: 'Tea Master',
  兵部主事: 'War Ministry Clerk',
  杏坛祭酒: 'Academy Chancellor',
  匠作主事: 'Crafts Bureau Clerk',
  '外城·茶楼': 'Outer City · Tea House',
  '皇城·殿前': 'Royal City · Before the Hall',

  // ---- 城民台词（走近时说的话，也是 AI 未接入时的兜底池）----
  '御道清静，主公慢行。': 'The Imperial Way is quiet — walk slowly, my lord.',
  '夜里巡城，灯影最配这城墙。': 'Patrolling at night, lamplight suits these walls best.',
  '城门钥在我这儿，要出城说一声。': 'The gate key is with me — say the word if you need to leave.',
  '户部的账已平了三成，剩下的明日再核。':
    'Three tenths of the Revenue ledgers are balanced; the rest tomorrow.',
  '仓里新到的粮，数目对得上。': 'The new grain in the storehouse — the numbers add up.',
  '城里的买卖，如今都走市舶司的账。': 'All city trade now runs through the Maritime Trade ledger.',
  '南城来的绢，摸一摸就知道好坏。': 'Silk from the south side — one touch tells good from poor.',
  '主公要买什么？我这儿都是实在货。':
    'What will you buy, my lord? Everything here is honest goods.',
  '雪天路滑，担子可不好挑。': 'Snow makes the road slippery — a heavy pole is hard work.',
  '典籍阁的卷册，我已按序归好了。': 'The volumes in the Archives Pavilion are filed in order.',
  '皇城里的灯，比别处暖一些。': 'The lamps in the Royal City are warmer than elsewhere.',
  '公主要在数枢殿议事么？我把灯挑亮。':
    'Will you hold council at the Hall of the Pivot, my lord? I will trim the lamps bright.',
  '天干物燥，小心火烛。': 'Dry weather — mind the candles.',
  '更鼓敲过三巡，主公早些歇息。': 'The drum has sounded three times — rest early, my lord.',
  '冬夜风硬，城头的旗都冻住了。': 'Winter wind is hard; the flags on the wall are frozen stiff.',
  '外城门申时落锁，主公留意时辰。':
    'The Outer City gate locks at the Shen hour — watch the time, my lord.',
  '传送到八方宫署，比走快得多。': 'Teleporting to the eight bureaus is far quicker than walking.',
  '这条御道，直通数枢殿。': 'This Imperial Way runs straight to the Hall of the Pivot.',
  '主公想问什么？城里的账、路上的人、殿里的文书，我都能去看一眼。':
    'What would you like to know, my lord? City ledgers, people on the road, papers in the halls — I can look into any of them.',
  '我游得快，主公稍等，我去各殿打听一圈。':
    'I swim fast — wait a moment, my lord, I will ask around the halls.',
  '这条路我熟——御道直走，尽头就是数枢殿。':
    'I know this way — straight down the Imperial Way, the far end is the Hall of the Pivot.',
  '眼下连不上中枢，我先陪主公走一走。':
    'The hub is out of reach just now; let me walk with you a while, my lord.',

  '一盏新茶，配两块桂花糕正好。': 'A fresh cup of tea, with two osmanthus cakes, is just right.',
  '东侧御道已清。': 'The east Imperial Way is clear.',
  '东边那段工期紧，主公得空去看看。':
    'The east section is behind schedule — take a look when you can, my lord.',
  '主公今日要见哪一殿的主事？': "Which hall's clerk will you see today, my lord?",
  '主公坐近些，这一段是《平沙》。': 'Sit closer, my lord — this passage is "Level Sand".',
  '主公若得闲，替我看看那几畦。': 'If you have a moment, my lord, look at those plots for me.',
  '主公若要入殿，我先去通传。':
    'If you wish to enter the hall, my lord, let me announce you first.',
  '今夜是我当值，有事唤一声。': 'I am on duty tonight — call if anything comes up.',
  '今日缺卡的名单，我还没合上。': "I have not yet closed today's list of missed punches.",
  '仓廪实，心里才不慌。': 'With the granary full, the heart is at ease.',
  '仪仗已列，主公可从中间过。': 'The honor guard is formed — walk through the middle, my lord.',
  '北面两台哨探昨夜断过一回。': 'Two scouts on the north side dropped out once last night.',
  '华表以北便是数枢殿。': 'North of the columns lies the Hall of the Pivot.',
  '南边的船今日靠岸。': 'The southern ship docks today.',
  '台口的灯亮了，就该起弦了。': 'When the stage lamps are lit, the strings begin.',
  '各坊的民情，今日刚汇总。': 'The ward reports were just compiled today.',
  '回收站里的东西，也要有人管。': 'Someone has to mind what sits in the recycle bin too.',
  '地里的菜，一茬接一茬，急不得。': 'The greens come one crop after another — no need to rush.',
  '墨斗一弹，线就直了。': 'One snap of the ink line and the cut runs true.',
  '大朝排在辰时，主公莫误了。': 'The grand audience is at the Chen hour — do not be late, my lord.',
  '大朝的位次已排好。': 'The seating for the grand audience is arranged.',
  '好文章是改出来的，不是急出来的。': 'Good writing comes from revision, not haste.',
  '客官楼上请，临窗那桌看得最远。': 'Upstairs, please — the window table has the longest view.',
  '宣抚不是传话，是把事办成。': 'Outreach is not carrying messages; it is getting things done.',
  '待回的指令，我压着没敢忘。': 'The pending commands are held here; I have not forgotten them.',
  '御道禁驰，主公请缓行。': 'No galloping on the Imperial Way — ride slowly, my lord.',
  '快到期的约，我都提前记着。': 'The contracts nearing expiry are all noted in advance.',
  '指标好看不好看，都要如实报。': 'Fair or not, the metrics are reported as they are.',
  '料没到齐，工就开不了。': 'Work cannot start until the materials are all in.',
  '旗号按品级排，错不得。': 'The banners are ranked by grade — they must not be mixed up.',
  '本月赢单，还差最后两笔。': "Two more deals to close before this month's wins are in.",
  '殿前不得喧哗，脚步也轻些。': 'No clamor before the hall — keep your steps light.',
  '殿前的位次，我替主公记着。': 'I keep your place before the hall, my lord.',
  '炉火正旺，主公来得巧。': 'The furnace is roaring — you came at the right moment, my lord.',
  '琴听三遍，城里的路就不急了。':
    "Hear the lute three times and the city's roads no longer feel rushed.",
  '白纸黑字，落印才算数。': 'Black on white — only the seal makes it binding.',
  '盟书在此，主公要核哪一条？': 'The covenant is here, my lord — which clause will you check?',
  '礼数到了，生意才好谈。': 'Proper courtesy first, then business talks well.',
  '粮仓今日刚盘过，主公要看哪一本账？':
    'The granary was just counted today — which ledger would you see, my lord?',
  '考勤是小事，人心是大事。': 'Attendance is a small thing; morale is the great one.',
  '考试不是目的，学会才是。': 'Exams are not the goal; learning is.',
  '脚手架搭起来容易，拆下来要稳。': 'Scaffolding goes up easily; taking it down must be steady.',
  '菜要趁鲜送，茶楼那边还等着呢。': 'The greens must go while fresh — the tea house is waiting.',
  '订单未发，我比客人还急。': 'Unshipped orders make me more anxious than the customer.',
  '讲堂鼓一响，学生就该到了。': 'When the lecture drum sounds, students should be there.',
  '设备停一盏灯，我这儿就少一炉。': 'One lamp out on a machine means one less furnace here.',
  '设备在线，心里才踏实。': 'With devices online, I can rest easy.',
  '课开了，还得有人真学。': 'Courses are open — now someone must actually learn.',
  '调动一纸文书，得走完才算。': 'A transfer counts only when the paperwork is fully processed.',
  '货好，客自然回头。': 'Good goods bring customers back.',
  '质量的事，不能等明天再说。': 'Quality cannot wait until tomorrow.',
  '这一稿还在等批。': 'This draft is still awaiting approval.',
  '这张图是第三版，主公别看旧的那张。':
    'This drawing is the third revision — do not use the old one, my lord.',
  '这楼添了露台以后，城里人都爱来坐。': 'Since the terrace was added, townsfolk love to sit here.',
  '逾期一日，账上就多一笔。': 'Every day overdue adds another entry to the ledger.',
  '钱粮的事，差一升一合都得记。': 'In money and grain, even a pint or a cup must be recorded.',
  '鼓声一响，宫门就该落了。': 'When the drum sounds, the palace gates come down.',

  // ---- 城民台词里的 AI 动作（工具编码 → 动作，面板显示「正在…」）----
  检索知识库: 'Searching the knowledge base',
  查业务数据: 'Querying business data',
  查指标: 'Checking metrics',
  翻文档: 'Reading documents',
  查平台状态: 'Checking platform status',
  查设备: 'Checking devices',
  查设备历史: 'Checking device history',
  看孪生场景: 'Viewing the twin scene',
  查库: 'Querying the database',
  查配置: 'Checking config',
  查代码: 'Searching the code',
  查运行时: 'Checking runtime',
  翻文件: 'Browsing files',
  翻档案: 'Reading archives',

  // ---- 问话面板外壳（静态文案 + 三种状态说明）----
  离开: 'Leave',
  问: 'Ask',
  '问一句…': 'Ask something…',
  'Enter 发问 · Esc 离开 · 他会去库里查，不是随口答':
    'Enter to ask · Esc to leave · he checks the records rather than improvising',
  已接入知识中枢: 'Knowledge hub connected',
  'whale-agent · 可查业务数据': 'whale-agent · can query business data',
  'AI 未接入': 'AI offline',
  未接入: 'Offline',
  未登录: 'Not signed in',
  '本地台词 · 未接中枢': 'Local lines · hub offline',
  '正在回话…': 'Replying…',
  '正在思忖…': 'Thinking…',
  展开全文: 'Show all',
  收起: 'Collapse',
  模型不可用: 'Model unavailable',
  '模型暂时不可用，以上为知识中枢检索到的资料摘要。':
    'The model is unavailable; the above is a summary retrieved from the knowledge hub.',
  '（……他想了想，没说什么。）': '(…he thinks for a moment and says nothing.)',
  '（主公，账房的门我没钥匙——当前账号没有问数的权限。）':
    '(My lord, I have no key to the counting house — this account lacks permission to query data.)',
  '（这一趟跑得太久了，怕是路上出了岔子，主公稍后再问？）':
    '(This trip has taken too long — something may have gone wrong on the way. Ask again later, my lord?)',
  '（眼下还连不上中枢，我先按老规矩回话。）':
    '(The hub is unreachable for now — I will answer the old way.)',
  // 这两个是 brain 判 offline 时写进 reason 的原因串，会原样出现在徽标与说明里
  '未登录（无访问令牌）': 'Not signed in (no access token)',
  '登录已失效（401）': 'Session expired (401)',

  // ---- 小鲸宝的闲聊（整句，不做拼装） ----
  '主公，皇城里的「数枢殿」今日灯火通明。': 'My lord, the Hall of the Pivot is brightly lit today.',
  '户部那边账目已平，要不要去看看？': 'The Revenue ledgers are balanced — shall we take a look?',
  '我闻到河风了……城北的水面在发光呢。':
    'I smell the river wind… the water north of the city is glowing.',
  '这里的四季，是我游过最好的风景。':
    'These four seasons are the finest scenery I have ever swum through.',
  '跨过传送门就能到别的宫殿，我帮你看着风向。':
    'Step through a portal to reach another hall — I will watch the wind for you.',
  '若是找不到路，跟着我背上的光就行。': 'If you lose the way, just follow the light on my back.',
  '城外的山，冬天会披上一层白。': 'In winter the mountains outside the city wear a coat of white.',
  '主公，走累了就在石阶上坐一会儿吧。': 'My lord, rest on the stone steps whenever you tire.',
  '主公，欢迎回城。我是小鲸宝，跟着我走。': 'Welcome back, my lord. I am Little Whale — follow me.',
  '那就先到这儿。主公想再走，按 G 唤我。':
    'Let us stop here. Press G whenever you want to walk again.',
  '主公随我来。先绕八方宫署看一圈，最后进数枢殿看全城的账。':
    'Follow me, my lord. We will circle the eight bureaus first, then see the whole city ledger at the Hall of the Pivot.',

  // ---- 语言切换提示（按钮本身不变，提示语说明切到了哪种语言） ----
  '语言 · 中文': 'Language · Chinese',

  // ---- 屏风题头里的页名（屏风页词表未收录的才补在这里） ----
  采购台账: 'Purchase ledger',
  /* 户部从"一页台账"变成"单据 + 批次"两页后，题头不再叫采购台账：
     题头得概括这一屏能办的整件事，不然第二页看着像走错了殿。 */
  采购与库存: 'Purchasing & stock',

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

  // ---- 录名入城面板（形象编辑）----
  '录 名 入 城': 'ENTRY RECORD',
  关闭: 'Close',
  '调形貌即改城中形象；也可传一张照片自动取色。形象只存本机，不入业务库。':
    'Changes apply to your figure in the city right away. You can also pick colors from a photo. The look is stored on this device only — never in the business database.',
  身形: 'Figure',
  身高: 'Height',
  体宽: 'Build',
  脸宽: 'Face',
  发式: 'Hair',
  束发: 'Topknot',
  披发: 'Loose',
  冠冕: 'Crowned',
  蓄须: 'Beard',
  肤色: 'Skin',
  衣色: 'Robe',
  发色: 'Hair color',
  配饰: 'Accessory',
  无: 'None',
  佩玉: 'Jade',
  背剑: 'Sword',
  照片取色: 'Colors from photo',
  '保存 · 入城': 'Save · Enter',
  重置: 'Reset',
  '取色中…': 'Reading colors…',
  '这张读不出来，换一张试试': 'This image cannot be read — try another',

  // ---- 同城喊话面板 ----
  同城喊话: 'City call',
  '收起（Esc）': 'Hide (Esc)',
  '说一句（回车发出）': 'Say something (Enter to send)',
  说出: 'Say',
  '附近的人能看到 · 1.5 秒内只说一句': 'Nearby players can see it · one line every 1.5 s',
  '见过主公。': 'Greetings, my lord.',
  '借问一声，数枢殿怎么走？': 'Pardon me — how do I reach the Hall of the Pivot?',
  '今日城中可有什么新鲜事？': 'Any news in the city today?',
  '哪位在户部当值？': 'Who is on duty at the Revenue Ministry?',
  '失陪了。': 'If you will excuse me.',
  '就此别过。': 'Farewell for now.',

  // ---- 数据厅与殿前牌坊的状态词（两处共用一套，避免同一个状态两种说法）----
  待问: 'Unasked',
  问询中: 'Querying',
  在案: 'On record',
  陈旧: 'Stale',
  无凭据: 'No credentials',
  未接通: 'Unreachable',
  等待问询: 'Awaiting query',
  等待采样: 'Awaiting samples',
  '趋 势': 'TREND',
  '对 比': 'COMPARE',
  '构 成': 'COMPOSITION',
  报警: 'ALERTS',
  '报 警': 'ALERTS',
  无可比数据: 'No comparable data',
  无可占比数据: 'No share data',
  项: 'items',
  上一厅: '‹ Prev',
  下一厅: 'Next ›',
  '数 枢 殿': 'HALL OF THE PIVOT',
  主指标: 'Primary metric',

  // ---- 指标名（metrics 的 KPI 标签；屏风页词表没收录的才补在这里）----
  今日会议: 'Meetings today',
  今日新客: 'New leads today',
  告警: 'Alerts',
  图籍: 'Archives',
  在册学员: 'Enrolled learners',
  在册邮箱: 'Mailboxes',
  在售商品: 'Products on sale',
  在线率: 'Online rate',
  学习覆盖: 'Learning coverage',
  待回指令: 'Pending commands',
  待审批: 'Pending approvals',
  待我审批: 'Awaiting my approval',
  故障设备: 'Faulty devices',
  文档空间: 'Doc spaces',
  未读通告: 'Unread notices',
  生产例外: 'Production exceptions',
  目标达成: 'Target achieved',
  调用: 'Calls',
  达成率: 'Achievement rate',
  风险商机: 'At-risk deals',
  达成: 'Achieved',

  // ---- 影戏院水牌（画进幕布的片名）----
  '《鲸背上的城》': 'The City on the Whale’s Back',
  '《夜市灯影》': 'Lanterns of the Night Market',
  '《海上来客》': 'A Guest from the Sea',
  '《归潮》': 'Returning Tide',
  // ---- 屏风脚注（贴脸 / 未贴脸 / 未接入三种态）----
  或点击进入: 'or click to enter',
  '退出屏风 · 内容可滚动': 'Leave the screen · content scrolls',
  尚未接入: 'Not connected yet',
  尚未收录: 'Not in the collection yet',

  // ---- 城头印面（品牌纹章上的字）----
  鲸: 'Whale',

  // ---- 同城喊话 ----
  我: 'Me',
  // 本地模拟的假路人：名字是系统起的，随语言换；真人昵称查不到词条就原样保留
  云中客: 'Cloudfarer',
  阿箬: 'Aruo',
  钱衡: 'Qian Heng',
  陆青: 'Lu Qing',
  南风: 'Southwind',
  长乐: 'Changle',
  行者: 'Wanderer',
  过客: 'Wayfarer',
  '主公万安。': 'Peace be with you, my lord.',
  '今日城里热闹得很。': 'The city is busy today.',
  '听说户部在盘账，走一趟看看？':
    'Word is the Revenue Ministry is balancing the books — shall we look?',
  '数枢殿的灯还亮着呢。': 'The lights are still on at the Data Hall.',
  '这雨要下到几时…': 'How long will this rain last…',
  '刚从市舶司回来，货都出清了。': 'Just back from the Shipping Office — all goods cleared.',
  '兵部那边好像响了号子。': 'Sounded like a horn from the War Ministry.',
  '御道上风大，主公慢行。': 'Windy on the Imperial Way, my lord — walk steady.',

  // ---- 语言切换按钮的提示语（按钮面只写当前语言）----
  切换到英文: 'Switch to English',
  切换到中文: 'Switch to Chinese',

  // ---- 默认名（未录名时的占位，玩家自己起的名字不走词表）----
  无名氏: 'Nameless',

  // ---- 殿坊副题片段（布局数据里 `业务缩写 · 中文说明` 的后半段）----
  // 数据厅匾额与 KPI 角标用 hall.sub 原文，按 ` · ` 切段后逐段解析；
  // 漏一段就是英文界面的匾额下面挂着「企业资源」。
  核心数据: 'Core data',
  皇城: 'Royal City',
  皇城西: 'west Royal City',
  皇城东: 'east Royal City',
  档案: 'Records',
  历法: 'Calendar',
  企业资源: 'Enterprise resources',
  智能制造: 'Smart manufacturing',
  协同办公: 'Collaboration',
  客户经营: 'Customer relations',
  物联感知: 'Device sensing',
  文档知识: 'Documents & knowledge',
  学习培训: 'Learning & training',
  商城交易: 'Marketplace',
  产品数据: 'Product data',
  工程项目: 'Projects',
  合同印章: 'Contracts & seals',
  党务党建: 'Party affairs',
  权限认证: 'Authentication',
  支付结算: 'Payments',
  文件存储: 'File storage',
  定时任务: 'Scheduled jobs',
  工作流: 'Workflow',
  表单引擎: 'Form engine',
  消息通知: 'Notifications',
  审计留痕: 'Audit trail',
  音乐工坊: 'Music studio',
  影像放映: 'Screenings',
  议事公论: 'Council & debate',
  驿站传书: 'Courier mail',
  即时传信: 'Instant messaging',
  舆图与疆界: 'Maps & territory',
  星象与孪生: 'Astronomy & twins',
  问策与谋士: 'Counsel & advisors',
  归档与销毁: 'Archive & disposal',

  // ---- 舆图司地面舆图（画布烤字，切语言整张重画）----
  舆图未收: 'Map not received',
  舆图未接通: 'Map service unreachable',
  未名围栏: 'Unnamed fence',
  '舆图司 · 疆界图': 'Yutu Office · Territory map',
  '尚无围栏 · 空图': 'No fences yet · empty map',
  围栏台账里还没有可画的一笔: 'Nothing to draw in the fence ledger yet',

  // ---- 显卡上下文丢失兜底（T8.8）----
  画面已暂停: 'Rendering paused',
  画面已恢复: 'Rendering resumed',
  '显卡上下文丢失，正在自动恢复…': 'Graphics context lost, recovering automatically…',
  '若仍异常，刷新页面即可': 'Refresh the page if it stays broken',

  // ---- 学园典籍面板（P3.7）----
  蓝鲸城志: 'Annals of the Blue Whale City',
  上一页: 'Previous',
  下一页: 'Next',
  合上: 'Close',
  已阅: 'Read',
  阅毕典籍: 'Classic finished',
  '《蓝鲸城志》已收入案头': '“Annals of the Blue Whale City” added to your desk',

  // ---- 驿馆信匣（P3.5）----
  驿馆信匣: 'Post Station Mailbox',
  草稿: 'Draft',
  信已寄出: 'Letter sent',
  驿信已回: 'Reply arrived',

  // ---- 城印图鉴（P4.4）----
  城印: 'City Seals',
  得印: 'Seal obtained',
  城印集齐: 'All city seals collected',

  // ---- 城池纪年（3D N3）----
  霓虹纪未启: 'Neon era locked',
  霓虹纪已启: 'Neon era unlocked',
  '按 Y 入霓虹纪 · 城池换一种光语言': 'Press Y for the Neon era · the city takes on a new light',

  // ---- 殿内灯架（P4.6）----
  灯架: 'Lamp Stand',
  灯已拨亮: 'Lamp lit',
  灯已拨暗: 'Lamp dimmed',
  '按 E 再拨一次': 'Press E to switch again',

  // ---- 殿内香炉（P4.6）----
  香炉: 'Incense Burner',
  香已添上: 'Incense lit',
  香已熄灭: 'Incense out',
  '按 E 再点一次': 'Press E to light again',

  // ---- 殿内小地图（P4.2）----
  殿内: 'Hall',
  公案: 'Desk',
  门: 'Door',
  耳房: 'Side Room',
  耳房旧档: 'Old Records',
  茶: 'Tea',
  '案上摊着一册未归档的旧抄，翻两页又合上。':
    'An unfiled old copy lies open; you leaf through two pages and close it.',

  // ---- 外城茶楼（P3.4）----
  茶楼: 'Tea House',
  茶桌: 'Tea Table',
  一盏新茶: 'A Fresh Cup',
  '临风坐下，看半城檐角': 'Sit a while and watch the rooftops.',

  // ---- 南御道灯会（P4.5）----
  灯会起灯: 'Lantern Fair Begins',
  南御道: 'South Imperial Way',
  灯笼次第亮起: 'Lanterns Light Up',

  // ---- 南郊农庄（城外首个游戏类）----
  南郊农庄: 'Southern Farm',
  农: 'Farm',
  播种: 'Plant',
  浇水: 'Water',
  收获: 'Harvest',
  等它长: 'Let it grow',
  菜畦: 'Plot',
  青菜: 'Greens',
  西瓜: 'Watermelon',
  稻谷: 'Rice',
  萝卜: 'Radish',
  '按 E 浇水，会早一点熟': 'Press E to water — it ripens sooner.',
  浇过水了: 'Watered',
  这一畦会早一点熟: 'This plot will ripen sooner.',
  新作物已记入农事册: 'New crop added to your farm journal.',
  已收入农庄粮仓: 'Stored in the farm granary.',
  农事册: 'Farm Journal',
  粮仓: 'Granary',
  '农事册还空着，收一茬就记一笔。':
    'The farm journal is empty. Harvest a plot to make the first entry.',
  '这一季不长，等换季吧': 'It will not grow this season. Wait for the next one.',
  '还在长，等它熟': 'Still growing. Let it ripen.',
};

/** 参数化整句（中文模板即键，`{name}` 为占位符） */
export const CITY_TEMPLATES: Record<string, string> = {
  '{chen}时 · {time}': '{chen} hour · {time}',
  '同屏 {count} 人 · NPC {npc} · {net}': '{count} on screen · NPC {npc} · {net}',
  '天象：{weather}': 'Sky: {weather}',
  /* 自动 / 实时档的牌子：牌子上的值来自现实，必须标出来是哪一档
     （自动 = 季节模型，实时 = 联网真实天气） */
  '天象：{weather}（自动）': 'Sky: {weather} (auto)',
  '天象：{weather}（实时）': 'Sky: {weather} (live)',
  '时节：{season}': 'Season: {season}',
  '时节：{season}（自动）': 'Season: {season} (auto)',
  '天象 · {weather}': 'Sky · {weather}',
  // ---- 南郊农庄 ----
  '播下{crop}': 'Planted {crop}',
  '收获{crop} ×{n}': 'Harvested {crop} ×{n}',
  '粮仓：{list} · 农事册 {n}/{total}': 'Granary: {list} · Journal {n}/{total}',
  '按 <b>E</b> 查看 · {title}': 'Press <b>E</b> to inspect · {title}',
  '时节 · {season}': 'Season · {season}',
  '天象 · 自动': 'Sky · Auto',
  '时节 · 自动': 'Season · Auto',
  '时辰 · 实时': 'Time · Real',
  '时辰 · 疾行': 'Time · Fast',
  '导览 {step}/{total}': 'Tour {step}/{total}',
  '下一站 · {name}': 'Next · {name}',
  '按 G 结束': 'G to exit',
  '按 <b>E</b> 或点击进入 · {title}': 'Press <b>E</b> or click to enter · {title}',
  '按 <b>E</b> 打开传送门 · {name}': 'Press <b>E</b> for portals · {name}',
  // ---- 入殿（S9）----
  入殿: 'Enter hall',
  '按 <b>Enter</b> 入殿': 'Press <b>Enter</b> to enter',
  '按 <b>Enter</b> 入殿 · {name}': 'Press <b>Enter</b> to enter · {name}',
  /* 殿门槛与传送门重叠时（户部两者只差 2.5 米）合并成一条：
     只报"入殿"会让站在传送门上的玩家以为这里不能开传送门。 */
  '按 <b>Enter</b> 入殿 · 按 <b>E</b> 打开传送门 · {name}':
    'Press <b>Enter</b> to enter · <b>E</b> for portals · {name}',
  '已入殿 · {name}': 'Entered · {name}',
  '走近公案按 E 阅卷 · Esc 出殿': 'Approach the desk, press E to read · Esc to leave',
  '本殿暂无内页 · 四处看看 · Esc 出殿': 'No ledger wired yet · look around · Esc to leave',
  '按 <b>E</b> 阅卷 · {title}': 'Press <b>E</b> to read · {title}',
  'WASD 游览 · 走近公案按 <b>E</b> 阅卷 · <b>Esc</b> 出殿':
    'WASD to look around · E at the desk to read · <b>Esc</b> to leave',
  '按 <b>E</b> 过门': 'Press <b>E</b> to pass the gate',
  '按 <b>F</b> 与 {name} 交谈': 'Press <b>F</b> to talk to {name}',
  '{name} · 通道非殿': '{name} · Gateway, not a hall',
  '已传送至 · {name}': 'Teleported to · {name}',
  '城门楼 · {name}': 'Gate tower · {name}',
  '落点站不住，改到 {dist} 米外的空地': 'Spot blocked — moved to open ground {dist} m away',
  '{dist} 米 · 按方向键或 Esc 中断': '{dist} m · arrow keys or Esc to stop',
  // ---- 问话面板 ----
  '问{name}一句…': 'Ask {name} something…',
  '正在{label}…': '{label}…',
  '接入问数需要登录且具备 ask 权限（{reason}）。':
    'Querying needs sign-in and the ask permission ({reason}).',
  'AI 未接入（{reason}）：先按本地台词应答。':
    'AI offline ({reason}) — answering with local lines.',
  '中枢连接已降级（{reason}），此后面板走本地台词。':
    'Hub connection degraded ({reason}); this panel now uses local lines.',
  '（中枢那头出了岔子：{message}）': '(Something went wrong at the hub: {message})',
  '缺少权限 {perm}': 'Missing permission {perm}',
  '离开（Esc）': 'Leave (Esc)',
  '问答服务异常 HTTP {status}': 'Chat service error HTTP {status}',
  模型未按要求作答: 'The model did not reply as required',
  '共 {count} 围 · 按真实经纬度缩绘': '{count} fences · drawn to true lat/long',
  // ---- 面板与数据厅 ----
  '{count} 次采样': '{count} samples',
  '峰值 {max}': 'Peak {max}',
  '已取色：肤 {skin} · 衣 {robe}': 'Colors picked — skin {skin} · robe {robe}',
  问答中断: 'Chat interrupted',
  // ---- 学园典籍面板（P3.7）----
  '按 <b>E</b> 翻阅 · {title}': 'Press <b>E</b> to read · {title}',
  '按 <b>E</b> 收起 · {title}': 'Press <b>E</b> to close · {title}',
  '第 {page} / {total} 页': 'Page {page} / {total}',
  // ---- 驿馆信匣（P3.5）----
  '按 <b>E</b> 寄信 · {title}': 'Press <b>E</b> to send · {title}',
  '寄给 {name}': 'Send to {name}',
  '已寄 {count} 封': '{count} sent',
  '{name} 的回信会随驿马送到': 'A reply from {name} will arrive by post horse',
  '{name}：{reply}': '{name}: {reply}',
  // ---- 城印图鉴（P4.4）----
  '得印 · {name}': 'Seal obtained · {name}',
  '已收 {count}/{total} 枚': '{count}/{total} seals collected',
  '{total} 殿城印已尽收': 'All {total} hall seals collected',
  // ---- 城池纪年（3D N3）----
  '纪年：古韵 · 需 {n} 枚城印': 'Era: Classic · {n} seals to unlock',
  '再集 {missing} 枚城印解锁': 'Collect {missing} more city seals to unlock',
  '皇城 {royal}/{royalTotal} · 内城 {inner}/{innerTotal} · 外城 {outer}/{outerTotal}':
    'Royal {royal}/{royalTotal} · Inner {inner}/{innerTotal} · Outer {outer}/{outerTotal}',
  // ---- 殿内灯架（P4.6）----
  '按 <b>E</b> 拨亮 · {title}': 'Press <b>E</b> to light · {title}',
  '按 <b>E</b> 拨暗 · {title}': 'Press <b>E</b> to dim · {title}',
  // ---- 殿内香炉（P4.6）----
  '按 <b>E</b> 添香 · {title}': 'Press <b>E</b> to light incense · {title}',
  '按 <b>E</b> 熄香 · {title}': 'Press <b>E</b> to put out incense · {title}',
  // ---- 外城茶楼（P3.4）----
  '按 <b>E</b> 喝茶 · {title}': 'Press <b>E</b> for tea · {title}',
  // ---- 殿内耳房（P4.2）----
  '按 <b>E</b> 翻档 · {title}': 'Press <b>E</b> to browse records · {title}',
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
  return parts.map((part) => resolve(part.trim())).join(' · ');
}

/**
 * 解析单段词条：固定词 → 殿名索引 → 屏风页词表 → 原文。
 *
 * @param text 中文原文（单段，不含分隔符）
 * @returns 英文；未收录走屏风页词表，仍未收录返回原文
 */
function resolve(text: string): string {
  // 顺序：城本体 → 委托 → 殿名索引 → 屏风页词表 → 原文。
  // 委托词表排在殿名之前，是因为委托里的奖励名带 ` · `（「门吏的腰牌 · 过正门不必再验」），
  // 整串登记在委托表里，先命中才不会被子串切分。
  // 模板表也要兜一次：`ERP · 企业资源` 的后半段是固定词，落在模板表里
  // （ctf 的固定短语也走那张表），不兜就会在匾额上留下一截中文。
  return (
    CITY_TERMS[text] ??
    QUEST_TERMS[text] ??
    NODE_NAME_INDEX[text] ??
    CITY_TEMPLATES[text] ??
    screenText(text)
  );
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
  const exact =
    CITY_TERMS[text] ??
    QUEST_TERMS[text] ??
    CITY_TEMPLATES[text] ??
    QUEST_TEMPLATES[text] ??
    /* 最后兜到屏风页词表：'无此殿凭据'这类状态词两边共用，
       不重复维护两份，也不会因为"城里没有这条"而在舆图上漏翻 */
    SCREEN_TERMS[text];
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
  const template =
    getUiLanguage() === 'en-US'
      ? (CITY_TEMPLATES[pattern] ?? QUEST_TEMPLATES[pattern] ?? pattern)
      : pattern;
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
  'hanlin-academy':
    'The Hanlin Academy is the archive: platform documents and knowledge live here.',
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
