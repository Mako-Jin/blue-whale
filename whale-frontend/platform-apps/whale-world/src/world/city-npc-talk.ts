/**
 * 按 F 问话（P5.2 第五十二片）：找到最近的城民、推进交谈事件、挑开场白。
 *
 * <p>委托状态机在 {@code quests.ts}，面板在 {@code npcchat.ts}，中间这层只解决三件
 * "不报错、只是别扭"的事：</p>
 *
 * <ol>
 *   <li><b>交谈事件必须先于开场白判定</b>：这一次按 F 很可能刚好把"回来找某人说话"推完，
 *       委托当场从「进行中」变「可交」。若先挑开场白再推进事件，玩家明明已经回来了，
 *       听到的还是那句催问，得再按一次 F 才看到「回禀」。</li>
 *   <li><b>可回禀优先于催问</b>：同一位委托人身上既有一件可交、又有一件还在路上时，
 *       先把交了的那件说出口——否则玩家刚走到跟前，他却继续催另一件，像是没收下。</li>
 *   <li><b>琴师那句彩蛋只在没委托时生效</b>：有委托时开场白必须服务于委托，
 *       不能让一句"曲牌已收进琴谱"把「回禀」顶掉。</li>
 * </ol>
 *
 * <p>另外两条口径：面板不存在时按 F <b>什么也不做、也不弹「四下无人」</b>（页面没挂面板
 * 不是玩家的错）；开场白是写到**人格对象的拷贝**上的，所以同一位城民这次改过的台词
 * 不会留到下一次——{@code npcPersona} 本来就每次新建，拷贝是让本模块不依赖那个细节。</p>
 *
 * <p>不碰 three.js、不碰 DOM：位置、面板、文案、存档读法全部注入，整条链路能在单测里推演。</p>
 */

import { PET_PERSONA } from './npc';
import type { NpcChatPersona } from './npcchat';
import { nearestBy } from './proximity';
import type { XZ } from './proximity';
import type { QuestEvent, QuestState } from './quests';

/**
 * 交谈距离（米，水平面）。
 *
 * <p>站在殿前牌坊下要够得着，但走过街对面不该隔空聊上；口径与走近提示（`city-actors`
 * 的 talk hint）共用，避免"提示亮着却按 F 没反应"。</p>
 */
export const TALK_RANGE = 5.2;

/** 琴师的 NPC id：《平沙落雁》收齐后他的寒暄会换一句 */
export const MUSICIAN_ID = 'musician-yue';

/** 收齐曲牌后琴师的开场白（独立成常量，单测与文案表引用同一个字符串） */
export const MUSICIAN_LINE =
  '曲牌已收进琴谱了。往后夜里开台，主公只管来坐，台前第一位仍是主公的。';

/** 附近没人的提示：标题与副题分开，标题进 toast 的粗体行 */
export const NOBODY_TITLE = '四下无人';
export const NOBODY_HINT = '走近城民再按 F 交谈';

/** NPC 身上本模块要用到的只有一个 id */
export interface NpcIdentity {
  id: string;
}

/** 带位置的可交谈对象（真实是 `npc.ts` 的运行时 NPC） */
export interface TalkNpc<Def extends NpcIdentity = NpcIdentity> {
  def: Def;
  pos: XZ;
}

/** 委托里问话用到的三个字段（`QuestDef` 结构兼容） */
export interface TalkQuest {
  id: string;
  /** 走完了，找他时开口的一句 */
  report: string;
  /** 还在走，他催你的一句 */
  remind: string;
}

/** 委托状态机的最小切片（`QuestSystem` 结构兼容） */
export interface TalkQuests {
  /** 推进「与某人交谈」类目标，返回本帧新达成的事件 */
  talk: (npcId: string) => QuestEvent[];
  /** 这位委托人身上还挂着的委托（可接 / 进行中 / 可交） */
  forGiver: (npcId: string) => readonly TalkQuest[];
  stateOf: (id: string) => QuestState;
}

/** 问话面板的最小切片（`NpcChatHandle` 结构兼容） */
export interface TalkChat {
  open: (persona: NpcChatPersona) => void;
}

export interface TalkDeps<Def extends NpcIdentity> {
  npcs: readonly TalkNpc<Def>[];
  /** 玩家位置：每帧在动，所以取"此刻" */
  playerPos: () => XZ;
  /** 问话面板；页面没给这个元素时为 null */
  chat: TalkChat | null;
  /** 由 NPC 定义造人格（真实是 `npcPersona`，每次返回新对象） */
  persona: (def: Def) => NpcChatPersona;
  quests: TalkQuests;
  /** 把推进事件喂给界面（委托回执 toast / 追踪面板刷新） */
  applyEvents: (events: QuestEvent[]) => void;
  toast: (title: string, sub: string) => void;
  /** 单句文案（语言切换） */
  t: (text: string) => string;
  /** 琴师那首曲牌是否已经收进琴谱 */
  pingshaCollected: () => boolean;
}

export interface TalkAction {
  /** F 键 / 工具栏「问话」：与最近的城民交谈 */
  talkToNearestNpc: () => void;
  /** 与随行的小鲸宝交谈（不需要走近，也不受交谈距离限制） */
  talkToPet: () => void;
}

/**
 * 取距离 `from` 最近且严格小于 `maxDist` 的可交谈对象。
 *
 * <p>口径交给 `proximity.nearestBy`（水平面距离、严格小于、等距取靠前者），
 * 这里只是把 NPC 的位置读法固定成 `.pos`，让走近提示与本模块连"多近算近"都同源。</p>
 */
export function findNearestNpc<T extends { pos: XZ }>(
  list: readonly T[],
  from: XZ,
  maxDist: number = TALK_RANGE,
): T | null {
  return nearestBy(list, from, maxDist, (n) => n.pos);
}

export interface GreetingInput {
  npcId: string;
  quests: Pick<TalkQuests, 'forGiver' | 'stateOf'>;
  /** 曲牌是否已收（只有琴师用得上） */
  pingshaCollected: boolean;
  t: (text: string) => string;
}

/**
 * 挑这一次的开场白；返回 null 表示沿用 NPC 的默认寒暄。
 *
 * <p>顺序是刻意的：可交 → 进行中 → 彩蛋 → 默认。「可交」压过「进行中」，是因为
 * 玩家走回来这一趟的目的就是把事交代了；「彩蛋」排在委托之后，是因为它再有意思
 * 也不该顶掉一句回禀。</p>
 */
export function pickGreeting(input: GreetingInput): string | null {
  const { npcId, quests, pingshaCollected, t } = input;
  const mine = quests.forGiver(npcId);
  const ready = mine.find((q) => quests.stateOf(q.id) === 'ready');
  if (ready) return ready.report;
  const active = mine.find((q) => quests.stateOf(q.id) === 'active');
  if (active) return active.remind;
  if (npcId === MUSICIAN_ID && pingshaCollected) return t(MUSICIAN_LINE);
  return null;
}

/**
 * 装问话动作。
 *
 * @param deps 城民表、玩家位置、面板、人格工厂、委托状态机、回执通道、文案、纪念品读法
 */
export function createTalkAction<Def extends NpcIdentity>(deps: TalkDeps<Def>): TalkAction {
  const { npcs, playerPos, chat, persona, quests, applyEvents, toast, t, pingshaCollected } = deps;

  const talkToNearestNpc = (): void => {
    // 没有面板就什么也别做：这时候弹「四下无人」是在怪玩家，其实是页面没挂面板
    if (!chat) return;
    const npc = findNearestNpc(npcs, playerPos());
    if (!npc) {
      toast(t(NOBODY_TITLE), t(NOBODY_HINT));
      return;
    }
    /* 交谈事件先行：这一次按 F 可能刚好把委托推到「可交」，下一行挑到的开场白
       就该是「回禀」那句。顺序反了，玩家得再按一次 F。 */
    applyEvents(quests.talk(npc.def.id));
    // 拷贝一份再改：这次因委托换掉的台词不该留到下一次
    const next: NpcChatPersona = { ...persona(npc.def) };
    const greeting = pickGreeting({
      npcId: npc.def.id,
      quests,
      pingshaCollected: pingshaCollected(),
      t,
    });
    if (greeting !== null) next.greeting = greeting;
    chat.open(next);
  };

  const talkToPet = (): void => {
    chat?.open(PET_PERSONA);
  };

  return { talkToNearestNpc, talkToPet };
}
