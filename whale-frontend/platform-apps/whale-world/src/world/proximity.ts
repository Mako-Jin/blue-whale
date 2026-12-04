/**
 * 交互距离判定（自 city.ts 抽出，纳入类型检查）。
 *
 * <p>「最近的人」「最近的门」以及「这次按键是不是在输入框里」三件事，
 * 都是交互链路的前置判断，判错了表现为「F 没反应」或「打字时角色乱跑」，
 * 很难从画面上看出原因，因此值得单独钉住。</p>
 *
 * <p>口径：距离用**水平面**（x/z）算，不含高度——殿前台阶与城头的高度差
 * 不应影响「够不够得着」；比较用严格小于，等距时取列表里靠前的那一个。</p>
 */
export interface XZ {
  x: number;
  z: number;
}

/**
 * 取距离 `from` 最近且严格小于 `maxDist` 的一项。
 *
 * @param key 从元素取出它自己的 x/z（NPC 的位置挂在 `.pos` 上，殿门则直接有 x/z）
 * @returns 找不到时返回 null（调用方据此不弹提示）
 */
export function nearestBy<T>(
  list: readonly T[],
  from: XZ,
  maxDist: number,
  key: (item: T) => XZ,
): T | null {
  let best: T | null = null;
  let bestDist = maxDist;
  for (const item of list) {
    const at = key(item);
    const d = Math.hypot(at.x - from.x, at.z - from.z);
    if (d < bestDist) {
      bestDist = d;
      best = item;
    }
  }
  return best;
}

/**
 * 这次事件是否发生在可输入控件里。
 *
 * <p>WASD 与 Esc 都是裸键监听，若不在输入框里放行，玩家在问话面板里打字
 * 时角色会照常走动、Esc 会顺手关掉面板。</p>
 */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}
