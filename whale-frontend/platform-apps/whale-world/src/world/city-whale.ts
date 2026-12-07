/**
 * 小鲸宝的逐帧行为（Phase 5.2 第二十八片，自 city.ts 主循环抽出，纳入类型检查）。
 *
 * <p>它干两件事：跟着玩家（导览时改成带路），以及隔一阵说句话。看着像纯装饰，
 * 但有三条口径是调出来的，挪动时最容易丢：</p>
 *
 * <p><b>一、导览时"领着走"而不是"跟着走"。</b>先飞到该站等，玩家到了再讲解、
 * 再走下一站；讲解词由 guide 给，鲸宝只负责把 signal 播出去。此时不闲聊——闲聊
 * 会把讲解词顶掉。</p>
 *
 * <p><b>二、第一人称里要隐身。</b>跟随点在角色肩侧，一颗蓝色大球占掉半个屏幕；
 * 但导览时它飞到前面带路，那时要留着——"跟着鲸宝走"总得有个参照物。</p>
 *
 * <p><b>三、闲聊有 0.7 的概率门槛。</b>每轮都说话会变成复读机；静音的那 30%
 * 让"它有自己的事在忙"这件事成立。计时器与概率都留在这里，随机源注入，
 * 单测才能复现。</p>
 */
import type { GuideHandle, GuideTick } from './guide';
import type { CameraMode } from './orbit';
import { ct } from './city-terms';
import { terrainHeight } from './terrain';
import {
  WHALE_GUIDE_HEIGHT,
  whaleChatDelay,
  whaleFacingYaw,
  whaleFollowTarget,
  whaleIdlePose,
  whaleStepToward,
} from './whale-pet';

/** 进城后第一次闲聊的等待（秒）：太早会盖住开场 toast */
export const WHALE_FIRST_CHAT_GAP = 6;

/** 闲聊台词（原文中文，播放时按当前语言现译） */
export const WHALE_LINES = [
  '主公，皇城里的「数枢殿」今日灯火通明。',
  '户部那边账目已平，要不要去看看？',
  '我闻到河风了……城北的水面在发光呢。',
  '这里的四季，是我游过最好的风景。',
  '跨过传送门就能到别的宫殿，我帮你看着风向。',
  '若是找不到路，跟着我背上的光就行。',
  '城外的山，冬天会披上一层白。',
  '主公，走累了就在石阶上坐一会儿吧。',
];

/** 闲聊命中率：余下的 30% 让它安静一会儿 */
export const WHALE_CHAT_CHANCE = 0.7;

/** 小鲸宝本体（THREE.Group 的结构子集） */
export interface WhaleBody {
  position: { x: number; y: number; z: number; set(x: number, y: number, z: number): unknown };
  rotation: { x: number; y: number; z: number };
  visible: boolean;
}

export interface CityWhaleDeps {
  guide: GuideHandle;
  whaleSay: (text: string) => void;
  /** 讲完一站要刷新导览 HUD（进度条） */
  renderGuideHud: () => void;
  toast: (title: string, sub?: string) => void;
  player: { pos: { x: number; y: number; z: number }; yaw: number };
  whale: WhaleBody;
  tail: { rotation: { x: number } };
  viewMode: () => CameraMode;
  /** 世界时间（秒）：浮动与摆尾是时间的纯函数 */
  time: () => number;
  /** 随机源（注入以便单测复现） */
  random: () => number;
}

export interface CityWhale {
  update(dt: number): void;
}

/**
 * 建小鲸宝行为层。
 *
 * <p>台词与计时器都在闭包里：台词表是常量，计时器只被这里读写。</p>
 */
export function createCityWhale(deps: CityWhaleDeps): CityWhale {
  let chatTimer = WHALE_FIRST_CHAT_GAP;

  const update = (dt: number): void => {
    const { whale, player } = deps;
    const idle = whaleIdlePose(deps.time());
    const guiding = deps.guide.isActive();

    // 导览时鲸鱼不再是"跟着玩家"，而是"领着玩家"：先飞到该站等，主公到了再讲解、再走下一站
    let tick: GuideTick | null = null;
    if (guiding) {
      tick = deps.guide.update(
        player.pos.x,
        player.pos.z,
        whale.position.x,
        whale.position.z,
      );
      if (tick.signal) {
        deps.whaleSay(tick.signal.stop.line);
        deps.renderGuideHud();
        if (tick.signal.kind === 'done') {
          deps.toast(ct('导览结束'), ct('八方宫署走完，往后主公自己认路'));
        }
      }
    }

    /* 跟随/领路的取位与转身见 whale-pet.ts：偏移随玩家朝向旋转、导览时
       直接飞向该站、转身按最短弧且比玩家慢（笨重感）。 */
    const stop = guiding && tick?.target ? tick.target : null;
    const guideTarget = stop
      ? { x: stop.x, y: terrainHeight(stop.x, stop.z) + WHALE_GUIDE_HEIGHT, z: stop.z }
      : null;
    const target = whaleFollowTarget(player.pos, player.yaw, guideTarget, idle.bob);
    const next = whaleStepToward(whale.position, target, dt);
    whale.position.set(next.x, next.y, next.z);

    // 朝向：领路时朝目标飞，平时的朝向仍看着主公
    whale.rotation.y = whaleFacingYaw(
      whale.rotation.y,
      whale.position,
      guideTarget ?? player.pos,
      dt,
    );

    whale.rotation.z = idle.roll;
    whale.rotation.x = idle.pitch;
    deps.tail.rotation.x = idle.tail;

    /* 第一人称里鲸宝会糊在眼前：它的跟随点就在角色肩侧，一颗蓝色大球占掉半个屏幕。
       导览时它飞到前面带路，那时留着——"跟着鲸宝走"总得有个参照物。 */
    whale.visible = deps.viewMode() === 'third' || guiding;

    // 定时说话：导览中闭嘴，否则闲聊会把讲解词顶掉
    if (guiding) {
      return;
    }
    chatTimer -= dt;
    if (chatTimer <= 0) {
      chatTimer = whaleChatDelay(deps.random());
      if (deps.random() < WHALE_CHAT_CHANCE) {
        deps.whaleSay(ct(WHALE_LINES[Math.floor(deps.random() * WHALE_LINES.length)]));
      }
    }
  };

  return { update };
}
