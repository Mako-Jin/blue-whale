/**
 * 看台入座状态机：在看台前站稳约 0.6 秒自动入座，按方向键（或走远/传送）起身。
 *
 * <p>只负责「该不该坐下来」这一件事，不碰相机、不碰角色网格——这些留给 city.ts。
 * 单独抽出来是因为这几个边沿（站稳才入座、按方向键起身、被传送走后自动起身）
 * 错了不会报错，只会让玩家卡在一个动不了的状态里。</p>
 */

export interface SeatSpec {
  /** 座位中心（世界坐标） */
  x: number;
  z: number;
  /** 入座半径：站进来才算 */
  radius: number;
}

export type SeatEvent = 'sit' | 'stand' | null;

export interface SeatController {
  readonly spec: SeatSpec;
  isSeated(): boolean;
  /**
   * 每帧推进。
   *
   * @param moving 玩家这一帧是否有移动输入（按住方向键）
   * @returns `'sit'` 入座边沿、`'stand'` 起身边沿、`null` 无变化
   */
  update(dt: number, x: number, z: number, moving: boolean): SeatEvent;
  /** 立即起身（进殿、截图模式等外部状态切换时用） */
  stand(): void;
}

/** 站稳多久才入座：太短会在路过时误坐，太长则要干等 */
const DWELL_SECONDS = 0.6;

/** 离开座位多远近算「被传送走了」并自动起身 */
const LEAVE_SLACK = 6;

export function createSeatController(spec: SeatSpec): SeatController {
  let seated = false;
  let dwell = 0;

  return {
    spec,
    isSeated: () => seated,

    update(dt, x, z, moving) {
      const dist = Math.hypot(spec.x - x, spec.z - z);

      if (seated) {
        // 有移动输入，或被抓到远处（传送/进殿）：起身
        if (moving || dist > spec.radius + LEAVE_SLACK) {
          seated = false;
          dwell = 0;
          return 'stand';
        }
        return null;
      }

      // 只在圈内、且没有移动输入时累计停留时间
      if (moving || dist > spec.radius) {
        dwell = 0;
        return null;
      }
      dwell += dt;
      if (dwell < DWELL_SECONDS) return null;

      seated = true;
      dwell = 0;
      return 'sit';
    },

    stand() {
      seated = false;
      dwell = 0;
    },
  };
}
