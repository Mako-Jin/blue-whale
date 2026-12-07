/**
 * 传送门的「落地」编排（Phase 5.2 第二十四片，自 city.ts 抽出，纳入类型检查）。
 *
 * <p>门的数据与光环装配在 `city-portals.ts`，面板开合在 `city-portal-ui.ts`；这里只管
 * 点下去之后那一段：遮罩变黑 → 摆玩家 / 镜头 / 鲸宝 → 弹回执 → 遮罩变回。原来这 30 行
 * 埋在 `city.ts` 的闭包里，落点公式（宫殿门沿正面退 6.5 米、主门落在南侧 7 米）和
 * 镜头参数（dist 13 / pitch 0.55）都没法单独验，改错只会表现为"传送完站在墙里"。</p>
 *
 * <p>时间上必须两拍：先黑屏再落位。落位是瞬移，若和遮罩同步发生，画面会在半路露出
 * 新位置的半个场景；反过来只黑不落，遮罩退去时人还在原地，看起来像点了没反应。</p>
 */
import { FADE_MS } from './hall-transition';
import { faceCenter } from './palace';
import { ctf } from './city-terms';

/** 宫殿门落点到门柱的距离（米）：沿宫殿正面退出去，站在台阶前 */
export const TELEPORT_OUT = 6.5;

/** 主门（数枢殿）落点到门的距离（米）：落在门南侧御道上，面朝北进城 */
export const MAIN_TELEPORT_OUT = 7;

/** 传送后的镜头：退到 13 米、俯角 0.55，落地第一眼能看到宫门全貌 */
export const TELEPORT_CAM = { dist: 13, pitch: 0.55 } as const;

/**
 * 小鲸宝的落位偏移（相对玩家）。
 *
 * <p>抬到 4 米再偏右后 4 / 3 米：传送后它从空中游回玩家肩侧，比直接贴脸少一次
 * 突然出现。</p>
 */
export const WHALE_DROP = { x: 4, y: 4, z: 3 } as const;

/** 传送所需的最小门条目（`PortalEntry` 可直接传） */
export interface TeleportPortal {
  x: number;
  z: number;
  nodeKey: string;
  name: string;
  sub: string;
  /** 宫殿门带朝向；主门没有 palace，落在门南侧 */
  palace?: { yaw: number } | null;
}

/**
 * 落点与朝向（纯函数，有单测）。
 *
 * <p>朝向按"面朝宫殿/面朝北"直接给死，不走 `faceCenter` 的近似：宫殿门用
 * {@link faceCenter} 是历史口径（宫门可能不在宫殿正南），主门固定 π（朝北进皇城）。</p>
 */
export function teleportPose(portal: TeleportPortal): { x: number; z: number; yaw: number } {
  if (portal.palace) {
    return {
      x: portal.x + Math.sin(portal.palace.yaw) * TELEPORT_OUT,
      z: portal.z + Math.cos(portal.palace.yaw) * TELEPORT_OUT,
      yaw: faceCenter(portal.x, portal.z),
    };
  }
  return { x: portal.x, z: portal.z + MAIN_TELEPORT_OUT, yaw: Math.PI };
}

export interface CityTeleportDeps {
  /** 遮罩层：只改 opacity，不碰 DOM 结构 */
  fadeEl: { style: { opacity: string } };
  player: {
    pos: { set(x: number, y: number, z: number): unknown };
    yaw: number;
    speed: number;
  };
  cam: { yaw: number; dist: number; pitch: number };
  whale: { position: { set(x: number, y: number, z: number): unknown } };
  /** 传送前先收面板：否则落位后旧面板还开着，像传送没生效 */
  closePanel: () => void;
  portalSound: () => void;
  toast: (title: string, sub?: string) => void;
  /** 门名的本地化解析（殿名跟当前语言走） */
  nameOf: (nodeKey: string, fallback: string) => string;
  subOf: (nodeKey: string, fallback: string) => string;
}

export interface CityTeleport {
  /** 遮罩期间为真：这段时间不接 Enter、也不接第二次传送 */
  active(): boolean;
  teleport(portal: TeleportPortal): void;
}

/**
 * 建传送编排。
 *
 * <p>`active()` 暴露出去是给「入殿门槛」用的：传送途中按 Enter 会把两套遮罩节拍
 * 叠在一起，回来时落点就错位了。</p>
 */
export function createCityTeleport(deps: CityTeleportDeps): CityTeleport {
  let teleporting = false;

  const teleport = (portal: TeleportPortal): void => {
    if (teleporting) return;
    teleporting = true;
    deps.closePanel();
    deps.fadeEl.style.opacity = '1';
    deps.portalSound();
    setTimeout(() => {
      const pose = teleportPose(portal);
      deps.player.pos.set(pose.x, 0, pose.z);
      deps.player.yaw = pose.yaw;
      deps.player.speed = 0;
      deps.cam.yaw = pose.yaw + Math.PI;
      deps.cam.dist = TELEPORT_CAM.dist;
      deps.cam.pitch = TELEPORT_CAM.pitch;
      deps.whale.position.set(
        pose.x + WHALE_DROP.x,
        WHALE_DROP.y,
        pose.z + WHALE_DROP.z,
      );
      deps.toast(
        ctf('已传送至 · {name}', { name: deps.nameOf(portal.nodeKey, portal.name) }),
        deps.subOf(portal.nodeKey, portal.sub),
      );
      deps.fadeEl.style.opacity = '0';
      /* 淡入与"解除锁"共用同一个 FADE_MS：遮罩退干净的同一刻才允许下一次传送，
         否则连点两下会在黑色里落两次位。 */
      setTimeout(() => {
        teleporting = false;
      }, FADE_MS);
    }, FADE_MS);
  };

  return { active: () => teleporting, teleport };
}
