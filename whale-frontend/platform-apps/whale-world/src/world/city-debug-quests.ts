/**
 * 委托（任务）调试探针（P5.2 第四十四片，自 `city.ts` 抽出，纳入类型检查）。
 *
 * <p>六支探针回答"接了才推进、交付才清零"这条链上的所有可断言事实：</p>
 * <ul>
 *   <li>`__bwwQuests`：状态快照（可接 / 进行中 / 可交 / 已交付 + 每步是否达成）；</li>
 *   <li>`__bwwQuestHud`：右侧追踪面板是否显示与文案；</li>
 *   <li>`__bwwQuestMarks`：**头顶标记是否真的画到人头上**——读名牌元素上的
 *       `data-quest` 与角标文字，而不是读状态机（状态机说"可交"但头上没角标，
 *       玩家就是找不到人）；</li>
 *   <li>`__bwwQuestAccept` / `Complete` / `Reset`：不经 UI 直接推进，每次都带一次
 *       `questUi.sync()`，否则状态变了界面还是旧的。</li>
 * </ul>
 *
 * <p><b>不改口径</b>：函数名、参数、返回字段与搬出前逐字一致。</p>
 */

import type { QuestSystem } from './quests';
import type { ProbeTarget } from './city-debug-render';

/** 名牌元素的读法：只要 `dataset.quest` 与角标文字，避免把 DOM 全类型拖进来 */
export interface QuestLabelEl {
  dataset: { quest?: string };
  querySelector(selector: string): { textContent: string | null } | null;
}

export interface QuestProbeDeps {
  quests: Pick<QuestSystem, 'snapshot' | 'accept' | 'complete' | 'reset'>;
  /** 右侧追踪面板（页面里可能没有） */
  questHud: () => {
    classList: { contains(token: string): boolean };
    textContent: string | null;
  } | null;
  /** 场上 NPC：探针按名册逐个读头顶标记 */
  npcs: { list: ReadonlyArray<{ def: { id: string } }> };
  labels: () => ReadonlyMap<string, QuestLabelEl>;
  /** 状态变化后重画界面（头标 + 追踪面板） */
  syncUi: () => void;
}

/** 头顶角标的类名（与 QuestUi 的画法同源，改这里必须同步改那边） */
const QUEST_BADGE_SELECTOR = '.bww-nlabel-quest';

export function installQuestProbes(target: ProbeTarget, deps: QuestProbeDeps): string[] {
  const probes: Record<string, unknown> = {
    /* 委托状态快照：e2e 据此断言"接了才推进、交付才清零" */
    __bwwQuests: () => deps.quests.snapshot(),
    __bwwQuestHud: () => {
      const hud = deps.questHud();
      return {
        visible: Boolean(hud?.classList.contains('bww-show')),
        text: (hud?.textContent ?? '').replace(/\s+/g, ' ').trim(),
      };
    },
    /* 头顶标记：读 name/role 标签上的 data-quest，验证"可接/可交"是否真的画到人头上 */
    __bwwQuestMarks: () => {
      const labels = deps.labels();
      return deps.npcs.list.map((npc) => ({
        id: npc.def.id,
        mark: labels.get(npc.def.id)?.dataset.quest ?? null,
        text: labels.get(npc.def.id)?.querySelector(QUEST_BADGE_SELECTOR)?.textContent ?? '',
      }));
    },
    __bwwQuestAccept: (id: string) => {
      deps.quests.accept(id);
      deps.syncUi();
    },
    __bwwQuestComplete: (id: string) => {
      deps.quests.complete(id);
      deps.syncUi();
    },
    __bwwQuestReset: () => {
      deps.quests.reset();
      deps.syncUi();
    },
  };

  for (const [name, probe] of Object.entries(probes)) {
    target[name] = probe;
  }
  return Object.keys(probes);
}
