import { describe, expect, it, vi } from 'vitest';
import {
  buildGuideStopSources,
  createGuideHud,
  GUIDE_HUD_HINT,
  GUIDE_HUD_NEXT,
  GUIDE_HUD_PROGRESS,
  GUIDE_STOP_LINE,
} from './city-guide-hud';
import type { GuideI18n, GuideStopSource, PalaceAnchor, PortalAnchor } from './city-guide-hud';

/**
 * 假 HUD 容器：只需要 `classList` 与 `innerHTML` 两项能力。
 *
 * <p>用普通对象而不是 jsdom——这一层唯一的 DOM 契约就是"加/减 bww-show、写 innerHTML"，
 * 造一个真元素反而要防它的解析行为（`<b>` 会被自动补全、innerHTML 会被转义）。</p>
 */
function fakeHud() {
  const classes = new Set<string>();
  const hud = {
    innerHTML: '',
    classList: {
      add: (c: string) => classes.add(c),
      remove: (c: string) => classes.delete(c),
    },
  };
  return {
    hud: hud as unknown as HTMLElement,
    raw: hud,
    classes,
    get shown() {
      return classes.has('bww-show');
    },
  };
}

/** 中文原文替身：`zh-` 前缀一望即知是"原文"，翻译版加 `en:` 前缀。 */
function stopSource(key: string, x = 0, z = 0): GuideStopSource {
  return { nodeKey: key, zhName: `殿${key}`, zhSub: `副${key}`, zhLine: `讲${key}`, x, z };
}

/**
 * 开关可切的文案五件套。
 *
 * <p>英文版一律加 `en:` 前缀，且**不保留**中文原文——正是为了暴露"某个文案走了英文、
 * 某个还留在中文"的混排（真实项目里这种混排就是漏翻）。</p>
 */
function i18n(english = false): GuideI18n & { setEnglish: (v: boolean) => void } {
  let en = english;
  const wrap = (text: string): string => (en ? `en:${text}` : text);
  return {
    setEnglish: (v: boolean) => {
      en = v;
    },
    name: (_key, fallback) => wrap(fallback),
    sub: (_key, fallback) => wrap(fallback),
    line: (key, fallback, name, sub) => wrap(en ? `${key}|${name}|${sub}` : fallback),
    t: (text) => wrap(text),
    tf: (pattern, vars) =>
      wrap(pattern.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ''))),
  };
}

/** 站点表替身：四站，坐标递增，便于断言"没被切语言动过" */
function fourStops(): GuideStopSource[] {
  return [
    stopSource('a', 10, 0),
    stopSource('b', 20, 0),
    stopSource('c', 30, 0),
    stopSource('d', 40, 0),
  ];
}

describe('buildGuideStopSources', () => {
  const palaces: PalaceAnchor[] = [
    { nodeKey: 'hubu-hall', name: '户部', sub: '管家底', portal: { x: 11, z: 22 } },
    { nodeKey: 'bingbu-hall', name: '兵部', sub: '管城防', portal: { x: 33, z: 44 } },
  ];
  const main: PortalAnchor = { nodeKey: 'shushu-hall', name: '数枢殿', sub: '看总账', x: 0, z: 0 };

  it('宫署按传入顺序在前，主门永远排最后', () => {
    const stops = buildGuideStopSources(palaces, main);
    expect(stops.map((s) => s.nodeKey)).toEqual(['hubu-hall', 'bingbu-hall', 'shushu-hall']);
  });

  it('坐标取宫署的传送落点，不是殿名也不是零', () => {
    const stops = buildGuideStopSources(palaces, main);
    expect([stops[0]?.x, stops[0]?.z]).toEqual([11, 22]);
    expect([stops[1]?.x, stops[1]?.z]).toEqual([33, 44]);
    expect([stops[2]?.x, stops[2]?.z]).toEqual([0, 0]);
  });

  it('原文四件套原样保留，显示名不在这里定', () => {
    const stops = buildGuideStopSources(palaces, main);
    expect(stops[0]).toMatchObject({ zhName: '户部', zhSub: '管家底' });
    // 讲解词来自 GUIDE_LINES（真实的讲解表），不是兜底句
    expect(stops[0]?.zhLine).toContain('户部');
    expect(stops[0]?.zhLine).not.toBe('');
  });

  it('讲解词缺失时兜底一句，不留空气泡', () => {
    const stops = buildGuideStopSources(
      [{ nodeKey: 'no-such-hall', name: '新殿', sub: '还没写词', portal: { x: 1, z: 2 } }],
      main,
    );
    expect(stops[0]?.zhLine).not.toBe('');
    expect(stops[0]?.zhLine.length).toBeGreaterThan(0);
  });

  it('空宫署表也至少给出主门一站（不然导览开了却没目标）', () => {
    const stops = buildGuideStopSources([], main);
    expect(stops).toHaveLength(1);
    expect(stops[0]?.nodeKey).toBe('shushu-hall');
  });
});

describe('createGuideHud', () => {
  it('建表时就按当前语言算好显示名与讲解词', () => {
    const layer = createGuideHud({
      stopsZh: fourStops(),
      hud: fakeHud().hud,
      i18n: i18n(),
      say: vi.fn(),
    });
    expect(layer.stops.map((s) => s.name)).toEqual(['殿a', '殿b', '殿c', '殿d']);
    expect(layer.stops[0]?.line).toBe('讲a');
  });

  it('切语言只改 name/line，坐标与 nodeKey 一个不动', () => {
    const dict = i18n();
    const layer = createGuideHud({
      stopsZh: fourStops(),
      hud: fakeHud().hud,
      i18n: dict,
      say: vi.fn(),
    });
    const before = layer.stops.map((s) => ({ ...s }));
    dict.setEnglish(true);
    layer.relabel();

    expect(layer.stops.map((s) => s.name)).toEqual(['en:殿a', 'en:殿b', 'en:殿c', 'en:殿d']);
    // 讲解词吃到的是"翻译后的殿名 + 翻译后的副题"（两级都翻，不是只翻一层）
    expect(layer.stops[0]?.line).toBe('en:a|en:殿a|en:副a');
    expect(layer.stops.map((s) => [s.nodeKey, s.x, s.z])).toEqual(
      before.map((s) => [s.nodeKey, s.x, s.z]),
    );
  });

  it('relabel 是就地改同一个数组（引用不变），拿引用的地方能看到新文案', () => {
    const dict = i18n();
    const source = fourStops();
    const layer = createGuideHud({ stopsZh: source, hud: null, i18n: dict, say: vi.fn() });
    const ref = layer.stops;
    dict.setEnglish(true);
    layer.relabel();
    expect(layer.stops).toBe(ref);
    expect(ref[0]?.name).toBe('en:殿a');
  });

  it('切语言不动导览进度：已开始、已走到第二站，还在第二站', () => {
    const dict = i18n();
    const layer = createGuideHud({
      stopsZh: fourStops(),
      hud: fakeHud().hud,
      i18n: dict,
      say: vi.fn(),
    });
    layer.guide.start();
    // 站 a 在 (10,0)，走到跟前 → index 1
    layer.guide.update(10, 0, 10, 0);
    expect(layer.guide.status().index).toBe(1);

    dict.setEnglish(true);
    layer.relabel();
    expect(layer.guide.status().index).toBe(1);
    expect(layer.guide.status().name).toBe('en:殿b');
  });

  it('HUD 未开始时收起面板', () => {
    const ui = fakeHud();
    const layer = createGuideHud({ stopsZh: fourStops(), hud: ui.hud, i18n: i18n(), say: vi.fn() });
    layer.render();
    expect(ui.shown).toBe(false);
    expect(ui.raw.innerHTML).toBe('');
  });

  it('HUD 进度写「第 n / 总 m 站」并带『下一站』动词', () => {
    const ui = fakeHud();
    const layer = createGuideHud({ stopsZh: fourStops(), hud: ui.hud, i18n: i18n(), say: vi.fn() });
    layer.toggle();
    expect(ui.shown).toBe(true);
    expect(ui.raw.innerHTML).toContain('导览 1/4');
    // 动词不能省：到站瞬间 index 已指向下一站，只写站名会和鲸鱼的台词错位
    expect(ui.raw.innerHTML).toContain('下一站 · 殿a');
    expect(ui.raw.innerHTML).toContain('按 G 结束');
  });

  it('最后一站显示「4/4」而不是「5/4」（index 已指向下一站，要夹回 total）', () => {
    const ui = fakeHud();
    const layer = createGuideHud({ stopsZh: fourStops(), hud: ui.hud, i18n: i18n(), say: vi.fn() });
    layer.toggle();
    // 依次走到第 1、2、3 站：index 前进到 3，此刻正站在最后一站上
    for (const s of fourStops().slice(0, 3)) {
      layer.guide.update(s.x, s.z, s.x, s.z);
    }
    expect(layer.guide.status().index).toBe(3);
    layer.render();
    expect(ui.raw.innerHTML).toContain('导览 4/4');
    expect(ui.raw.innerHTML).not.toContain('5/4');
    expect(ui.raw.innerHTML).toContain('下一站 · 殿d');
  });

  it('走完最后一站：导览自动结束，面板收起（不留一条「4/4」挂在那儿）', () => {
    const ui = fakeHud();
    const layer = createGuideHud({ stopsZh: fourStops(), hud: ui.hud, i18n: i18n(), say: vi.fn() });
    layer.toggle();
    for (const s of fourStops()) {
      layer.guide.update(s.x, s.z, s.x, s.z);
    }
    expect(layer.guide.status()).toMatchObject({ active: false, done: true, index: 4 });
    layer.render();
    expect(ui.shown).toBe(false);
  });

  it('toggle 开始：说开场白并亮面板；再 toggle 停止：说收工台词并收面板', () => {
    const ui = fakeHud();
    const say = vi.fn();
    const layer = createGuideHud({ stopsZh: fourStops(), hud: ui.hud, i18n: i18n(), say });
    layer.toggle();
    expect(layer.guide.isActive()).toBe(true);
    expect(say).toHaveBeenCalledTimes(1);
    expect(say.mock.calls[0]?.[0]).toContain('主公随我来');

    layer.toggle();
    expect(layer.guide.isActive()).toBe(false);
    expect(say).toHaveBeenCalledTimes(2);
    expect(say.mock.calls[1]?.[0]).toBe(GUIDE_STOP_LINE);
    expect(ui.shown).toBe(false);
  });

  it('toggle 停止时说英文台词（切语言后）', () => {
    const dict = i18n();
    const say = vi.fn();
    const layer = createGuideHud({ stopsZh: fourStops(), hud: null, i18n: dict, say });
    layer.toggle();
    dict.setEnglish(true);
    layer.toggle();
    expect(say.mock.calls[1]?.[0]).toBe(`en:${GUIDE_STOP_LINE}`);
  });

  it('站点表为空时不会开空气泡：导览不激活、不说话', () => {
    const ui = fakeHud();
    const say = vi.fn();
    const layer = createGuideHud({ stopsZh: [], hud: ui.hud, i18n: i18n(), say });
    layer.toggle();
    expect(layer.guide.isActive()).toBe(false);
    expect(say).not.toHaveBeenCalled();
    expect(ui.shown).toBe(false);
  });

  it('没有 HUD 容器也不抛（页面上没这个元素时导览照跑）', () => {
    const say = vi.fn();
    const layer = createGuideHud({ stopsZh: fourStops(), hud: null, i18n: i18n(), say });
    expect(() => {
      layer.toggle();
      layer.render();
      layer.relabel();
      layer.toggle();
    }).not.toThrow();
    expect(say).toHaveBeenCalledTimes(2);
  });

  it('三处模板常量与 HUD 输出同源（改文案不会只改一头）', () => {
    expect(GUIDE_HUD_PROGRESS).toContain('{step}');
    expect(GUIDE_HUD_PROGRESS).toContain('{total}');
    expect(GUIDE_HUD_NEXT).toContain('{name}');
    expect(GUIDE_HUD_HINT).toBe('按 G 结束');
  });
});
