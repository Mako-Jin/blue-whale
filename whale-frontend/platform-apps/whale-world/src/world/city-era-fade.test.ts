/**
 * 换纪过场（3D N3c）：DOM 覆盖层的最小契约。
 *
 * <p>钉三件事：① `play` 写纪元标记与纪年大字、到点摘掉 `is-on`（动画不会卡在亮着）；
 * ② "减少动态"下不播（不是播快一点，是整段跳过）；③ dispose 把节点摘掉，不留孤儿。</p>
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ERA_FADE_MS, createEraFade, prefersReducedMotion } from './city-era-fade';
import { CLASSIC_SCENE_THEME, NEON_SCENE_THEME } from './scene-theme';

interface FakeEl {
  className: string;
  classList: { add(c: string): void; remove(c: string): void; contains(c: string): boolean };
  dataset: Record<string, string>;
  offsetWidth: number;
  textContent: string;
  children: FakeEl[];
  parent: FakeEl | null;
  removed: boolean;
  appendChild(child: FakeEl): void;
  remove(): void;
  setAttribute(key: string, value: string): void;
}

/** node 没有 DOM：够用的最小元素替身 */
function fakeElement(): FakeEl {
  const classes = new Set<string>();
  const el: FakeEl = {
    className: '',
    classList: {
      add: (c) => {
        classes.add(c);
      },
      remove: (c) => {
        classes.delete(c);
      },
      contains: (c) => classes.has(c),
    },
    dataset: {},
    offsetWidth: 0,
    textContent: '',
    children: [],
    parent: null,
    removed: false,
    appendChild: (child) => {
      child.parent = el;
      el.children.push(child);
    },
    remove: () => {
      el.removed = true;
    },
    setAttribute: () => undefined,
  };
  return el;
}

beforeEach(() => {
  vi.stubGlobal('document', {
    createElement: () => fakeElement(),
  });
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('换纪过场', () => {
  it('play 写纪元与纪年大字，到点摘掉 is-on（不会卡在亮着）', () => {
    const root = fakeElement();
    const fade = createEraFade(root as unknown as HTMLElement, false);
    const layer = root.children[0];
    const label = layer.children[0];

    fade.play(NEON_SCENE_THEME);
    expect(layer.dataset.era).toBe('neon');
    expect(label.textContent).toContain('霓虹');
    expect(layer.classList.contains('is-on')).toBe(true);

    vi.advanceTimersByTime(ERA_FADE_MS);
    expect(layer.classList.contains('is-on')).toBe(false);
  });

  it('连续换纪重启动画：第二次 play 仍处于 is-on', () => {
    const root = fakeElement();
    const fade = createEraFade(root as unknown as HTMLElement, false);
    const layer = root.children[0];
    fade.play(NEON_SCENE_THEME);
    vi.advanceTimersByTime(ERA_FADE_MS / 2);
    fade.play(CLASSIC_SCENE_THEME);
    expect(layer.dataset.era).toBe('classic');
    expect(layer.classList.contains('is-on')).toBe(true);
    vi.advanceTimersByTime(ERA_FADE_MS);
    expect(layer.classList.contains('is-on')).toBe(false);
  });

  it('减少动态：整段不播（不写标记、不加 is-on）', () => {
    const root = fakeElement();
    const fade = createEraFade(root as unknown as HTMLElement, true);
    const layer = root.children[0];
    fade.play(NEON_SCENE_THEME);
    expect(layer.dataset.era).toBeUndefined();
    expect(layer.classList.contains('is-on')).toBe(false);
  });

  it('dispose 摘掉覆盖层；node 里没有 matchMedia 时按"不减少动态"处理', () => {
    expect(prefersReducedMotion()).toBe(false);
    const root = fakeElement();
    const fade = createEraFade(root as unknown as HTMLElement, false);
    const layer = root.children[0];
    fade.dispose();
    expect(layer.removed).toBe(true);
  });
});
