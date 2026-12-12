/**
 * 世界总状态 / 喊话 / 声景调试探针（P5.2 第四十六片，自 `city.ts` 抽出，纳入类型检查）。
 *
 * <p>五支探针是**所有 e2e 的入口探针**，也是最后搬出 `city.ts` 的一块：</p>
 * <ul>
 *   <li>`__bwwDebug`：玩家位姿、NPC 与联机人数、形象档案、大脑档位与原因、问话面板、
 *       联机模式、殿内剔除状态。几乎每个 `e2e/tools/*.mjs` 第一个调的就是它，
 *       所以字段名一个都不能动；</li>
 *   <li>`__bwwSay` / `__bwwSpeeches`：不经 UI 直接喊一句，以及读屏幕上已经落下的气泡；</li>
 *   <li>`__bwwAudio` / `__bwwSound`：e2e 无法"听"，只能读解锁 / 静音 / 脚下地面 / 乐坊增益。</li>
 * </ul>
 *
 * <p><b>不改口径</b>：函数名、参数、返回字段与搬出前逐字一致。</p>
 */

import type { ProbeTarget } from './city-debug-render';

export interface WorldDebugDeps {
  player: { pos: { x: number; z: number }; yaw: number };
  npcCount: () => number;
  peerCount: () => number;
  /** 形象档案（探针只读，所以给一份拷贝出去；字段由形象模块自己定义，这里不重复声明） */
  profile: () => object;
  /** 对话大脑：当前档位（local / ai）与降级原因 */
  brainMode: () => string;
  brainReason: () => string | null;
  /** 问话面板：是否打开、当前人设 id */
  chat: () => { open: boolean; persona: string | null };
  /** 联机模式（solo / ws） */
  onlineMode: () => string;
  /** 殿内城市侧剔除的当前状态 */
  renderScopeReport: () => unknown;
  say: (text: string) => unknown;
  /** 气泡根元素（读已渲染的喊话） */
  speechRoot: () => {
    querySelectorAll(selector: string): ArrayLike<{ textContent: string | null }>;
  };
  audio: { isReady(): boolean; isMuted(): boolean; stageGain(): number };
  /** 脚下是什么地面（石板 / 草地 / 木台…），决定脚步声 */
  groundAt: (x: number, z: number) => string;
  toggleSound: () => unknown;
}

/** 气泡选择器：与喊话层的画法同源，改那里必须同步改这里 */
const SPEECH_SELECTOR = '#bww-speech .bww-speech';

export function installWorldProbes(target: ProbeTarget, deps: WorldDebugDeps): string[] {
  const probes: Record<string, unknown> = {
    __bwwDebug: () => {
      const chat = deps.chat();
      return {
        x: Number(deps.player.pos.x.toFixed(2)),
        z: Number(deps.player.pos.z.toFixed(2)),
        yaw: Number(deps.player.yaw.toFixed(2)),
        npcs: deps.npcCount(),
        peers: deps.peerCount(),
        profile: { ...deps.profile() },
        brainMode: deps.brainMode(),
        brainReason: deps.brainReason(),
        chat: { open: chat.open, persona: chat.persona },
        online: deps.onlineMode(),
        /* 殿内剔除状态：e2e 断言"进殿隐去城市侧、出殿恢复"用 */
        renderScope: deps.renderScopeReport(),
      };
    },
    /* 喊话：不经过 UI 直接发一句（验证通道） */
    __bwwSay: (text: string) => deps.say(text),
    /* 读当前屏幕上的气泡：验证"说了真的画出来" */
    __bwwSpeeches: () =>
      Array.from(deps.speechRoot().querySelectorAll(SPEECH_SELECTOR)).map(
        (el) => el.textContent ?? '',
      ),
    /* 声景：e2e 无法"听"，只能读状态（是否解锁、是否静音）与脚下地面判定 */
    __bwwAudio: () => ({
      ready: deps.audio.isReady(),
      muted: deps.audio.isMuted(),
      ground: deps.groundAt(deps.player.pos.x, deps.player.pos.z),
      /* 乐坊琴音目标增益：走到乐坊跟前 > 0，走远归 0（e2e 无法听，只能读状态） */
      stageGain: deps.audio.stageGain(),
    }),
    __bwwSound: () => deps.toggleSound(),
  };

  for (const [name, probe] of Object.entries(probes)) {
    target[name] = probe;
  }
  return Object.keys(probes);
}
