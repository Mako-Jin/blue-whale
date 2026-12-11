/**
 * 换纪过场（3D N3c）：全屏一闪 + 纪年大字，0.9s 淡入淡出。
 *
 * <p>为什么要有这一层：0.6s 的颜色插值本身是渐变，但"换纪"是一次世界观切换，
 * 只让材质自己慢慢变完，玩家很难意识到刚才发生了什么。过场只是一张
 * `pointer-events: none` 的 DOM 覆盖层——不加渲染 pass，不挡操作，不改场景。</p>
 *
 * <p>系统开了"减少动态"时整段跳过（CSS 里也 `display: none` 兜底）：这类全屏闪烁
 * 是前庭神经敏感人群明确不适的特效，不能只是"快一点"。</p>
 */
import { ct } from './city-terms';
import type { SceneThemePack } from './scene-theme';

/** 过场时长（毫秒）：比 0.6s 换纪插值略长，收尾时颜色已经落定 */
export const ERA_FADE_MS = 900;

export interface EraFade {
  /** 播一次过场（同一纪重复调用会重启动画，不叠加） */
  play(theme: SceneThemePack): void;
  dispose(): void;
}

/** 系统是否要求减少动态效果（node / 旧浏览器一律视为否） */
export function prefersReducedMotion(): boolean {
  try {
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  } catch {
    return false;
  }
}

/**
 * 建过场层。
 *
 * @param parent 挂载容器（城市场景的 uiRoot）
 * @param reducedMotion 是否跳过整段过场；缺省读系统偏好
 */
export function createEraFade(
  parent: HTMLElement,
  reducedMotion = prefersReducedMotion(),
): EraFade {
  const el = document.createElement('div');
  el.className = 'bww-era-flash';
  el.setAttribute('aria-hidden', 'true');
  const label = document.createElement('span');
  el.appendChild(label);
  parent.appendChild(el);

  let timer: ReturnType<typeof setTimeout> | null = null;

  const play = (theme: SceneThemePack): void => {
    if (reducedMotion) return;
    label.textContent = ct(theme.id === 'neon' ? '城池纪年 · 霓虹' : '城池纪年 · 古韵');
    el.dataset.era = theme.id;
    // 移除再强制回流再加回：连续换纪时动画要重新播，而不是被当成同一次
    el.classList.remove('is-on');
    void el.offsetWidth;
    el.classList.add('is-on');
    if (timer !== null) clearTimeout(timer);
    timer = setTimeout(() => {
      el.classList.remove('is-on');
      timer = null;
    }, ERA_FADE_MS);
  };

  return {
    play,
    dispose: () => {
      if (timer !== null) clearTimeout(timer);
      timer = null;
      el.remove();
    },
  };
}
