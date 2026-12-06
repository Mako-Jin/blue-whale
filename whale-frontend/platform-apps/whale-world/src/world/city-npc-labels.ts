/**
 * 城民头顶名牌（Phase 5.2 演员拆分的首片）。
 *
 * <p>从 `city.ts` 抽出的纯 DOM 层：按 NPC 建名牌、语言切换重写文案、
 * 每帧交给调用方投影。对话框、委托标记与调试探针仍直接读 `els`，
 * 所以这里只负责「一个 NPC 一个 div」这一件事。</p>
 */

/** 名牌需要的最少字段 */
export interface NpcLabelSource {
  def: { id: string; name: string; role: string };
  pos: { x: number; y: number; z: number };
}

export interface NpcLabelOptions<T extends NpcLabelSource> {
  /** 标签层容器（`#bww-labels`） */
  root: HTMLElement;
  npcs: readonly T[];
  /** 名牌 HTML（含姓名与身份两行） */
  labelFor: (npc: T) => string;
  /** 每帧投影；离屏/超距由调用方决定怎么写 opacity */
  project: (el: HTMLElement, npc: T) => void;
}

export interface NpcLabelHandle {
  /** id → 名牌元素；对话框、委托角标与探针共用 */
  els: Map<string, HTMLElement>;
  /** 语言切换等场景重写文案 */
  paint: () => void;
  /** 每帧投影全部名牌 */
  update: () => void;
  dispose: () => void;
}

export function createNpcLabels<T extends NpcLabelSource>(
  options: NpcLabelOptions<T>,
): NpcLabelHandle {
  const { root, npcs, labelFor, project } = options;
  const els = new Map<string, HTMLElement>();

  for (const npc of npcs) {
    const el = document.createElement('div');
    el.className = 'bww-nlabel';
    root.appendChild(el);
    els.set(npc.def.id, el);
  }

  const paint = (): void => {
    for (const npc of npcs) {
      const el = els.get(npc.def.id);
      if (el) {
        el.innerHTML = labelFor(npc);
      }
    }
  };

  paint();

  return {
    els,
    paint,
    update() {
      for (const npc of npcs) {
        const el = els.get(npc.def.id);
        if (el) {
          project(el, npc);
        }
      }
    },
    dispose() {
      for (const el of els.values()) {
        el.remove();
      }
      els.clear();
    },
  };
}
