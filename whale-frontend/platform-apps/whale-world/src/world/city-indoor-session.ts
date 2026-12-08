/**
 * 殿内会话（Phase 5.2 第八片）。
 *
 * <p>进出殿是 400 米的瞬移：遮罩只黑 420ms，遮罩背后换的是另一套世界
 * （室内厅堂、室内碰撞、被搬进来的屏风）。这一片把<b>进出殿的编排</b>从
 * `city.ts` 接走——门禁判定、记落脚点、摆位姿、搬屏风、显隐小鲸宝、
 * 抬遮罩，以及灯架 / 香炉的开关状态；入殿提示、委托事件与城印仍由调用方
 * 在 {@link IndoorSessionOptions.onEntered} 里做。</p>
 *
 * <p>只认坐标的纯判定（门开合、出殿门线、家具接近）在本文件后半段，
 * 与本片共用同一批数值口径。</p>
 */

import {
  FADE_MS,
  canEnterHall,
  canExitHall,
  hallSpawnPose,
  rememberHallReturn,
  restoreHallPose,
  type CamPose,
  type HallReturnPose,
} from './hall-transition';
import { doorOpenAmount } from './interior';
import { createEnterTiming, type HallEnterTiming } from './hall-enter-timing';
import type { ScreenHandle } from './screen';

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

/** 一殿的入殿身份（名称与副题由调用方按当前语言解析好） */
export interface IndoorEntry {
  nodeKey: string;
  /** 殿名（已按当前语言解析） */
  name: string;
  /** 副题（已按当前语言解析） */
  sub: string;
  /** 殿顶色调：殿内匾额取同一色 */
  accent: number;
}

/** 进出殿需要触碰的世界对象（都按「读写一处」列出，便于替身测试） */
export interface IndoorSessionOptions {
  interior: {
    present: (spec: { nodeKey: string; name: string; sub: string; accent: number }) => void;
    group: { visible: boolean };
    spawn: () => { x: number; z: number; yaw: number };
  };
  player: {
    pos: { x: number; y: number; z: number; set: (x: number, y: number, z: number) => void };
    yaw: number;
    speed: number;
  };
  cam: CamPose;
  /** 过场遮罩（只写 opacity） */
  fadeEl: { style: { opacity: string } };
  audio: { portal: () => void };
  screens: { isControlling: () => boolean; exit: () => void };
  /** 按殿挑出该殿那块屏风；厢房等无内页入口返回 null */
  screenFor: (entry: IndoorEntry) => ScreenHandle | null;
  /** 关掉可能压在世界上的浮层（传送门面板 / 角色面板 / 问话 / 自动寻路） */
  dismissOverlays: () => void;
  /** 进出殿后把相机直接摆到应有位置：遮罩只黑 420ms，不能 lerp */
  snapCamera: () => void;
  /** 小鲸宝是「城里头顶那条鲸」，跟到殿内会穿墙 */
  setWhaleVisible: (visible: boolean) => void;
  /** 殿内样式钩子（雨雪粒子、提示等按 body class 走） */
  setIndoorClass: (on: boolean) => void;
  /** 出殿落点的高度：殿外地面不平，不能一律归零 */
  groundHeight: (x: number, z: number) => number;
  /** 传送中不接 Enter：传送与进殿共用同一层遮罩 */
  teleporting: () => boolean;
  /** 屏风落点（相对厅驻地） */
  screenAnchor: { x: number; y: number; z: number };
  /** 厅在世界里的驻地（悬在城池上空 400 米） */
  origin: { x: number; y: number; z: number };
  /** 落座与搬屏风完成后的回调（入殿提示、委托事件、城印） */
  onEntered: (entry: IndoorEntry, hasScreen: boolean) => void;
}

/** 被搬进殿内的那面屏风与原位（出殿要搬回去，含朝向） */
interface MovedScreen {
  handle: ScreenHandle;
  pos: [number, number, number];
  facing: number;
}

export interface IndoorSessionHandle {
  active: () => boolean;
  busy: () => boolean;
  nodeKey: () => string | null;
  /** 殿内灯是否亮着：进殿默认亮，可在灯架前按 E 拨暗 */
  lightsOn: () => boolean;
  /** 殿内香是否点着：进殿默认未点，可在香炉前按 E 添香 */
  incenseOn: () => boolean;
  /** 被搬进殿内的屏风（探针用）；未进殿为 null */
  screen: () => ScreenHandle | null;
  /**
   * 最近一次**走完**的进殿分段计时（`fadeMs` 是遮罩、`workMs` 才是真活）。
   *
   * <p>拆开是为了不再把「遮罩 420ms」当成「进殿还慢」：只调门线不看成分，
   * 慢机器上必然假红，而真有机会省的只有 `presentMs`。</p>
   */
  timing: () => HallEnterTiming | null;
  enter: (entry: IndoorEntry) => void;
  exit: () => void;
  /** 拨灯：只翻状态并返回新值，渲染与提示仍由调用方做 */
  toggleLights: () => boolean;
  /** 点香：只翻状态并返回新值 */
  toggleIncense: () => boolean;
}

/**
 * 进出殿编排。
 *
 * <p>屏风是<b>搬</b>进来的：同一面屏风、同一份页面与鉴权，只是换了个立处；
 * 出殿按进殿前记下的坐标搬回去，玩家看到的就是「刚才那块屏风还在原处」。</p>
 */
export function createIndoorSession(options: IndoorSessionOptions): IndoorSessionHandle {
  const {
    interior,
    player,
    cam,
    fadeEl,
    audio,
    screens,
    screenFor,
    dismissOverlays,
    snapCamera,
    setWhaleVisible,
    setIndoorClass,
    groundHeight,
    teleporting,
    screenAnchor,
    origin,
    onEntered,
  } = options;

  let active = false;
  let busy = false;
  let lightsOn = true;
  let incenseOn = false;
  let nodeKey: string | null = null;
  let returnPose: HallReturnPose | null = null;
  let movedScreen: MovedScreen | null = null;
  /* 分段计时：遮罩一拍、换世界一拍各自成账（见 hall-enter-timing.ts 的口径图） */
  const enterTiming = createEnterTiming();

  function enter(entry: IndoorEntry): void {
    if (
      !canEnterHall({
        active,
        busy,
        teleporting: teleporting(),
        screenControlling: screens.isControlling(),
      })
    ) {
      return;
    }
    busy = true;
    enterTiming.begin(entry.nodeKey);
    dismissOverlays();

    returnPose = rememberHallReturn(player, cam);
    const screen = screenFor(entry);

    fadeEl.style.opacity = '1';
    audio.portal();
    setTimeout(() => {
      enterTiming.mark('fade');
      active = true;
      nodeKey = entry.nodeKey;

      /* 匾额按当前语言重画；色调取该殿屋顶色（殿外殿内是同一座殿，不该判若两处） */
      interior.present({
        nodeKey: entry.nodeKey,
        name: entry.name,
        sub: entry.sub,
        accent: entry.accent,
      });
      interior.group.visible = true;
      enterTiming.mark('present');

      // 新殿新气象：灯默认拨亮、香默认未点（present 里也会复位一次）
      lightsOn = true;
      incenseOn = false;
      const pose = hallSpawnPose(interior.spawn(), origin.y);
      player.pos.set(pose.player.x, pose.player.y, pose.player.z);
      player.yaw = pose.player.yaw;
      player.speed = 0;
      Object.assign(cam, pose.cam);

      if (screen) {
        const c = screen.center();
        movedScreen = { handle: screen, pos: [c.x, c.y, c.z], facing: screen.facing() };
        screen.move(
          [origin.x + screenAnchor.x, origin.y + screenAnchor.y, origin.z + screenAnchor.z],
          0,
        );
      }
      enterTiming.mark('screen');

      /* 小鲸宝是「城里头顶那条鲸」，跟着进殿会穿墙；天象粒子（雨雪）也会跟着相机
         在室内生成。两者都只在城内有意义，进殿先隐掉。 */
      setWhaleVisible(false);
      setIndoorClass(true);
      /* 类一生效玩家就看见殿内了——这之后的 snapCamera / onEntered 都算在遮罩落下那一拍里 */
      enterTiming.mark('class');
      snapCamera();
      onEntered(entry, Boolean(screen));
      fadeEl.style.opacity = '0';
      setTimeout(() => {
        busy = false;
      }, FADE_MS);
    }, FADE_MS);
  }

  function exit(): void {
    if (!canExitHall({ active, busy })) {
      return;
    }
    busy = true;
    /* 若正贴脸看屏风，先退回厅内，否则出殿后屏风还挂在平面化层上 */
    if (screens.isControlling()) {
      screens.exit();
    }
    fadeEl.style.opacity = '1';
    audio.portal();
    setTimeout(() => {
      active = false;
      nodeKey = null;
      interior.group.visible = false;

      if (returnPose) {
        const pose = restoreHallPose(returnPose, groundHeight(returnPose.x, returnPose.z));
        player.pos.set(pose.player.x, pose.player.y, pose.player.z);
        player.yaw = pose.player.yaw;
        Object.assign(cam, pose.cam);
        returnPose = null;
      }

      if (movedScreen) {
        movedScreen.handle.move(movedScreen.pos, movedScreen.facing);
        movedScreen = null;
      }

      setWhaleVisible(true);
      setIndoorClass(false);
      snapCamera();
      fadeEl.style.opacity = '0';
      setTimeout(() => {
        busy = false;
      }, FADE_MS);
    }, FADE_MS);
  }

  return {
    active: () => active,
    busy: () => busy,
    nodeKey: () => nodeKey,
    lightsOn: () => lightsOn,
    incenseOn: () => incenseOn,
    screen: () => movedScreen?.handle ?? null,
    timing: () => enterTiming.last(),
    enter,
    exit,
    toggleLights: () => {
      lightsOn = !lightsOn;
      return lightsOn;
    },
    toggleIncense: () => {
      incenseOn = !incenseOn;
      return incenseOn;
    },
  };
}
