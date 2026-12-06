import { describe, expect, it } from 'vitest';
import { CAM_DIST_MIN, CAM_PITCH_MIN, wrapYaw } from './orbit';
import {
  cameraForModeSwitch,
  oppositeView,
  readStoredViewMode,
  storeViewMode,
  VIEW_STORE_KEY,
  type ViewStore,
} from './view-mode';

const memoryStore = (init: Record<string, string> = {}) => {
  const data = new Map(Object.entries(init));
  const store: ViewStore = {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
  };
  return { store, data };
};

describe('视角模式', () => {
  it('默认第三人称；存过 first 才按第一人称恢复', () => {
    expect(readStoredViewMode(null)).toBe('third');
    expect(readStoredViewMode(memoryStore().store)).toBe('third');
    expect(readStoredViewMode(memoryStore({ [VIEW_STORE_KEY]: 'first' }).store)).toBe('first');
  });

  it('读坏了（不是 first 也不是 third）也按第三人称', () => {
    expect(readStoredViewMode(memoryStore({ [VIEW_STORE_KEY]: 'FIRST-PERSON' }).store)).toBe(
      'third',
    );
  });

  it('存取一轮能读回来（偏好要跨会话）', () => {
    const { store, data } = memoryStore();
    storeViewMode('first', store);
    expect(data.get(VIEW_STORE_KEY)).toBe('first');
    expect(readStoredViewMode(store)).toBe('first');
  });

  it('存储抛错时静默（隐私模式不该让进场景失败）', () => {
    const boom: ViewStore = {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('denied');
      },
    };
    expect(readStoredViewMode(boom)).toBe('third');
    expect(() => storeViewMode('first', boom)).not.toThrow();
  });

  it('模式互反', () => {
    expect(oppositeView('third')).toBe('first');
    expect(oppositeView('first')).toBe('third');
  });

  it('切到第一人称：朝向对齐角色正前方，俯仰归零', () => {
    const next = cameraForModeSwitch('first', 0.7, { yaw: 2.2, pitch: 0.9, dist: 16 });
    expect(next.yaw).toBeCloseTo(wrapYaw(0.7 + Math.PI), 6);
    expect(next.pitch).toBe(0);
    // 距离留着：切回第三人称时不必重新滚一遍
    expect(next.dist).toBe(16);
  });

  it('切回第三人称：俯仰夹回第三人称范围、机距至少拉到近肩位', () => {
    // 第一人称里抬过头（-1.05）再把机距滚到很小
    const next = cameraForModeSwitch('third', 0, { yaw: -1.2, pitch: -1.05, dist: 1 });
    expect(next.pitch).toBeCloseTo(CAM_PITCH_MIN, 6);
    expect(next.dist).toBeCloseTo(CAM_DIST_MIN, 6);
    // yaw 不动：切回来时镜头仍在同一侧，不会突然绕到背后
    expect(next.yaw).toBe(-1.2);
  });
});
