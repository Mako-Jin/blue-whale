/**
 * 交互提示条裁决者（P5.2 第二十七片）。
 *
 * <p>提示文案与优先级表在 interaction-hint.ts 里逐条覆盖；这里只钉"接线"这件事：
 * 屏风接管时全清、殿内外两套接近判定、传送门 7 米口径、以及最要紧的一条——
 * 状态与 HTML 都不变时**不碰 DOM**（贴着屏风走时以前每帧重写 innerHTML）。</p>
 */
import { describe, expect, it } from 'vitest';
import {
  HALL_HINT_RADIUS,
  PORTAL_HINT_RADIUS,
  SCREEN_HINT_RADIUS,
  TEA_FLOOR_HEIGHT,
  createCityHint,
  type CityHintDeps,
  type HintElement,
} from './city-hint';
import type { PortalEntry } from './city-portals';
import type { ScreenHandle } from './screen';
import { teaSpot } from './tea-house';

/** 城中心以外的空地：没有城门楼、殿门槛与屏风，便于隔离断言 */
const EMPTY = { x: 900, z: 900 };

function spot(x: number, z: number, radius = 2) {
  return { x, z, radius };
}

function harness(overrides: Partial<CityHintDeps> = {}) {
  let html = '';
  let htmlWrites = 0;
  let toggles = 0;
  const el = {
    get innerHTML() {
      return html;
    },
    set innerHTML(v: string) {
      html = v;
      htmlWrites += 1;
    },
    shown: false,
    classList: {
      toggle: (_token: string, force: boolean) => {
        el.shown = force;
        toggles += 1;
      },
    },
  } as HintElement & { shown: boolean };

  const pos = { x: EMPTY.x, y: 0, z: EMPTY.z };
  const doorOpens: number[] = [];
  const calls: string[] = [];
  let controlling = false;
  let indoor = false;
  let portal: { entry: PortalEntry | null; dist: number } = { entry: null, dist: Infinity };
  let classicOpen = false;
  let mailOpen = false;
  let lightsOn = false;
  let incenseOn = false;
  const reading = spot(0, 0, 2);
  const mail = spot(0, 0, 2);
  const tea = spot(0, 0, 2);
  const lamp = spot(0, 0, 2);
  const incense = spot(50, 50, 2);
  const desk = spot(50, 50, 2);
  const door = spot(0, 3, 0);
  let screen: ScreenHandle | null = null;

  const hint = createCityHint({
    hintEl: el,
    player: { pos },
    screens: {
      isControlling: () => controlling,
      nearest: (x, z, radius) => {
        calls.push(`screen:${x},${z},${radius}`);
        return screen;
      },
    },
    interior: {
      lampSpot: () => lamp,
      incenseSpot: () => incense,
      deskSpot: () => desk,
      doorSpot: () => door,
      setDoorOpen: (v) => doorOpens.push(v),
    },
    indoor: () => indoor,
    lightsOn: () => lightsOn,
    incenseOn: () => incenseOn,
    classicOpen: () => classicOpen,
    mailOpen: () => mailOpen,
    academyReading: () => {
      calls.push('academy');
      return reading;
    },
    postMail: () => {
      calls.push('mail');
      return mail;
    },
    portal: () => portal,
    screenTitleOf: () => {
      calls.push('title');
      return null;
    },
    ...overrides,
  });

  return {
    hint,
    el,
    pos,
    doorOpens,
    calls,
    htmlWrites: () => htmlWrites,
    toggles: () => toggles,
    setControlling: (v: boolean) => {
      controlling = v;
    },
    setIndoor: (v: boolean) => {
      indoor = v;
    },
    setPortal: (entry: PortalEntry | null, dist: number) => {
      portal = { entry, dist };
    },
    setClassicOpen: (v: boolean) => {
      classicOpen = v;
    },
    setMailOpen: (v: boolean) => {
      mailOpen = v;
    },
    setLightsOn: (v: boolean) => {
      lightsOn = v;
    },
    setIncenseOn: (v: boolean) => {
      incenseOn = v;
    },
    setScreen: (s: ScreenHandle | null) => {
      screen = s;
    },
    anchors: { reading, mail, tea },
  };
}

const portalEntry = { nodeKey: 'test-gate', name: '测试门', sub: 'sub' } as PortalEntry;

describe('city-hint 屏风接管', () => {
  it('屏风接管时全部清零、收起提示条，且不再读锚点', () => {
    const h = harness();
    h.setPortal(portalEntry, 1);
    h.hint.update(0.016);
    expect(h.el.shown).toBe(true);

    h.setControlling(true);
    h.calls.length = 0;
    h.hint.update(0.016);

    expect(h.el.shown).toBe(false);
    expect(h.calls.filter((c) => c === 'academy' || c === 'mail')).toHaveLength(0);
    const st = h.hint.state();
    expect(st.screen).toBeNull();
    expect(st.gate).toBeNull();
    expect(st.hallEntry).toBeNull();
    expect(st.classic || st.mail || st.tea || st.lamp || st.incense || st.desk).toBe(false);
  });
});

describe('city-hint 殿内', () => {
  it('灯架 / 香炉 / 耳房旧档按距离判定，殿门开度写回 interior', () => {
    const h = harness();
    h.setIndoor(true);
    // 站到灯架（与殿门同一点位）跟前
    h.pos.x = 0;
    h.pos.z = 0;

    for (let i = 0; i < 20; i++) h.hint.update(0.1);

    const st = h.hint.state();
    expect(st.lamp).toBe(true);
    expect(st.incense).toBe(false);
    expect(st.desk).toBe(false);
    expect(st.hallEntry).toBeNull();
    expect(h.doorOpens.length).toBe(20);
    // 站在门前 3 米：二十拍之后门应接近全开
    expect(h.doorOpens[h.doorOpens.length - 1]).toBeGreaterThan(0.5);
  });

  it('屏风在最内层：题头由 screenTitleOf 注入，半径用 4.6 米', () => {
    const h = harness();
    h.setIndoor(true);
    h.setScreen({ el: { querySelector: () => null } } as unknown as ScreenHandle);
    h.hint.update(0.016);

    expect(h.calls).toContain(`screen:${EMPTY.x},${EMPTY.z},${SCREEN_HINT_RADIUS}`);
    expect(h.calls).toContain('title');
    expect(h.hint.state().screen).toBeTruthy();
  });
});

describe('city-hint 殿外', () => {
  it('传送门 7 米内才提示，8 米外收起', () => {
    const h = harness();
    h.setPortal(portalEntry, PORTAL_HINT_RADIUS - 0.1);
    h.hint.update(0.016);
    expect(h.el.shown).toBe(true);
    expect(h.el.innerHTML.length).toBeGreaterThan(0);

    h.setPortal(portalEntry, PORTAL_HINT_RADIUS + 1);
    h.hint.update(0.016);
    expect(h.el.shown).toBe(false);
    expect(PORTAL_HINT_RADIUS).toBe(7);
    expect(HALL_HINT_RADIUS).toBe(6.5);
  });

  it('阅读案 / 信匣「面板开着也算在案前」', () => {
    const h = harness();
    h.setClassicOpen(true);
    h.hint.update(0.016);
    expect(h.hint.state().classic).toBe(true);
    expect(h.el.shown).toBe(true);

    h.setClassicOpen(false);
    h.setMailOpen(true);
    h.hint.update(0.016);
    expect(h.hint.state().mail).toBe(true);
    expect(h.hint.state().classic).toBe(false);
  });

  it('茶桌只在二层算命中（脚高门限 2.6 米）', () => {
    const h = harness();
    // 茶桌落点来自茶楼数据（纯函数），这里直接站过去
    const tea = teaSpot();
    h.pos.x = tea.x;
    h.pos.z = tea.z;
    h.pos.y = TEA_FLOOR_HEIGHT - 0.1;
    h.hint.update(0.016);
    expect(h.hint.state().tea).toBe(false);

    h.pos.y = TEA_FLOOR_HEIGHT + 0.1;
    h.hint.update(0.016);
    expect(h.hint.state().tea).toBe(true);
  });

  it('空地：没有任何可交互件时提示条收起', () => {
    const h = harness();
    h.hint.update(0.016);
    const st = h.hint.state();
    expect(st.gate).toBeNull();
    expect(st.hallEntry).toBeNull();
    expect(h.el.shown).toBe(false);
  });
});

describe('city-hint DOM 写入节流', () => {
  it('同一状态连跑两帧：classList 与 innerHTML 各只写一次', () => {
    const h = harness();
    h.setPortal(portalEntry, 1);
    h.hint.update(0.016);
    const htmlWrites = h.htmlWrites();
    const toggles = h.toggles();

    h.hint.update(0.016);
    expect(h.htmlWrites()).toBe(htmlWrites);
    expect(h.toggles()).toBe(toggles);
    expect(htmlWrites).toBe(1);
    expect(toggles).toBe(1);
  });
});
