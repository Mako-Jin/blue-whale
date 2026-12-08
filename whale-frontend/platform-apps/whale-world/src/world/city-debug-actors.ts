/**
 * NPC / 导览 / 问话调试探针（P5.2 第四十五片，自 `city.ts` 抽出，纳入类型检查）。
 *
 * <p>七支探针串起"人 → 走过去 → 说话 → 留下的记录"：</p>
 * <ul>
 *   <li>`__bwwNpcs` / `__bwwNpcAt`：NPC 实时坐标（他们是**巡逻的**，e2e 不能写死位置，
 *       必须每次现问；两条探针的字段口径必须一致，所以共用一个 `npcBrief`）；</li>
 *   <li>`__bwwGuide` / `__bwwGuideStops`：导览进度与路线站点表；</li>
 *   <li>`__bwwTalk` / `__bwwAsk` / `__bwwChatLog`：不经 UI 直接打开问话、发一句、读面板里
 *       已经落下的消息（`is-me` 判是谁说的）。</li>
 * </ul>
 *
 * <p><b>不改口径</b>：函数名、参数、返回字段与搬出前逐字一致。</p>
 */

import type { ProbeTarget } from './city-debug-render';

/** NPC 名册项的最小形状：探针只读 `def` 与 `pos` */
export interface NpcLike<Def> {
  def: Def;
  pos: { x: number; z: number };
}

/** 名册定义至少要能报出 id 与名字（其余字段由 `npcPersona` 自己消化） */
export interface NpcIdentity {
  id: string;
  name: string;
}

/** 问话面板句柄（可能还没建好） */
export interface NpcChatLike {
  open(persona: unknown): void;
  ask(text: string): void;
}

export interface GuideStatusLike {
  active: boolean;
  index: number;
  total: number;
  name: string;
  targetX: number;
  targetZ: number;
  done: boolean;
}

/** 对话消息元素：只用得到类型判与文字 */
export interface ChatMessageEl {
  className: string;
  textContent: string | null;
}

export interface ActorProbeDeps<Def extends NpcIdentity> {
  npcs: { list: readonly NpcLike<Def>[] };
  guide: { status: () => GuideStatusLike };
  guideStops: readonly { nodeKey: string; name: string; x: number; z: number }[];
  /** 小鲸宝不是 NPC 名册里的人，走单独入口 */
  talkToPet: () => void;
  npcChat: () => NpcChatLike | null;
  npcPersona: (def: Def) => unknown;
  /** 问话面板根元素（未打开时也存在） */
  chatPanel: () => { querySelectorAll(selector: string): ArrayLike<ChatMessageEl> } | null;
}

/** 消息元素的类名与选择器：与问话面板的画法同源，改这里必须同步改那边 */
const CHAT_MSG_SELECTOR = '#bww-chat-panel .bww-chat-msg';
const CHAT_ME_CLASS = 'is-me';

/** 名册项 → 探针字段。两条探针共用，字段名与小数位必须一致。 */
const npcBrief = (npc: NpcLike<NpcIdentity>) => ({
  id: npc.def.id,
  name: npc.def.name,
  x: Number(npc.pos.x.toFixed(2)),
  z: Number(npc.pos.z.toFixed(2)),
});

export function installActorProbes<Def extends NpcIdentity>(
  target: ProbeTarget,
  deps: ActorProbeDeps<Def>,
): string[] {
  const probes: Record<string, unknown> = {
    /* NPC 坐标：e2e 要"走到韩五身边按 F"，而他是巡逻的，位置不固定 */
    __bwwNpcs: () => deps.npcs.list.map(npcBrief),
    /* 导览：读进度与当前目标（e2e 走完整条路线用） */
    __bwwGuide: () => {
      const status = deps.guide.status();
      return {
        active: status.active,
        index: status.index,
        total: status.total,
        name: status.name,
        targetX: Number(status.targetX.toFixed(2)),
        targetZ: Number(status.targetZ.toFixed(2)),
        done: status.done,
      };
    },
    __bwwGuideStops: () =>
      deps.guideStops.map((stop) => ({
        nodeKey: stop.nodeKey,
        name: stop.name,
        x: stop.x,
        z: stop.z,
      })),
    /* 问话链路：定位到某个 NPC 身旁（真实走 F 键的邻近判定），或直接点名要问谁 */
    __bwwNpcAt: (id: string) => {
      const npc = deps.npcs.list.find((item) => item.def.id === id) ?? null;
      return npc ? npcBrief(npc) : null;
    },
    __bwwTalk: (id: string) => {
      if (id === 'pet-whale') {
        deps.talkToPet();
        return true;
      }
      const npc = deps.npcs.list.find((item) => item.def.id === id);
      if (!npc) {
        return false;
      }
      deps.npcChat()?.open(deps.npcPersona(npc.def));
      return true;
    },
    __bwwAsk: (text: string) => {
      deps.npcChat()?.ask(text);
    },
    __bwwChatLog: () => {
      const panel = deps.chatPanel();
      if (!panel) return [];
      return Array.from(panel.querySelectorAll(CHAT_MSG_SELECTOR)).map((el) => ({
        who: el.className.includes(CHAT_ME_CLASS) ? 'me' : 'npc',
        text: el.textContent ?? '',
      }));
    },
  };

  for (const [name, probe] of Object.entries(probes)) {
    target[name] = probe;
  }
  return Object.keys(probes);
}
