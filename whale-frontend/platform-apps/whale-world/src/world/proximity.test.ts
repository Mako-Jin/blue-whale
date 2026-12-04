import { beforeAll, describe, expect, it, vi } from 'vitest';
import { isTypingTarget, nearestBy } from './proximity';

describe('proximity', () => {
  it('取最近且严格小于半径的那一项', () => {
    const list = [
      { id: 'far', pos: { x: 10, z: 0 } },
      { id: 'near', pos: { x: 2, z: 0 } },
      { id: 'mid', pos: { x: 4, z: 3 } }, // 距离 5
    ];
    expect(nearestBy(list, { x: 0, z: 0 }, 5.2, (n) => n.pos)?.id).toBe('near');
    // 半径收到 5：mid 的距离正好是 5，严格小于才算得着 → 只剩 near
    expect(nearestBy(list, { x: 0, z: 0 }, 5, (n) => n.pos)?.id).toBe('near');
    expect(nearestBy(list, { x: 0, z: 0 }, 2, (n) => n.pos)).toBeNull();
  });

  it('只按水平距离判定（高度差不影响够不够得着）', () => {
    const list = [{ id: 'gate', x: 3, z: 4, y: 40 }];
    expect(nearestBy(list, { x: 0, z: 0 }, 5.2, (e) => e)?.id).toBe('gate');
  });

  it('等距时取列表里靠前的一项，空列表返回 null', () => {
    const list = [
      { id: 'a', x: 0, z: 2 },
      { id: 'b', x: 2, z: 0 },
    ];
    expect(nearestBy(list, { x: 0, z: 0 }, 5, (e) => e)?.id).toBe('a');
    expect(nearestBy([], { x: 0, z: 0 }, 5, (e: { x: number; z: number }) => e)).toBeNull();
  });

  describe('输入控件判定', () => {
    beforeAll(() => {
      // node 环境没有 DOM：用带 tagName/isContentEditable 的假类顶替 HTMLElement
      class FakeElement {
        constructor(
          public tagName: string,
          public isContentEditable = false,
        ) {}
      }
      vi.stubGlobal('HTMLElement', FakeElement);
    });

    it('INPUT / TEXTAREA / SELECT 与 contentEditable 都算在打字', () => {
      const mk = (tag: string, editable = false) =>
        new (
          globalThis as unknown as { HTMLElement: new (t: string, e?: boolean) => EventTarget }
        ).HTMLElement(tag, editable);
      expect(isTypingTarget(mk('INPUT'))).toBe(true);
      expect(isTypingTarget(mk('TEXTAREA'))).toBe(true);
      expect(isTypingTarget(mk('SELECT'))).toBe(true);
      expect(isTypingTarget(mk('DIV', true))).toBe(true);
    });

    it('普通元素与非元素一律放行', () => {
      const mk = (tag: string) =>
        new (globalThis as unknown as { HTMLElement: new (t: string) => EventTarget }).HTMLElement(
          tag,
        );
      expect(isTypingTarget(mk('DIV'))).toBe(false);
      expect(isTypingTarget(mk('BUTTON'))).toBe(false);
      expect(isTypingTarget(null)).toBe(false);
      expect(isTypingTarget({} as EventTarget)).toBe(false);
    });
  });
});
