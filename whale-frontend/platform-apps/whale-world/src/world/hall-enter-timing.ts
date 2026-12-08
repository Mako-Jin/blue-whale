/**
 * 进殿分段计时（P5.3 第十三片，自 `city-indoor-session` 的进殿编排中提取）。
 *
 * <p>进殿的墙钟时间一直是个"读数有了、成分不明"的数：预热落地后实测 484ms，
 * 而预热已经把那笔一次性的建陈设开销挪走了，剩下这 400 多毫秒没人能说清是什么。
 * 关键在于 <b>遮罩本身就是 420ms</b>——`enter()` 先设 `fadeEl.style.opacity='1'`，
 * 再用 `setTimeout(FADE_MS)` 才去做换世界那一段活。所以从"按 E"到"看见殿内"
 * 的墙钟里，天然含着一整个 `FADE_MS`，它<b>不是卡顿，是设计</b>。</p>
 *
 * <p>把这两者混在一个数里，会持续误导优化方向：门线越调越紧，某天在慢机器上必然
 * 假红；反过来也曾经差点把"遮罩时长"当成"建厅还慢"再优化一轮。所以这里把一段
 * 进殿拆成四个可加的数：</p>
 *
 * <pre>
 *   begin ──fadeMs──▶ 回调开始 ──presentMs──▶ 陈设建好 ──screenMs──▶ 屏风到位
 *                                                              └──workMs──▶ 殿内可见
 *   begin ─────────────────────── totalMs ──────────────────────────────▶ 殿内可见
 * </pre>
 *
 * <p>口径写死在这里，谁也别在调用方另算：`workMs` 含 `presentMs + screenMs`，
 * `totalMs = fadeMs + workMs`。预热命中与否只看 `presentMs`——那正是预热想省掉的活。</p>
 */
export const ENTER_MARKS = ['fade', 'present', 'screen', 'class'] as const;

export type EnterMark = (typeof ENTER_MARKS)[number];

export interface HallEnterTiming {
  /** 记这一段属于哪座殿 */
  nodeKey: string;
  /** `enter()` 被调 → 遮罩升起后回调开始：设计上的遮罩时长（≈ `FADE_MS`），不是卡顿 */
  fadeMs: number;
  /** 回调开始 → 陈设建好：**预热命中时应当接近 0** */
  presentMs: number;
  /** 陈设 → 屏风搬到位（没搬屏风的殿为 0） */
  screenMs: number;
  /** 回调开始 → 殿内类生效：真正被遮罩挡掉的工作量 */
  workMs: number;
  /** `enter()` → 殿内可见（含遮罩） */
  totalMs: number;
}

export interface EnterTimingRecorder {
  /** 进殿开始（`enter()` 内第一行）。以最近一次为准，不会跨殿累加 */
  begin: (nodeKey: string) => void;
  /** 打点：晚到的同名打点覆盖早到的（定时器抖动时以最后一次为准） */
  mark: (name: EnterMark) => void;
  /** 最近一次**打完 `class`** 的那段；没打完返回 null（过场中读就是 null，不是半截数） */
  last: () => HallEnterTiming | null;
}

const round1 = (v: number): number => Math.round(v * 10) / 10;
/** 打点乱序或时钟回拨时不得报负数：宁可 0，也不给一个看着像"负耗时"的读数 */
const span = (from: number, to: number): number => round1(Math.max(0, to - from));

/**
 * @param now 时钟（默认 `performance.now`）：单测注入假时钟，不 sleep。
 */
export function createEnterTiming(
  now: () => number = () => performance.now(),
): EnterTimingRecorder {
  let start: number | null = null;
  let nodeKey = '';
  let marks: Partial<Record<EnterMark, number>> = {};
  let record: HallEnterTiming | null = null;

  return {
    begin(key: string): void {
      start = now();
      nodeKey = key;
      marks = {};
      /* 上一段保留：进殿失败或半截中断时，`last()` 读到的仍是最近一次**成功**的那段，
         不会被一次没走完的过场冲成空。 */
    },
    mark(name: EnterMark): void {
      if (start === null) return;
      marks[name] = now();
    },
    last(): HallEnterTiming | null {
      if (start === null) return record;
      const fade = marks.fade;
      const cls = marks.class;
      if (fade === undefined || cls === undefined) return record;
      const present = marks.present ?? fade;
      const screen = marks.screen ?? present;
      record = {
        nodeKey,
        fadeMs: span(start, fade),
        presentMs: span(fade, present),
        screenMs: span(present, screen),
        workMs: span(fade, cls),
        totalMs: span(start, cls),
      };
      return record;
    },
  };
}
