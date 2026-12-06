import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createCityHud, type HudState } from './city-hud';
import { hudClockText, hudDateText, hudOnlineText } from './hud-text';

/** 只实现 city-hud 用到的最小 DOM：textContent / classList / style.opacity */
function fakeEl() {
  const classes = new Set<string>();
  return {
    textContent: '',
    style: { opacity: '' },
    classList: {
      add: (name: string) => classes.add(name),
      remove: (name: string) => classes.delete(name),
      toggle: (name: string, force?: boolean) => {
        if (force === undefined) {
          if (classes.has(name)) classes.delete(name);
          else classes.add(name);
        } else if (force) {
          classes.add(name);
        } else {
          classes.delete(name);
        }
      },
      contains: (name: string) => classes.has(name),
    },
  };
}

const IDS = [
  '#bww-hud-time',
  '#bww-hud-date',
  '#bww-hud-online',
  '#bww-toast',
  '#bww-toast-title',
  '#bww-toast-sub',
  '#bww-pet-bubble',
  '#bww-pet-text',
] as const;

function fakeRoot() {
  const map = new Map<string, ReturnType<typeof fakeEl>>();
  for (const id of IDS) {
    map.set(id, fakeEl());
  }
  return {
    get: (id: (typeof IDS)[number]) => map.get(id)!,
    querySelector: (selector: string) => map.get(selector) ?? null,
  };
}

const baseState: HudState = {
  time: 0.5,
  season: 0,
  weather: 0,
  online: 1,
  npcCount: 10,
  mode: 'local',
};

describe('城池 HUD（P5.2 拆分首片）', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('三槽位按状态写入，切换联机时人数槽加在线样式', () => {
    const root = fakeRoot();
    const hud = createCityHud(root as unknown as ParentNode);

    hud.update(baseState);
    expect(root.get('#bww-hud-time').textContent).toBe(hudClockText(baseState.time));
    expect(root.get('#bww-hud-date').textContent).toBe(
      hudDateText(baseState.season, baseState.weather),
    );
    expect(root.get('#bww-hud-online').textContent).toBe(
      hudOnlineText(baseState.online, baseState.npcCount, baseState.mode),
    );
    expect(root.get('#bww-hud-online').classList.contains('is-online')).toBe(false);

    hud.update({ ...baseState, mode: 'ws' });
    expect(root.get('#bww-hud-online').classList.contains('is-online')).toBe(true);
  });

  it('槽位值不变就不重写 DOM（缓存生效）', () => {
    const root = fakeRoot();
    const hud = createCityHud(root as unknown as ParentNode);
    hud.update(baseState);

    const timeEl = root.get('#bww-hud-time');
    timeEl.textContent = 'stale';
    hud.update(baseState);
    expect(timeEl.textContent).toBe('stale');

    hud.update({ ...baseState, time: 0.75 });
    expect(timeEl.textContent).toBe(hudClockText(0.75));
  });

  it('toast 与气泡到点自动收起', () => {
    const root = fakeRoot();
    const hud = createCityHud(root as unknown as ParentNode);

    hud.showToast('一盏新茶', '临风坐下');
    expect(root.get('#bww-toast-title').textContent).toBe('一盏新茶');
    expect(root.get('#bww-toast-sub').textContent).toBe('临风坐下');
    expect(root.get('#bww-toast').classList.contains('bww-show')).toBe(true);
    vi.advanceTimersByTime(2600);
    expect(root.get('#bww-toast').classList.contains('bww-show')).toBe(false);

    hud.petSay('走这边');
    expect(root.get('#bww-pet-text').textContent).toBe('走这边');
    expect(root.get('#bww-pet-bubble').classList.contains('bww-show')).toBe(true);
    vi.advanceTimersByTime(5200);
    expect(root.get('#bww-pet-bubble').classList.contains('bww-show')).toBe(false);
  });

  it('dispose 清掉未到期的定时器', () => {
    const root = fakeRoot();
    const hud = createCityHud(root as unknown as ParentNode);
    hud.showToast('甲', '乙');
    expect(vi.getTimerCount()).toBe(1);

    hud.dispose();
    expect(vi.getTimerCount()).toBe(0);
  });
});
