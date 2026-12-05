/**
 * 委托视图模型（自 city.ts 抽出，纳入类型检查）。
 *
 * <p>面板与追踪 HUD 只负责画，能不能接、能不能交全由委托状态机说了算。
 * 这里把「状态 → 卡片 / 行」的映射抽成纯函数，DOM 仍在调用方写：
 * 三类状态（可接 / 进行中 / 可回禀）的文案与计数口径一变，单测立刻报。</p>
 *
 * <p>注意 {@code actionId} 与 {@code actionLabel} 必须分开：文案随语言变
 * （Accept / 接下此事），协议不能变——拿显示文案当动作标识，切一次语言
 * 按钮就点不动了。</p>
 */
import { ct, ctf } from './city-terms';

export interface QuestStepView {
  label: string;
  x: number;
  z: number;
}

export interface QuestActiveView {
  quest: { id: string; title: string; giver: string };
  nextStep: QuestStepView | null;
  done: number;
  total: number;
}

export interface QuestDefLike {
  id: string;
  title: string;
  offer: string;
  report: string;
  steps: Array<{ label: string }>;
}

export type QuestState = 'available' | 'active' | 'ready';

/** 委托状态机的只读视图（city 侧由 Quest 实例满足）。 */
export interface QuestSource {
  active(): QuestActiveView[];
  forGiver(npcId: string): QuestDefLike[];
  stateOf(id: string): QuestState | string;
}

export interface QuestCard {
  id: string;
  title: string;
  state: 'offer' | 'ready' | 'active';
  text: string;
  actionLabel?: string;
  actionId?: 'accept' | 'report';
  done?: number;
  total?: number;
}

/** 追踪 HUD 的一行（DOM 由调用方按 id 建）。 */
export interface QuestHudRow {
  id: string;
  title: string;
  goal: string;
  done: number;
  total: number;
  /** 已走完全部步骤、只等回禀 */
  ready: boolean;
}

/**
 * 追踪 HUD 的行模型。
 *
 * <p>没有下一步时目标改为「回去向委托人复命」——此时玩家要的是人在哪儿，
 * 不是还有几步。</p>
 */
export function questHudRows(src: QuestSource): QuestHudRow[] {
  return src.active().map((item) => ({
    id: item.quest.id,
    title: ct(item.quest.title),
    goal: item.nextStep ? ct(item.nextStep.label) : ct('回去向委托人复命'),
    done: item.done,
    total: item.total,
    ready: !item.nextStep,
  }));
}

/** 交给问话面板的委托卡（面板只画，不做判断）。 */
export function questCards(src: QuestSource, npcId: string): QuestCard[] {
  const list = src.active();
  return src.forGiver(npcId).map((def) => {
    const state = src.stateOf(def.id);
    const view = list.find((v) => v.quest.id === def.id);
    if (state === 'available') {
      return {
        id: def.id,
        title: ct(def.title),
        state: 'offer',
        text: ct(def.offer),
        actionLabel: ct('接下此事'),
        actionId: 'accept',
      };
    }
    if (state === 'ready') {
      return {
        id: def.id,
        title: ct(def.title),
        state: 'ready',
        text: ct(def.report),
        actionLabel: ct('回禀'),
        actionId: 'report',
        done: view ? view.done : def.steps.length,
        total: def.steps.length,
      };
    }
    const next =
      view && view.nextStep ? ctf('还差：{label}', { label: ct(view.nextStep.label) }) : '';
    return {
      id: def.id,
      title: ct(def.title),
      state: 'active',
      text: next,
      done: view ? view.done : 0,
      total: def.steps.length,
    };
  });
}

/**
 * 追踪行的距离文案。
 *
 * <p>可交时不再报「还差多少米」，改报「委托人多少米外」——那句话已经没意义了。
 * 距离每秒重算四遍，所以走 ctf 直接换模板 + 填数，不往词表里再登记一条带数字的句子。</p>
 */
export function questRowHint(hasStep: boolean, distMeters: number): string {
  const dist = Math.round(distMeters);
  return hasStep ? ctf('还差 {dist} 米', { dist }) : ctf('委托人 {dist} 米外', { dist });
}
