/**
 * 殿内会话（Phase 5.2 第八片，先抽纯判定部分）。
 *
 * <p>进出殿的编排（遮罩、搬屏风、委托与城印回调）仍留在 `city.ts`；
 * 这里先接走三件「只看坐标就能算」的事：殿门按距离平滑开合、玩家是否越过
 * 殿门线、以及灯架 / 香炉 / 耳房小案的接近判定。它们最容易因数值改动
 * 出现「门不开」「在空气里跑」「贴脸没反应」，值得单独钉住。</p>
 */

import { doorOpenAmount } from './interior';

/** 门开度每秒逼近目标值的速率（乘以 dt 后截到 1，掉帧时也不会过冲） */
const DOOR_APPROACH_RATE = 6;
/** 越过门线多少米才算走出去（留一点余量，避免贴线抖动） */
const DOOR_LINE_MARGIN = 0.3;
/** 门洞半宽（米）；超出这个横向范围就是撞墙，不触发出殿 */
const DOOR_HALF_WIDTH = 1.7;

export interface PlanPoint {
  x: number;
  z: number;
}

export interface IndoorSpot extends PlanPoint {
  /** 触发交互的半径（米） */
  radius: number;
}

export interface IndoorSpots {
  lamp: IndoorSpot;
  incense: IndoorSpot;
  desk: IndoorSpot;
}

export interface IndoorFocus {
  lamp: boolean;
  incense: boolean;
  desk: boolean;
}

/**
 * 按玩家到殿门的距离推进门开度。
 *
 * <p>5 米内目标全开、9 米外目标全关（见 {@link doorOpenAmount}）；这里只做
 * 指数逼近，让门扇在门槛来回走时不会瞬间翻转。</p>
 */
export function stepDoorOpen(current: number, doorDistance: number, dt: number): number {
  const target = doorOpenAmount(doorDistance);
  const blend = Math.min(1, dt * DOOR_APPROACH_RATE);
  return current + (target - current) * blend;
}

/**
 * 玩家是否越过殿门线。
 *
 * <p>门洞必须没有碰撞盒，否则进不了殿；于是它是厅墙上唯一的开口。越过门线
 * 就要走出殿流程，否则人会悬在 400 米高空里继续跑。</p>
 */
export function crossedHallDoor(pos: PlanPoint, door: PlanPoint): boolean {
  return pos.z > door.z - DOOR_LINE_MARGIN && Math.abs(pos.x - door.x) < DOOR_HALF_WIDTH;
}

/** 一次性算出殿内三处可互动家具是否够得着。 */
export function findIndoorFocus(pos: PlanPoint, spots: IndoorSpots): IndoorFocus {
  const near = (spot: IndoorSpot): boolean =>
    Math.hypot(spot.x - pos.x, spot.z - pos.z) <= spot.radius;
  return {
    lamp: near(spots.lamp),
    incense: near(spots.incense),
    desk: near(spots.desk),
  };
}
