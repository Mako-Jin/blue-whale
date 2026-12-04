import * as THREE from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { UI_LANG_STORAGE_KEY } from '@bluewhale/whale-auth';
import {
  AUTO_SPEED,
  cancelAutoWalk,
  createAutoWalkState,
  setWalkTarget,
  steerAutoWalk,
  updateAutoWalkGuard,
  type AutoWalkDeps,
  type WalkPath,
} from './autowalk';

function deps(path: WalkPath | null): AutoWalkDeps & {
  toast: ReturnType<typeof vi.fn>;
  showMarker: ReturnType<typeof vi.fn>;
  pos: { x: number; z: number };
} {
  const pos = { x: 0, z: 0 };
  return {
    nav: { findPath: () => path },
    toast: vi.fn(),
    showMarker: vi.fn(),
    playerPos: () => pos,
    playerSpeed: () => AUTO_SPEED,
    pos,
  };
}

describe('autowalk', () => {
  beforeEach(() => {
    const store = new Map<string, string>([[UI_LANG_STORAGE_KEY, 'zh-CN']]);
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
    });
  });

  it('落点太近不起步（1.2 米内视为原地踩）', () => {
    const d = deps({ points: [{ x: 0.5, z: 0 }], goal: { x: 0.5, z: 0 } });
    const st = createAutoWalkState();
    expect(setWalkTarget(d, st, 0.5, 0)).toBe(false);
    expect(st.active).toBe(false);
    expect(d.toast).toHaveBeenCalledWith('就在脚下', '点远一点的地方');
  });

  it('无路可走时提示走城门，且不起步', () => {
    const d = deps(null);
    const st = createAutoWalkState();
    expect(setWalkTarget(d, st, 40, 0)).toBe(false);
    expect(d.toast).toHaveBeenCalledWith('过不去', '那道墙后面得先走城门');
  });

  it('起步成功：状态落位、点亮落点光环、改道时提示实际距离', () => {
    const d = deps({
      points: [
        { x: 10, z: 0 },
        { x: 20, z: 0 },
      ],
      goal: { x: 20, z: 0 },
      adjusted: true,
    });
    const st = createAutoWalkState();
    expect(setWalkTarget(d, st, 20, 0)).toBe(true);
    expect(st.active).toBe(true);
    expect(st.points).toHaveLength(2);
    expect(st.goal).toEqual({ x: 20, z: 0 });
    expect(d.showMarker).toHaveBeenCalledWith(20, 0);
    expect(d.toast).toHaveBeenCalledWith('已改道', '落点站不住，改到 20 米外的空地');
  });

  it('沿路径推进：接近拐点时把下一段方向混进来', () => {
    const d = deps({
      points: [
        { x: 0, z: 10 },
        { x: 10, z: 10 },
      ],
      goal: { x: 10, z: 10 },
    });
    const st = createAutoWalkState();
    setWalkTarget(d, st, 10, 10);
    d.pos.z = 8; // 距拐点 2 米 < TURN_AHEAD
    const dir = new THREE.Vector3();
    expect(steerAutoWalk(d, st, 1 / 60, dir)).toBe(true);
    // 正向朝 +z，混合后带一点 +x 分量（不会等到拐点才急转）
    expect(dir.z).toBeGreaterThan(0.8);
    expect(dir.x).toBeGreaterThan(0);
    expect(dir.length()).toBeCloseTo(1, 6);
  });

  it('抵达终点自动收尾并提示', () => {
    const d = deps({ points: [{ x: 5, z: 0 }], goal: { x: 5, z: 0 } });
    const st = createAutoWalkState();
    setWalkTarget(d, st, 5, 0);
    d.pos.x = 4.9; // 终点判定半径 0.5，已在圈内
    const dir = new THREE.Vector3();
    expect(steerAutoWalk(d, st, 1 / 60, dir)).toBe(false);
    expect(st.active).toBe(false);
    expect(d.toast).toHaveBeenCalledWith('已抵达', '到了，主公');
  });

  it('卡住检测按实际位移：磨住两次后停下，能重算则接着走', () => {
    const d = deps({ points: [{ x: 30, z: 0 }], goal: { x: 30, z: 0 } });
    const st = createAutoWalkState();
    setWalkTarget(d, st, 30, 0);

    // 原地磨 2 秒 → 第一次重算，仍激活
    updateAutoWalkGuard(d, st, 2.1);
    expect(st.retries).toBe(1);
    expect(st.active).toBe(true);
    // 再磨 2 秒 → 第二次重算
    updateAutoWalkGuard(d, st, 2.1);
    expect(st.retries).toBe(2);
    expect(st.active).toBe(true);
    // 第三次仍不动 → 放弃
    updateAutoWalkGuard(d, st, 2.1);
    expect(st.active).toBe(false);
    expect(d.toast).toHaveBeenCalledWith('已停止', '路上受阻，先停下');
  });

  it('取消只在行走中生效（Esc 用返回值决定要不要消费按键）', () => {
    const d = deps({ points: [{ x: 30, z: 0 }], goal: { x: 30, z: 0 } });
    const st = createAutoWalkState();
    expect(cancelAutoWalk(d, st, '手动中断')).toBe(false);
    setWalkTarget(d, st, 30, 0);
    expect(cancelAutoWalk(d, st, '手动中断')).toBe(true);
    expect(st.active).toBe(false);
    expect(st.points).toHaveLength(0);
  });
});
