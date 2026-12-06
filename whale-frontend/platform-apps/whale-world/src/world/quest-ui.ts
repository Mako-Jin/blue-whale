/**
 * 城民委托的界面层（自 city.ts 抽出，纳入类型检查）。
 *
 * <p>委托状态机自己管存档（见 quests.ts），这里只管三件事：把玩家位置喂进去、
 * 把 NPC 头顶标记画对、把右侧追踪面板刷新。三者的刷新时机必须一致——
 * 接取/交付后如果只刷了面板没刷标记，玩家会看到一个「已接但头上还是 !」的城。</p>
 *
 * <p>头顶标记的优先级是固定的：可交（`?`）> 可接（`!`）> 进行中（`·`）。
 * 一个 NPC 同时挂多件事时只画最高的那个——标记不带数字，远处也要一眼认得出。</p>
 */
import { ct, ctf } from './city-terms';
import type { QuestEvent, QuestSystem, QuestView } from './quests';
import { questCards, questHudRows, questRowHint } from './quest-view';
import type { QuestCard } from './quest-view';

/** 委托面板里用到的最少 NPC 字段（NPC 实体结构比这宽，只取需要的） */
export interface QuestGiver {
  def: { id: string; name: string };
  pos: { x: number; z: number };
}

/** 问话面板需要的最小能力（未创建/已卸载时为 null） */
export interface QuestChatPort {
  refreshQuests(): void;
  say(text: string): void;
}

export interface QuestUiDeps {
  quests: QuestSystem;
  npcs: { list: ReadonlyArray<QuestGiver> };
  /** NPC 名牌元素（key = npc.def.id） */
  labels: ReadonlyMap<string, HTMLElement>;
  /** 右侧追踪面板容器（页面里可能没有） */
  hud: HTMLElement | null;
  /** 玩家位置（每帧喂给状态机） */
  playerPos: () => { x: number; z: number };
  toast: (title: string, sub?: string) => void;
  /** 小鲸宝说话 */
  whaleSay: (text: string) => void;
  /** 问话面板是晚于本模块创建的，取句柄必须走 getter */
  getNpcChat: () => QuestChatPort | null;
}

/** 头顶委托标记：`!` 可接 · `?` 可交 · `·` 进行中 */
export interface QuestBadge {
  mark: string;
  kind: 'ready' | 'offer' | 'active';
}

/**
 * 一个委托人身上「画哪个标记」：可交 > 可接 > 进行中，都没有则不画。
 *
 * @param states 该委托人身上所有委托的当前状态
 */
export function questBadgeOf(states: readonly string[]): QuestBadge | null {
  if (states.includes('ready')) return { mark: '?', kind: 'ready' };
  if (states.includes('available')) return { mark: '!', kind: 'offer' };
  if (states.includes('active')) return { mark: '·', kind: 'active' };
  return null;
}

export interface QuestUi {
  /** 重画笔头上标记（语言切换 / 状态变化后） */
  paintMarks(): void;
  /** 重建右侧追踪面板 */
  renderHud(): void;
  /** 标记 + 面板 + 问话面板里的卡片一起刷新 */
  sync(): void;
  /** 交给问话面板的委托卡（面板只画，不做判断） */
  cardsFor(npcId: string): QuestCard[];
  /** 面板上的接取 / 回禀 */
  handleAction(npcId: string, questId: string, action: string): void;
  /** 外部事件（进殿 / 开屏 / 交谈）达成后：弹回执并刷新标记与面板 */
  applyEvents(events: QuestEvent[]): void;
  /** 每帧推进：喂位置、回执、刷新 */
  update(dt: number): void;
}

export function createQuestUi(deps: QuestUiDeps): QuestUi {
  const { quests, npcs, labels, hud, playerPos, toast, whaleSay, getNpcChat } = deps;
  /** questId -> 这一行的距离元素，每帧只改 textContent，不重建 DOM */
  const rows = new Map<string, { el: HTMLElement; item: QuestView }>();
  /** 距离刷新节流：每帧改 DOM 文字没有意义，4Hz 足够读 */
  let distTimer = 0;

  function paintMarks(): void {
    for (const n of npcs.list) {
      const el = labels.get(n.def.id);
      if (!el) {
        continue;
      }
      const mine = quests.forGiver(n.def.id);
      const badgeSpec = questBadgeOf(mine.map((q) => quests.stateOf(q.id)));
      let badge = el.querySelector<HTMLElement>('.bww-nlabel-quest');
      if (!badgeSpec) {
        badge?.remove();
        delete el.dataset.quest;
        continue;
      }
      if (!badge) {
        badge = document.createElement('div');
        badge.className = 'bww-nlabel-quest';
        el.appendChild(badge);
      }
      badge.textContent = badgeSpec.mark;
      el.dataset.quest = badgeSpec.kind;
    }
  }

  function renderHud(): void {
    if (!hud) {
      return;
    }
    rows.clear();
    const list = quests.active();
    const viewRows = questHudRows(quests);
    if (viewRows.length === 0) {
      hud.innerHTML = '';
      hud.classList.remove('bww-show');
      return;
    }
    hud.innerHTML = viewRows
      .map(
        (
          row,
        ) => `<div class="bww-quest-row${row.ready ? ' is-ready' : ''}" data-quest-row="${row.id}">
        <div class="bww-quest-row-top"><b>${row.title}</b><i>${row.done}/${row.total}</i></div>
        <div class="bww-quest-row-goal">${row.goal}</div>
        <div class="bww-quest-row-dist" data-quest-dist="${row.id}">—</div>
      </div>`,
      )
      .join('');
    hud.classList.add('bww-show');
    for (const item of list) {
      const el = hud.querySelector<HTMLElement>(`[data-quest-dist="${item.quest.id}"]`);
      if (el) {
        rows.set(item.quest.id, { el, item });
      }
    }
  }

  function updateHud(dt: number): void {
    if (rows.size === 0) {
      return;
    }
    distTimer -= dt;
    if (distTimer > 0) {
      return;
    }
    distTimer = 0.25;
    const pos = playerPos();
    for (const row of rows.values()) {
      const step = row.item.nextStep;
      // 可交时目标不再是地点，而是"人在哪儿"——所以改报委托人距离
      let tx = 0;
      let tz = 0;
      let ok = false;
      if (step) {
        tx = step.x;
        tz = step.z;
        ok = true;
      } else {
        const giver = npcs.list.find((n) => n.def.id === row.item.quest.giver);
        if (giver) {
          tx = giver.pos.x;
          tz = giver.pos.z;
          ok = true;
        }
      }
      if (!ok) {
        row.el.textContent = '';
        continue;
      }
      const d = Math.hypot(pos.x - tx, pos.z - tz);
      // 可交时不再报"还差多少米"，那句话已经没意义了
      row.el.textContent = questRowHint(Boolean(step), d);
    }
  }

  function sync(): void {
    paintMarks();
    renderHud();
    getNpcChat()?.refreshQuests();
  }

  function giverName(npcId: string): string {
    const name = npcs.list.find((n) => n.def.id === npcId)?.def.name;
    return ct(name ?? '委托人');
  }

  function cardsFor(npcId: string): QuestCard[] {
    return questCards(quests, npcId);
  }

  function handleAction(npcId: string, questId: string, action: string): void {
    const def = quests.defs.find((q) => q.id === questId);
    if (!def) {
      return;
    }
    if (action === 'accept') {
      quests.accept(questId);
      toast(
        ctf('接下委托 · {title}', { title: ct(def.title) }),
        ctf('{count} 处要走 · 右键点地即可前往', { count: def.steps.length }),
      );
      getNpcChat()?.say(ct('路上留神。都走完了回来找我。'));
      whaleSay(
        ctf('接着了：{title}。头一处是「{label}」。', {
          title: ct(def.title),
          label: ct(def.steps[0].label),
        }),
      );
    } else if (action === 'report') {
      quests.complete(questId);
      getNpcChat()?.say(ct(def.done));
      toast(ctf('委托已成 · {title}', { title: ct(def.title) }), ct(def.reward));
      whaleSay(
        ctf('{name}把「{reward}」给主公了。', {
          name: giverName(npcId),
          reward: ct(def.reward),
        }),
      );
    }
    sync();
  }

  /**
   * 事件回执：位置、进殿、开屏、交谈达成都走这一条，
   * 避免四类目标各弹一套提示、各刷一次面板。
   */
  function applyEvents(events: QuestEvent[]): void {
    for (const ev of events) {
      if (ev.kind === 'step') {
        toast(ctf('委托 · {title}', { title: ct(ev.quest.title) }), `${ct(ev.label)} ✓`);
      } else {
        toast(
          ctf('委托可回禀 · {title}', { title: ct(ev.quest.title) }),
          ctf('回去找{name}复命', { name: giverName(ev.quest.giver) }),
        );
      }
    }
    if (events.length > 0) {
      sync();
    }
  }

  /** 推进：每帧喂位置，达成一步给一次回执 */
  function update(dt: number): void {
    const pos = playerPos();
    applyEvents(quests.tick(pos.x, pos.z));
    updateHud(dt);
  }

  return { paintMarks, renderHud, sync, cardsFor, handleAction, applyEvents, update };
}
