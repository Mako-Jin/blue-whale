/**
 * 城内氛围件的逐帧节拍（Phase 5.2 第二十九片，自 city.ts 主循环抽出，纳入类型检查）。
 *
 * <p>两件"时间一到就该发生"的小事：南御道灯会起灯、驿馆回信到点。都不重，但各自
 * 带一条时间口径：</p>
 *
 * <p><b>灯会只在当晚提示一次。</b>起灯判定每小时都在为真（灯会亮着整个晚上），
 * 若按"亮着就提示"写，玩家会在南御道被同一句 toast 刷屏；天亮收灯后才把开关
 * 复位，第二天入夜再提示一次。中心点与 45 米半径也跟着搬过来——原来写的是
 * `Math.hypot(x, z + 81)`，那个 81 没有名字，改地形时没人知道它在指南御道。</p>
 *
 * <p><b>回信每秒查一次。</b>到期判定要读本地存档、解析 JSON；每帧读等于每帧一次
 * 反序列化。一秒的延迟对"驿马送信"完全够，而且它和面板的 `tick` 同一节拍。</p>
 */
import { ct, ctf } from './city-terms';
import { dueReplies, mailRecipient, markReplied, replyText } from './mail';
import type { SouvenirStorage } from './souvenirs';

/** 南御道灯会中心（世界坐标） */
export const LANTERN_FAIR_CENTER = { x: 0, z: -81 } as const;

/** 灯会提示半径（米）：走进南御道这段就算"看见起灯" */
export const LANTERN_FAIR_RADIUS = 45;

/** 回信轮询间隔（秒） */
export const MAIL_POLL_INTERVAL = 1;

export interface CityAmbientDeps {
  /** 灯会控制器：`setTime` 返回此刻灯会是否亮着 */
  lanternFair: { setTime(time: number): boolean };
  worldTime: () => number;
  player: { pos: { x: number; z: number } };
  /** 本地存档；未启用（隐私模式 / 首次读写失败）时为 null，回信轮询整体跳过 */
  storage: () => SouvenirStorage | null;
  /** 界面语言（回信用中英双份正文） */
  language: () => string;
  toast: (title: string, sub?: string) => void;
}

export interface CityAmbient {
  update(dt: number): void;
}

/**
 * 建氛围件节拍。
 *
 * <p>`seen`（当晚是否提示过）与 `poll`（轮询计时）都留在闭包里：它们唯一的读写者
 * 就是这里的 update，暴露出去只会多两个能被别处改坏的状态。</p>
 */
export function createCityAmbient(deps: CityAmbientDeps): CityAmbient {
  let seen = false;
  let poll = 0;

  const update = (dt: number): void => {
    // 灯会：入夜起灯，走近时当晚只提示一次；天亮收灯后重置
    const fairOn = deps.lanternFair.setTime(deps.worldTime());
    if (!fairOn) {
      seen = false;
    } else if (
      !seen &&
      Math.hypot(
        deps.player.pos.x - LANTERN_FAIR_CENTER.x,
        deps.player.pos.z - LANTERN_FAIR_CENTER.z,
      ) <= LANTERN_FAIR_RADIUS
    ) {
      seen = true;
      deps.toast(ct('灯会起灯'), ct('南御道 · 灯笼次第亮起'));
    }

    const storage = deps.storage();
    if (!storage) return;
    poll += dt;
    if (poll < MAIL_POLL_INTERVAL) return;
    poll = 0;
    for (const letter of dueReplies(storage)) {
      // markReplied 返回 false：这封已被别的标签页回过，或存档写不进去
      if (!markReplied(storage, letter.id)) continue;
      const recipient = mailRecipient(letter.to);
      if (!recipient) continue;
      deps.toast(
        ct('驿信已回'),
        ctf('{name}：{reply}', {
          name: ct(recipient.name),
          reply: replyText(recipient, deps.language() === 'en-US' ? 'en' : 'zh'),
        }),
      );
    }
  };

  return { update };
}
