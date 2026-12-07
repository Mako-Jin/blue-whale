/**
 * 城内氛围件节拍（P5.2 第二十九片）。
 *
 * <p>灯会控制器与信匣数据都走真实实现（都是纯函数 + 注入存储），只把 toast 与
 * 语言换成替身。断言两条时间口径：灯会**当晚只提示一次**、回信**每秒最多查一次**，
 * 再加一条"存档不可用就整体跳过"。</p>
 */
import { describe, expect, it } from 'vitest';
import { MAIL_DELAY_SECONDS, MAIL_STORAGE_KEY, sendLetter } from './mail';
import type { SouvenirStorage } from './souvenirs';
import {
  LANTERN_FAIR_CENTER,
  LANTERN_FAIR_RADIUS,
  MAIL_POLL_INTERVAL,
  createCityAmbient,
  type CityAmbientDeps,
} from './city-ambient';

function storageWith(initial: string | null = null) {
  const map = new Map<string, string>();
  if (initial !== null) map.set(MAIL_STORAGE_KEY, initial);
  const storage: SouvenirStorage = {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
  };
  return storage;
}

function harness(overrides: Partial<CityAmbientDeps> = {}) {
  const toasts: Array<{ title: string; sub?: string }> = [];
  let fairOn = true;
  let time = 0;
  let storage: SouvenirStorage | null = null;
  let language = 'zh-CN';
  const pos: { x: number; z: number } = {
    x: LANTERN_FAIR_CENTER.x,
    z: LANTERN_FAIR_CENTER.z,
  };

  const ambient = createCityAmbient({
    lanternFair: { setTime: () => fairOn },
    worldTime: () => time,
    player: { pos },
    storage: () => storage,
    language: () => language,
    toast: (title, sub) => toasts.push({ title, sub }),
    ...overrides,
  });

  return {
    ambient,
    toasts,
    pos,
    setFairOn: (v: boolean) => {
      fairOn = v;
    },
    setTime: (v: number) => {
      time = v;
    },
    setStorage: (v: SouvenirStorage | null) => {
      storage = v;
    },
    setLanguage: (v: string) => {
      language = v;
    },
  };
}

describe('city-ambient 灯会', () => {
  it('走近南御道当晚只提示一次，天亮收灯后重置', () => {
    const h = harness();
    h.ambient.update(0.016);
    expect(h.toasts).toHaveLength(1);

    // 灯会仍亮着：再走几帧不重复提示
    h.ambient.update(0.016);
    h.ambient.update(0.016);
    expect(h.toasts).toHaveLength(1);

    // 天亮收灯 → 当晚标记复位；次日入夜再提示一次
    h.setFairOn(false);
    h.ambient.update(0.016);
    h.setFairOn(true);
    h.ambient.update(0.016);
    expect(h.toasts).toHaveLength(2);
  });

  it('离南御道太远不提示，走回来才提示', () => {
    const h = harness();
    h.pos.x = LANTERN_FAIR_CENTER.x + LANTERN_FAIR_RADIUS + 1;
    h.pos.z = LANTERN_FAIR_CENTER.z;
    h.ambient.update(0.016);
    expect(h.toasts).toHaveLength(0);

    h.pos.x = LANTERN_FAIR_CENTER.x;
    h.ambient.update(0.016);
    expect(h.toasts).toHaveLength(1);
  });
});

describe('city-ambient 驿信回信', () => {
  it('没有存档就跳过回信轮询', () => {
    const h = harness();
    h.setFairOn(false);
    h.ambient.update(5);
    expect(h.toasts).toHaveLength(0);
  });

  it('每秒最多查一次：0.5 秒不查，越过 1 秒才回一封且只回一次', () => {
    const storage = storageWith();
    const letter = sendLetter(storage, 'aruo', Date.now() - (MAIL_DELAY_SECONDS + 60) * 1000);
    expect(letter).toBeTruthy();

    const h = harness();
    h.setStorage(storage);
    h.setFairOn(false); // 关掉灯会提示，避免和回信混淆

    h.ambient.update(0.5);
    expect(h.toasts).toHaveLength(0);

    h.ambient.update(0.6);
    expect(h.toasts).toHaveLength(1);
    expect(h.toasts[0].sub).toBeTruthy();
    expect(MAIL_POLL_INTERVAL).toBe(1);

    // 已回过的信不会再回
    h.ambient.update(2);
    expect(h.toasts).toHaveLength(1);
  });

  it('收信人不存在或存档写不进去时静默跳过', () => {
    const bogus = storageWith(
      JSON.stringify([
        { id: 'x-1', to: 'nobody', at: 0, replyAt: 0, replied: false },
      ]),
    );
    const h = harness();
    h.setStorage(bogus);
    h.setFairOn(false);
    h.ambient.update(1.2);
    expect(h.toasts).toHaveLength(0);
  });

  it('回信正文按界面语言取', () => {
    const storage = storageWith();
    sendLetter(storage, 'qianheng', Date.now() - (MAIL_DELAY_SECONDS + 60) * 1000);

    const h = harness();
    h.setStorage(storage);
    h.setFairOn(false);
    h.setLanguage('en-US');
    h.ambient.update(1.2);

    expect(h.toasts).toHaveLength(1);
    expect(h.toasts[0].sub).toContain('ledger');
  });
});
