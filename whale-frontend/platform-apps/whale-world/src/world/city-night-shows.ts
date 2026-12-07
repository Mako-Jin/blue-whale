/**
 * 入夜后的四处演出（Phase 5.2 第二十五片，自 city.ts 主循环抽出，纳入类型检查）。
 *
 * <p>城里"天黑之后才活起来"的东西有四处：乐坊戏台（台口灯柱 + 琴音声源）、外城九处
 * 门灯、影戏院幕布、观星台星象。它们各自都有单向的 update，但**调用顺序与提示时机**
 * 是散在主循环里的：先戏台、再门灯、再影戏、再观星，最后才补戏台那条提示——因为
 * 同帧多处开演时，戏台的提示要压在最下面（它是玩家主动坐下才触发的那一类）。</p>
 *
 * <p>四处的「夜」都取同一个系数（{@code gateNightFactor(world.sunDir.y)}）：原来它被
 * 连算三次，一旦有人只改了其中一处的入参，就会出现"幕布亮了但星象没显"这种半亮
 * 状态。这里算一次往下传。</p>
 *
 * <p>另外两条口径：戏台与影戏院的提示只在**第一次亮起**时弹（由各自句柄返回的
 * boolean 决定），而进殿后戏台提示要闭嘴——殿里的坐标在 400 米外，`stageShow` 仍会
 * 因距离为 0 判定"开演"。</p>
 */
import { ct } from './city-terms';

/** 乐坊戏台：按玩家位置判定开演，返回本帧是否刚亮过一半 */
export interface NightShowStage {
  update(dt: number, x: number, z: number): boolean;
}

/** 需要夜色的演出（影戏院 / 观星台） */
export interface NightShowPiece {
  update(dt: number, x: number, z: number, night: number): boolean;
}

/** 外城门灯：只调共享材质，无回执 */
export interface NightShowLamps {
  update(dt: number, x: number, z: number, night: number): void;
}

/** 影戏院幕布（按观察距离决定放不放映） */
export interface NightShowScreen {
  group: { position: { x: number; z: number } };
  update(dt: number, distance: number): void;
}

/** 观星台浑天仪：三环与星点慢转 */
export interface NightShowOrrery {
  update(dt: number): void;
}

/** 戏台声源：距离越近越响，bearing 是相对玩家朝向的方位差 */
export interface NightShowAudio {
  setStageProximity(distance: number, bearing: number): void;
}

export interface CityNightShowsDeps {
  stageShow: NightShowStage;
  gateLamps: NightShowLamps;
  shadowPlay: NightShowPiece;
  observatory: NightShowPiece;
  /** 用 getter：幕布与浑天仪由屏风层晚到注册，建场时还没有 */
  stageScreen: () => NightShowScreen | null;
  orrery: () => NightShowOrrery | null;
  audio: NightShowAudio;
  player: { pos: { x: number; z: number }; yaw: number };
  /** 戏台中心（方位与距离都按它算） */
  stage: { x: number; z: number };
  /** 夜幕系数 0..1：从太阳高度角推，四处共用同一份 */
  nightFactor: () => number;
  indoor: () => boolean;
  toast: (title: string, sub?: string) => void;
}

export interface CityNightShows {
  /** 每帧推进入夜演出（主循环里一行） */
  update(dt: number): void;
}

/**
 * 建入夜演出层。
 *
 * <p>顺序与提示时机见文件头：戏台提示固定排在影戏 / 观星之后，同帧多处开演时
 * 最后一条才留在 toast 里。</p>
 */
export function createCityNightShows(deps: CityNightShowsDeps): CityNightShows {
  const update = (dt: number): void => {
    const x = deps.player.pos.x;
    const z = deps.player.pos.z;
    const night = deps.nightFactor();

    const stageStarted = deps.stageShow.update(dt, x, z);
    // 外城门灯：只按距离调一块共享材质，18 个灯头一张网格；白天不点
    deps.gateLamps.update(dt, x, z, night);
    // 影戏台：走近亮幕、剪影走动；同样只在日落后开演
    if (deps.shadowPlay.update(dt, x, z, night)) {
      deps.toast(ct('影戏开演'), ct('幕布亮了，到长凳前看一会儿'));
    }
    // 观星台：日落后走近，台上星点渐显并随夜缓转
    if (deps.observatory.update(dt, x, z, night)) {
      deps.toast(ct('星象渐显'), ct('夜里登上观星台，抬头看一会儿'));
    }
    if (stageStarted && !deps.indoor()) {
      deps.toast(ct('乐坊开演'), ct('台口灯笼亮了，坐下听一曲'));
    }

    // 琴音声源跟戏台走：越近越响，绕到乐坊殿后自然减弱
    const dx = deps.stage.x - x;
    const dz = deps.stage.z - z;
    deps.audio.setStageProximity(Math.hypot(dx, dz), Math.atan2(dx, dz) - deps.player.yaw);

    /* 影戏院幕布：不进 update 签名，只有这一坊需要距离参数；与乐坊同一处置——
       别为九分之一的需求改所有人的调用签名。 */
    const screen = deps.stageScreen();
    if (screen) {
      const pos = screen.group.position;
      screen.update(dt, Math.hypot(pos.x - x, pos.z - z));
    }
    // 浑天仪：三环与星点慢转，同样只有这一坊需要逐帧
    deps.orrery()?.update(dt);
  };

  return { update };
}
