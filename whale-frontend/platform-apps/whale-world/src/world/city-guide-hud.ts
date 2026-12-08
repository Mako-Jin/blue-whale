/**
 * 带路导览的**站点表 + HUD 文案 + G 键开合**（P5.2 第五十片）。
 *
 * <p>路线怎么走、什么时候到站，是 {@code guide.ts} 的纯状态机的事；这一层只解决三件
 * 场景文件里越写越乱的事：</p>
 *
 * <ol>
 *   <li><b>站点表从哪来</b>：八个宫署 + 数枢殿，顺序跟传送门数字键 2–9 一致，
 *       坐标取各自的传送落点——玩家按 G 时人是站在殿前牌坊下的，导览目标就该是那个位置，
 *       而不是殿中心（殿中心在墙里，走过去也看不见门）。</li>
 *   <li><b>切语言只改文本</b>：站点表存**原文**（中文），显示用的 name/line 每次按当前语言
 *       现算；导览进度（第几站、走没走完）与坐标一律不动。当年这里写成「建表时翻一次」，
 *       切语言后导览词还是上一种语言，得重开导览才好。</li>
 *   <li><b>HUD 的两种口径</b>：进度写「第 n / 总 m 站」而不是只写站名——到站瞬间 index
 *       已经指向下一站，而鲸鱼还在讲上一站，只写站名会出现「鲸鱼讲兵部、面板写翰林院」；
 *       走完最后一站会立刻 done 且 index 等于 total，要夹一下，否则面板显示「10/9」。</li>
 * </ol>
 *
 * <p>不 import three.js、不 import DOM：HUD 容器、说话通道、五个 i18n 函数全部注入，
 * 所以整条开合逻辑可以在单测里推演（不需要 jsdom 去造一个真的 {@code #bww-guide}）。</p>
 */

import { createGuide, fallbackLine, GUIDE_LINES } from './guide';
import type { GuideHandle, GuideStop } from './guide';

/** 站点表里能提供的东西：key、殿名、副题 */
export interface GuideAnchor {
  nodeKey: string;
  name: string;
  sub: string;
}

/**
 * 宫署（`PALACES` 的元素）：坐标挂在 `portal` 传送落点上。
 *
 * <p>导览目标取传送落点而不是殿中心——殿中心在围墙里，走过去也看不见门。</p>
 */
export interface PalaceAnchor extends GuideAnchor {
  portal: { x: number; z: number };
}

/** 主门（`MAIN_PORTAL`）：它自己就是落点，坐标直接平铺 */
export interface PortalAnchor extends GuideAnchor {
  x: number;
  z: number;
}

/** 站点原文（中文）。显示名与讲解词不在这里，切语言时现算。 */
export interface GuideStopSource {
  nodeKey: string;
  zhName: string;
  zhSub: string;
  zhLine: string;
  x: number;
  z: number;
}

/** 文案五件套：切语言就换这五个函数，站点表与进度不动 */
export interface GuideI18n {
  /** 殿名 */
  name: (nodeKey: string, fallback: string) => string;
  /** 殿名副题 */
  sub: (nodeKey: string, fallback: string) => string;
  /** 讲解词 */
  line: (nodeKey: string, fallback: string, name: string, sub: string) => string;
  /** 单句文案 */
  t: (text: string) => string;
  /** 带占位符的文案 */
  tf: (pattern: string, vars: Record<string, string | number>) => string;
}

export interface GuideHudDeps {
  /** 站点原文表（顺序即路线顺序） */
  stopsZh: GuideStopSource[];
  /** HUD 容器；页面上没有这个元素时为 null（导览照跑，只是不显示面板） */
  hud: HTMLElement | null;
  i18n: GuideI18n;
  /** 小鲸宝说话通道 */
  say: (text: string) => void;
}

export interface GuideHudHandle {
  /** 导览状态机（场景侧每帧要拿它推演） */
  guide: GuideHandle;
  /**
   * 当前站点表**本体**（不是拷贝）。
   *
   * <p>场景侧把它递给鲸鱼层与 e2e 探针；切语言时 `relabel()` 会就地改 name/line，
   * 拿到这个引用的地方自然看到新文案（换成拷贝就会各说各的）。</p>
   */
  stops: GuideStop[];
  /** 按当前语言重写站点名与讲解词（就地改，导览进度不动） */
  relabel: () => void;
  /** 按当前进度重绘 HUD（未开始时收起面板） */
  render: () => void;
  /** G 键 / 工具栏按钮 / Esc 的共同入口 */
  toggle: () => void;
}

/** 中止导览时的固定台词（独立成常量，单测与文案表都能引用） */
export const GUIDE_STOP_LINE = '那就先到这儿。主公想再走，按 G 唤我。';

/** HUD 里那句「按 G 结束」 */
export const GUIDE_HUD_HINT = '按 G 结束';

/** HUD 两行文案的模板：进度与下一站 */
export const GUIDE_HUD_PROGRESS = '导览 {step}/{total}';
export const GUIDE_HUD_NEXT = '下一站 · {name}';

/**
 * 由宫署表 + 主门拼出站点原文表。
 *
 * <p>顺序直接用传入顺序（`PALACES` 的顺序就是传送门数字键 2–9 的顺序，天然是绕环一圈），
 * 末尾补主门（数枢殿）：八殿是并列的业务入口，先走完再看总账才讲得通。</p>
 *
 * <p>讲解词优先取 `GUIDE_LINES`；缺失时用 `fallbackLine` 按「殿名 · 副题」拼一句兜底，
 * 这样新加一殿忘了写讲解词也不会让导览停在空白气泡上。</p>
 */
export function buildGuideStopSources(
  palaces: readonly PalaceAnchor[],
  mainPortal: PortalAnchor,
): GuideStopSource[] {
  const fromPalace = (a: PalaceAnchor): GuideStopSource => ({
    nodeKey: a.nodeKey,
    zhName: a.name,
    zhSub: a.sub,
    zhLine: GUIDE_LINES[a.nodeKey] ?? fallbackLine(a.name, a.sub),
    x: a.portal.x,
    z: a.portal.z,
  });
  /* 主门按同一套字段拼，只是坐标来源不同（平铺 x/z），所以单独写一次 */
  const mainSource: GuideStopSource = {
    nodeKey: mainPortal.nodeKey,
    zhName: mainPortal.name,
    zhSub: mainPortal.sub,
    zhLine: GUIDE_LINES[mainPortal.nodeKey] ?? fallbackLine(mainPortal.name, mainPortal.sub),
    x: mainPortal.x,
    z: mainPortal.z,
  };
  return [...palaces.map(fromPalace), mainSource];
}

/**
 * 建导览 HUD 层。
 *
 * @param deps 站点原文表、HUD 容器、文案五件套、说话通道
 */
export function createGuideHud(deps: GuideHudDeps): GuideHudHandle {
  const { stopsZh, hud, i18n, say } = deps;

  const nameOf = (s: GuideStopSource): string => i18n.name(s.nodeKey, s.zhName);
  const lineOf = (s: GuideStopSource, name: string): string =>
    i18n.line(s.nodeKey, s.zhLine, name, i18n.sub(s.nodeKey, s.zhSub));

  /* 建表时先按当前语言算一次：首帧就要能显示，不必等到第一次切语言 */
  const stops: GuideStop[] = stopsZh.map((s) => {
    const name = nameOf(s);
    return { nodeKey: s.nodeKey, name, line: lineOf(s, name), x: s.x, z: s.z };
  });

  const guide = createGuide(stops);

  const relabel = (): void => {
    stopsZh.forEach((s, i) => {
      const target = stops[i];
      if (!target) return;
      target.name = nameOf(s);
      target.line = lineOf(s, target.name);
    });
  };

  const render = (): void => {
    if (!hud) return;
    const status = guide.status();
    if (!status.active) {
      hud.classList.remove('bww-show');
      return;
    }
    // 走完最后一站会立刻 done，index 已等于 total，夹一下避免显示「10/9」
    const step = Math.min(status.index + 1, status.total);
    hud.innerHTML =
      `<b>${i18n.tf(GUIDE_HUD_PROGRESS, { step, total: status.total })}</b>` +
      `<span>${i18n.tf(GUIDE_HUD_NEXT, { name: status.name })}</span>` +
      `<i>${i18n.t(GUIDE_HUD_HINT)}</i>`;
    hud.classList.add('bww-show');
  };

  const toggle = (): void => {
    if (guide.isActive()) {
      guide.stop();
      render();
      say(i18n.t(GUIDE_STOP_LINE));
      return;
    }
    // start() 在站点表为空时返回空串（没有可讲的地方就别让鲸鱼开口气泡）
    const intro = guide.start();
    if (intro) say(i18n.t(intro));
    render();
  };

  return { guide, stops, relabel, render, toggle };
}
