/**
 * 观戏 HUD：入座后浮出的一小块曲牌信息（曲名、台口、进度）。
 *
 * <p>为什么单独建 DOM 而不是塞进 React 树：这块 UI 只在入座时出现，生命周期
 * 完全由 3D 主循环控制（{@code tick(dt, active)}），走 React 反而要再搭一条
 * 状态通道。样式仍在 index.css 的 {@code .bww-show-*} 里，和其余 HUD 同一套
 * 视觉语言。</p>
 *
 * <p>进度不是真实音频时长（琴音是环境声循环），而是按一曲 3 分钟循环走；
 * 目的是让"坐下来听"有可见的时间感，不承诺与音频逐拍对齐。</p>
 */

/** 一曲的长度（秒）：与琴师台词里的《平沙》对应 */
const SHOW_SECONDS = 180;

/** 进度归一化到 0..1（duration 非法时给 0，避免 NaN 写进 style） */
export function showProgress(elapsed: number, duration: number): number {
  if (!(duration > 0)) return 0;
  const p = elapsed / duration;
  return Math.min(1, Math.max(0, p));
}

/** 秒 → `m:ss`，负数按 0 处理 */
export function formatShowTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export interface ShowAdvance {
  /** 循环后的进度秒数 */
  elapsed: number;
  /** 这一帧是否走满一整曲 */
  completed: boolean;
}

/** 推进一曲：走满 duration 记一次完成并回绕（dt 为负按 0）。 */
export function advanceShow(elapsed: number, dt: number, duration: number): ShowAdvance {
  if (!(duration > 0)) return { elapsed: 0, completed: false };
  const next = elapsed + Math.max(0, dt);
  return { elapsed: next % duration, completed: next >= duration };
}

export interface ShowProgram {
  title: string;
  /** 省略时沿用当前副标题 */
  sub?: string;
  /** 本曲时长（秒） */
  duration: number;
}

export interface ShowHudHandle {
  /** 每帧推进；active 由入座状态驱动，只在状态翻转时改 DOM 显隐 */
  tick(dt: number, active: boolean): void;
  /** 右上角收藏角标；传 null 收起 */
  setBadge(text: string | null): void;
  /** 换曲目 / 时长（例如已收藏后的 30 秒重温）；进度清零 */
  setProgram(p: ShowProgram): void;
  dispose(): void;
}

export interface ShowHudOptions {
  title: string;
  sub: string;
  /** 初始角标（例如已收藏过的曲牌） */
  badge?: string;
  /** 走满一整曲时回调（每循环一次触发一次，去重交给调用方） */
  onComplete?: () => void;
}

export function mountShowHud(host: HTMLElement, opts: ShowHudOptions): ShowHudHandle {
  const root = document.createElement('div');
  root.className = 'bww-show-hud';
  root.innerHTML =
    '<span class="bww-show-badge" hidden></span>' +
    '<div class="bww-show-title"></div>' +
    '<div class="bww-show-sub"></div>' +
    '<div class="bww-show-line"><i></i></div>' +
    '<div class="bww-show-time"><span class="cur">0:00</span><span class="dur"></span></div>';
  (root.querySelector('.bww-show-title') as HTMLElement).textContent = opts.title;
  (root.querySelector('.bww-show-sub') as HTMLElement).textContent = opts.sub;
  (root.querySelector('.dur') as HTMLElement).textContent = formatShowTime(SHOW_SECONDS);
  const titleEl = root.querySelector('.bww-show-title') as HTMLElement;
  const subEl = root.querySelector('.bww-show-sub') as HTMLElement;
  const durEl = root.querySelector('.dur') as HTMLElement;
  const fill = root.querySelector('.bww-show-line > i') as HTMLElement;
  const cur = root.querySelector('.cur') as HTMLElement;
  const badge = root.querySelector('.bww-show-badge') as HTMLElement;
  host.appendChild(root);

  const setBadge = (text: string | null): void => {
    badge.hidden = !text;
    badge.textContent = text ?? '';
  };
  setBadge(opts.badge ?? null);

  let active = false;
  let elapsed = 0;
  let lastSecond = -1;
  let duration = SHOW_SECONDS;

  const setProgram = (p: ShowProgram): void => {
    titleEl.textContent = p.title;
    if (p.sub !== undefined) subEl.textContent = p.sub;
    duration = Math.max(1, p.duration);
    durEl.textContent = formatShowTime(duration);
    elapsed = 0;
    lastSecond = -1;
    fill.style.width = '0%';
    cur.textContent = '0:00';
  };

  return {
    tick(dt, nextActive) {
      if (nextActive !== active) {
        active = nextActive;
        root.classList.toggle('bww-show', active);
        if (active) {
          elapsed = 0;
          lastSecond = -1;
        }
      }
      if (!active) return;

      const step = advanceShow(elapsed, dt, duration);
      elapsed = step.elapsed;
      if (step.completed) opts.onComplete?.();
      fill.style.width = `${(showProgress(elapsed, duration) * 100).toFixed(2)}%`;
      // 秒数不变时不动 textContent，省掉每帧的 DOM 写入
      const sec = Math.floor(elapsed);
      if (sec !== lastSecond) {
        lastSecond = sec;
        cur.textContent = formatShowTime(sec);
      }
    },
    setBadge,
    setProgram,
    dispose() {
      root.remove();
    },
  };
}
