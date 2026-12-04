/**
 * 自动寻路行走（自 city.ts 抽出，纳入类型检查）。
 *
 * <p>点地面起步 → 沿 NavGrid 路径推进 → 抵达/中断/卡住重算。这里只有状态机与
 * 转向混算，导航与提示都由调用方注入，因此可以脱离场景单测：
 * 「太近不起步」「★提前转向」「按实际位移判卡住」这三条都是踩出来的口径，
 * 也正是回归时最容易改坏的地方。</p>
 */
import { ct, ctf } from './city-terms';

/** 自动行走速率（米/秒）：比步行快一点，跨城不至于等到烦 */
export const AUTO_SPEED = 12.5;

/**
 * 提前转向的距离（米）。
 *
 * <p>转向是插值的，等到拐点上再急转会甩到墙上，然后被碰撞推回来，
 * 表现就是「在墙角来回抽」。</p>
 */
export const TURN_AHEAD = 2.6;

export interface WalkPoint {
  x: number;
  z: number;
}

export interface WalkPath {
  points: WalkPoint[];
  goal: WalkPoint;
  /** 落点站不住、被改到附近空地时为 true */
  adjusted?: boolean;
}

export interface WalkNav {
  findPath(from: WalkPoint, to: WalkPoint): WalkPath | null;
}

export interface AutoWalkState {
  active: boolean;
  points: WalkPoint[];
  index: number;
  /** 距上次「看它有没有真的在动」的秒数 */
  idle: number;
  /** 上次采样时的位置，用位移判断是不是卡住（用节点推进判断会误伤长直段） */
  lastX: number;
  lastZ: number;
  /** 本次寻路已经重算过几次，避免无限重试 */
  retries: number;
  goal: WalkPoint;
}

export function createAutoWalkState(): AutoWalkState {
  return {
    active: false,
    points: [],
    index: 0,
    idle: 0,
    lastX: 0,
    lastZ: 0,
    retries: 0,
    goal: { x: 0, z: 0 },
  };
}

export interface AutoWalkDeps {
  nav: WalkNav;
  toast: (title: string, sub?: string) => void;
  /** 玩家当前位置（每帧读，不缓存） */
  playerPos: () => WalkPoint;
  /** 玩家当前移动速率（米/秒） */
  playerSpeed: () => number;
  /** 落点光环 */
  showMarker: (x: number, z: number) => void;
}

/** 只需要 set(x,y,z) 的方向载体（THREE.Vector3 满足）。 */
export interface DirSink {
  set(x: number, y: number, z: number): unknown;
}

/**
 * 设定自动寻路目的地（世界坐标）。
 *
 * @returns 是否成功起步
 */
export function setWalkTarget(
  deps: AutoWalkDeps,
  st: AutoWalkState,
  x: number,
  z: number,
): boolean {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
  const from = deps.playerPos();
  const direct = Math.hypot(x - from.x, z - from.z);
  if (direct < 1.2) {
    deps.toast(ct('就在脚下'), ct('点远一点的地方'));
    return false;
  }

  const path = deps.nav.findPath(from, { x, z });
  if (!path || path.points.length === 0) {
    deps.toast(ct('过不去'), ct('那道墙后面得先走城门'));
    return false;
  }

  st.active = true;
  st.points = path.points;
  st.index = 0;
  st.idle = 0;
  st.retries = 0;
  st.lastX = from.x;
  st.lastZ = from.z;
  st.goal = { x: path.goal.x, z: path.goal.z };
  deps.showMarker(path.goal.x, path.goal.z);

  const dist = Math.round(Math.hypot(path.goal.x - from.x, path.goal.z - from.z));
  if (path.adjusted) {
    deps.toast(ct('已改道'), ctf('落点站不住，改到 {dist} 米外的空地', { dist: Math.round(dist) }));
  } else {
    deps.toast(ct('自动寻路中'), ctf('{dist} 米 · 按方向键或 Esc 中断', { dist }));
  }
  return true;
}

/** 停止自动行走；返回是否原本在走（供 Esc 判断要不要消费这次按键） */
export function cancelAutoWalk(
  deps: AutoWalkDeps,
  st: AutoWalkState,
  reason?: string,
): boolean {
  if (!st.active) return false;
  st.active = false;
  st.points = [];
  st.index = 0;
  st.idle = 0;
  if (reason) deps.toast(ct('已停止'), ct(reason));
  return true;
}

/** 抵达 */
export function finishAutoWalk(deps: AutoWalkDeps, st: AutoWalkState): void {
  if (!st.active) return;
  st.active = false;
  st.points = [];
  st.index = 0;
  deps.toast(ct('已抵达'), ct('到了，主公'));
}

/**
 * 沿路径推进并把方向写进 moveDir。
 *
 * @returns 是否仍在自动行走（false 表示接下来按静止处理）
 */
export function steerAutoWalk(
  deps: AutoWalkDeps,
  st: AutoWalkState,
  dt: number,
  moveDir: DirSink,
): boolean {
  if (!st.active) return false;
  const pos = deps.playerPos();
  const speed = deps.playerSpeed();
  while (st.index < st.points.length) {
    const pt = st.points[st.index];
    const dx = pt.x - pos.x;
    const dz = pt.z - pos.z;
    const dist = Math.hypot(dx, dz);
    const last = st.index === st.points.length - 1;
    // 终点要求踩准一点（标记就落在那儿），中间拐点可以提前切，避免绕着拐点打转
    const reach = last ? 0.5 : Math.max(0.8, speed * dt * 1.5);
    if (dist > reach) {
      moveDir.set(dx / dist, 0, dz / dist);
      /* 临近拐点时把下一段方向混进来：速度与朝向都是插值过去的，
       等踩到点再急转会冲过半个身位贴到墙上，接着被碰撞推回来，
       表现就是"在墙角来回抽"。前瞻一点，拐得圆滑。 */
      const next = st.points[st.index + 1];
      if (next && dist < TURN_AHEAD) {
        const ndx = next.x - pos.x;
        const ndz = next.z - pos.z;
        const nlen = Math.hypot(ndx, ndz);
        if (nlen > 0.001) {
          const w = (1 - dist / TURN_AHEAD) * 0.6;
          const mx = (dx / dist) * (1 - w) + (ndx / nlen) * w;
          const mz = (dz / dist) * (1 - w) + (ndz / nlen) * w;
          const mlen = Math.hypot(mx, mz);
          // 两段夹角接近 180° 时混合方向会趋近零向量，此时保持原方向更稳
          if (mlen > 0.35) {
            moveDir.set(mx / mlen, 0, mz / mlen);
          }
        }
      }
      return true;
    }
    st.index += 1;
    st.idle = 0;
  }
  finishAutoWalk(deps, st);
  return false;
}

/**
 * 卡住检测：推挤、拐角擦墙都可能让角色原地磨。
 *
 * <p><b>必须按「实际位移」判，不能按「路径节点推进」判</b>——拉直之后的两个拐点
 * 之间可能隔着四十米直路，按节点推进计时会把正常长跑误判成卡住，然后在半路
 * 无端停下（这正是斜穿全城用例一度停在城门洞里的原因）。</p>
 */
export function updateAutoWalkGuard(
  deps: AutoWalkDeps,
  st: AutoWalkState,
  dt: number,
): void {
  if (!st.active) return;
  st.idle += dt;
  if (st.idle < 2) return;
  st.idle = 0;
  const pos = deps.playerPos();
  const moved = Math.hypot(pos.x - st.lastX, pos.z - st.lastZ);
  st.lastX = pos.x;
  st.lastZ = pos.z;
  if (moved > 1.2) return; // 在动，只是这一段长
  // 磨住了就按当前位置重算（起点变了，路也可能变）；两次都不行才放弃，
  // 一次性放弃太容易把"擦墙角"这种小磕绊升级成"这功能不好用"
  if (st.retries < 2) {
    st.retries += 1;
    const retry = deps.nav.findPath({ x: pos.x, z: pos.z }, st.goal);
    if (retry && retry.points.length > 0) {
      st.points = retry.points;
      st.index = 0;
      return;
    }
  }
  cancelAutoWalk(deps, st, '路上受阻，先停下');
}
