/**
 * 进数据厅时「开哪一厅」（P5.2 第五十三片）。
 *
 * <p>按 `E` 进厅不是永远从第一厅开始：玩家站在户部坊，想看的就是户部那厅。这段选择原先
 * 是 `city.ts` 里的十几行，判断本身不难，难在两处口径没有任何地方写着：</p>
 *
 * <ol>
 *   <li><b>返回的是「卡片序号」，不是「宫殿序号」</b>：厅里的左右翻页（← →）按卡片表走，
 *       {@code dataHall.open(i)} 收的也是厅序号。之所以两套序号今天能混用，是因为
 *       {@code city-halls} 的 `mapHallData()` 按 `metrics.cards` 的插入顺序建厅、没开卡的殿
 *       只往末尾追加——**保序**这件事只写在那边的一句注释里。谁把 `mapHallData` 改成"按
 *       OVERVIEW_HALLS 顺序重排"，这里就会开错厅，而且画面上只是"进了隔壁那间"。</li>
 *   <li><b>只认已开卡的殿</b>：没开卡的殿在厅里没有那一页，选中它等于把 `open()` 的入参
 *       指向不存在的页；此时要退到"次近的、已开卡的"那一个，而不是干脆回第一厅。</li>
 * </ol>
 *
 * <p>不 import three.js、不碰 DOM：坐标与键名传进来，返回一个数字，整段可在单测里穷举。</p>
 */

import type { XZ } from './proximity';

/** 宫殿在本模块要用到的三项（`PalaceSpec` 结构兼容） */
export interface HallFocusPalace {
  nodeKey: string;
  x: number;
  z: number;
}

/**
 * 选这一次进厅要翻到第几页。
 *
 * @param cardKeys 已开卡的殿（顺序即卡片顺序，也就是厅里的翻页顺序）
 * @param palaces  全城宫殿（顺序只影响"等距时谁赢"，不影响结果的可解释性）
 * @param from     玩家位置（水平面）
 * @returns 卡片序号；一张卡都没开、或所有宫殿都对不上时返回 0（第一厅）
 */
export function pickHallCardIndex(
  cardKeys: readonly string[],
  palaces: readonly HallFocusPalace[],
  from: XZ,
): number {
  let best = Number.POSITIVE_INFINITY;
  let index = 0;
  for (const palace of palaces) {
    // 没开卡的殿在厅里没有那一页，跳过——但不要让位给"回第一厅"，继续找次近的
    const card = cardKeys.indexOf(palace.nodeKey);
    if (card < 0) continue;
    const dist = Math.hypot(from.x - palace.x, from.z - palace.z);
    // 严格小于：等距时取先遍历到的（与 proximity.nearestBy 同口径）
    if (dist < best) {
      best = dist;
      index = card;
    }
  }
  return index;
}

/**
 * 进厅动作：把「选哪一厅」与「开厅」接起来。
 *
 * @param deps 卡片键名（每次现取：卡片会随权限与刷新变）、宫殿表、玩家位置、开厅函数
 */
export interface HallOpenerDeps {
  /** 已开卡的殿，顺序即卡片顺序 */
  cardKeys: () => readonly string[];
  palaces: readonly HallFocusPalace[];
  playerPos: () => XZ;
  /** 真正的开厅（`dataHall.open`）；厅还没建好时为 null */
  open: (index: number) => void;
}

/** 装一次「进最近的那一厅」动作 */
export function createHallOpener(deps: HallOpenerDeps): () => void {
  const { cardKeys, palaces, playerPos, open } = deps;
  return () => {
    open(pickHallCardIndex(cardKeys(), palaces, playerPos()));
  };
}
