/**
 * 工具栏接线（P5.2 第三十七片）。
 *
 * <p>钉两件事：十四个 `data-action` 都分派到对应处理端（未知动作静默、重复 bind 不叠加），
 * 以及四块牌子的文案把「来源」写清楚——手动 / 自动 / 实时三态不能长得一样，
 * 否则截图脚本与玩家都分不清天气是自己换的还是刚点的。</p>
 */
import { describe, expect, it } from 'vitest';
import { createCityToolbar, type ToolbarActions, type ToolbarState } from './city-toolbar';

interface FakeButton {
  dataset: { action?: string };
  textContent: string;
  addEventListener(type: string, fn: () => void): void;
  click(): void;
}

function fakeRoot(actions: string[]) {
  const buttons: FakeButton[] = actions.map((action) => {
    const listeners: Array<() => void> = [];
    return {
      dataset: { action },
      textContent: '',
      addEventListener(_type, fn) {
        listeners.push(fn);
      },
      click() {
        for (const fn of listeners) fn();
      },
    };
  });

  const root = {
    querySelectorAll(selector: string) {
      const match = /\[data-action="([^"]+)"\]/.exec(selector);
      if (!match) return buttons;
      return buttons.filter((b) => b.dataset.action === match[1]);
    },
  };

  return { root: root as unknown as ParentNode, buttons };
}

const ALL_ACTIONS = [
  'lang',
  'weather',
  'season',
  'speed',
  'portal',
  'pet',
  'guide',
  'say',
  'char',
  'map',
  'reset',
  'view',
  'theme',
  'sound',
];

function harness(overrides: Partial<ToolbarState> = {}) {
  const calls: string[] = [];
  const actions: ToolbarActions = {
    toggleLanguage: () => calls.push('lang'),
    cycleWeather: () => calls.push('cycleWeather'),
    cycleSeason: () => calls.push('cycleSeason'),
    toggleTimeMode: () => calls.push('timeMode'),
    togglePortal: () => calls.push('portal'),
    callPet: () => calls.push('pet'),
    toggleGuide: () => calls.push('guide'),
    toggleSay: () => calls.push('say'),
    toggleChar: () => calls.push('char'),
    toggleMap: () => calls.push('map'),
    resetView: () => calls.push('resetView'),
    toggleView: () => calls.push('view'),
    toggleTheme: () => calls.push('theme'),
    toggleSound: () => calls.push('sound'),
  };

  const state: ToolbarState = {
    weather: 0,
    weatherPin: null,
    weatherLive: false,
    season: 0,
    seasonPin: null,
    realTime: true,
    muted: false,
    viewMode: 'third',
    sceneTheme: 'classic',
    themeMissing: 0,
    ...overrides,
  };

  // 末尾多挂一枚「未知动作」按钮：真实 DOM 里它也会被绑上监听，必须静默
  const { root, buttons } = fakeRoot([...ALL_ACTIONS, 'nope']);

  const toolbar = createCityToolbar({
    root,
    state: () => state,
    actions,
    text: (zh) => `zh:${zh}`,
    // 只验证占位符被换掉，不引入真的词表（词表本身另有用例）
    format: (zh, vars) =>
      `fmt:${zh}`.replace(/\{(\w+)\}/g, (_m, key: string) => String(vars[key] ?? '')),
  });

  const labelOf = (action: string) =>
    buttons.filter((b) => b.dataset.action === action).map((b) => b.textContent);

  return { toolbar, buttons, calls, state, labelOf };
}

describe('点击分派', () => {
  it('十四个 data-action 各调对应处理端', () => {
    const h = harness();
    h.toolbar.bind();
    for (const button of h.buttons) button.click();
    expect(h.calls).toEqual([
      'lang',
      'cycleWeather',
      'cycleSeason',
      'timeMode',
      'portal',
      'pet',
      'guide',
      'say',
      'char',
      'map',
      'resetView',
      'view',
      'theme',
      'sound',
    ]);
  });

  it('未知 data-action 不抛错也不误触任何处理端', () => {
    const h = harness();
    h.toolbar.bind();
    const stranger = h.buttons.find((b) => b.dataset.action === 'nope');
    expect(stranger).toBeDefined();
    stranger?.click();
    expect(h.calls).toEqual([]);
  });

  it('重复 bind 不叠加监听（一次点击只调一次）', () => {
    const h = harness();
    h.toolbar.bind();
    h.toolbar.bind();
    h.buttons[0].click();
    expect(h.calls).toEqual(['lang']);
  });
});

describe('牌子文案', () => {
  it('天象牌区分手动钉住 / 自动 / 实时三态', () => {
    const manual = harness({ weather: 2, weatherPin: 2 });
    manual.toolbar.refresh();
    expect(manual.labelOf('weather')).toEqual(['fmt:天象：zh:雪']);

    const auto = harness({ weather: 1, weatherPin: null, weatherLive: false });
    auto.toolbar.refresh();
    expect(auto.labelOf('weather')).toEqual(['fmt:天象：zh:雨（自动）']);

    const live = harness({ weather: 3, weatherPin: null, weatherLive: true });
    live.toolbar.refresh();
    expect(live.labelOf('weather')).toEqual(['fmt:天象：zh:雾（实时）']);
  });

  it('时节牌手动时不写「自动」', () => {
    const h = harness({ season: 2, seasonPin: 2 });
    h.toolbar.refresh();
    expect(h.labelOf('season')).toEqual(['fmt:时节：zh:秋']);
  });

  it('自动档的时节牌带「（自动）」', () => {
    const h = harness({ season: 1, seasonPin: null });
    h.toolbar.refresh();
    expect(h.labelOf('season')).toEqual(['fmt:时节：zh:夏（自动）']);
  });

  it('时辰 / 声音 / 视角各按当前状态写', () => {
    const h = harness({ realTime: false, muted: true, viewMode: 'first' });
    h.toolbar.refresh();
    expect(h.labelOf('speed')).toEqual(['zh:时辰：疾行']);
    expect(h.labelOf('sound')).toEqual(['zh:声：静']);
    expect(h.labelOf('view')).toEqual(['zh:视角：第一人称 · X']);

    const other = harness({ realTime: true, muted: false, viewMode: 'third' });
    other.toolbar.refresh();
    expect(other.labelOf('speed')).toEqual(['zh:时辰：实时']);
    expect(other.labelOf('sound')).toEqual(['zh:声：开']);
    expect(other.labelOf('view')).toEqual(['zh:视角：第三人称 · X']);
  });

  it('纪年牌按当前纪元写（古韵 / 霓虹）', () => {
    const classic = harness({ sceneTheme: 'classic' });
    classic.toolbar.refresh();
    expect(classic.labelOf('theme')).toEqual(['zh:纪年：古韵 · Y']);

    const neon = harness({ sceneTheme: 'neon' });
    neon.toolbar.refresh();
    expect(neon.labelOf('theme')).toEqual(['zh:纪年：霓虹 · Y']);
  });

  it('未解锁时纪年牌写明还差几枚城印（不写「按 Y」）', () => {
    const locked = harness({ sceneTheme: 'classic', themeMissing: 5 });
    locked.toolbar.refresh();
    expect(locked.labelOf('theme')).toEqual(['fmt:纪年：古韵 · 需 5 枚城印']);
  });
});
