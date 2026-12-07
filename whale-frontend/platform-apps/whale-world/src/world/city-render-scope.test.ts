import { describe, expect, it, vi } from 'vitest';
import { createCityRenderScope, type RenderScopeTarget } from './city-render-scope';

const target = (name: string, visible = true): RenderScopeTarget => ({ name, visible });

describe('createCityRenderScope 城市侧渲染剔除', () => {
  it('入殿隐去名单内全部容器，出殿全部恢复', () => {
    const groups = [target('static-city'), target('static-palace'), target('bww-npcs')];
    const scope = createCityRenderScope({ resolve: () => groups });

    scope.apply(false);
    expect(groups.map((g) => g.visible)).toEqual([false, false, false]);

    scope.apply(true);
    expect(groups.map((g) => g.visible)).toEqual([true, true, true]);
  });

  it('出殿只恢复「隐去前就可见」的容器：低画质档关掉的点缀不会被重新打开', () => {
    /* 装饰组在低画质档本来就被关着——出殿后它还该是关着的 */
    const city = target('static-city');
    const decor = target('static-outer-decor', false);
    const scope = createCityRenderScope({ resolve: () => [city, decor] });

    scope.apply(false);
    scope.apply(true);

    expect(city.visible).toBe(true);
    expect(decor.visible).toBe(false);
  });

  it('殿内中途加入的其他玩家（动态创建的同名容器）也会被扫到', () => {
    const city = target('static-city');
    const peers: RenderScopeTarget[] = [target('bww-peer')];
    const scope = createCityRenderScope({ resolve: () => [city, ...peers] });

    scope.apply(false);
    /* 状态未变时 apply 仍要扫漏：新人刚进场景，不能站在殿里出画 */
    peers.push(target('bww-peer'));
    scope.apply(false);

    expect(peers.map((p) => p.visible)).toEqual([false, false]);
    expect(scope.report().hidden).toBe(3);
  });

  it('同名多实例按对象身份记账，出殿后逐个恢复', () => {
    const a = target('bww-peer');
    const b = target('bww-peer', false);
    const scope = createCityRenderScope({ resolve: () => [a, b] });

    scope.apply(false);
    scope.apply(true);

    expect(a.visible).toBe(true);
    /* 第二个 peer 隐去前本就不可见（离场中），不该被点亮 */
    expect(b.visible).toBe(false);
  });

  it('反复进出不累积残留记录，且第二次进入仍能全部隐去', () => {
    const groups = [target('static-city')];
    const scope = createCityRenderScope({ resolve: () => groups });

    scope.apply(false);
    scope.apply(true);
    expect(scope.report().hidden).toBe(0);

    scope.apply(false);
    expect(groups[0].visible).toBe(false);
    expect(scope.report()).toEqual({ hidden: 1, willRestore: 1, names: ['static-city'] });
  });

  it('城中（cityVisible=true）不触碰任何容器', () => {
    const groups = [target('static-city'), target('bww-npcs', false)];
    const resolve = vi.fn(() => groups);
    const scope = createCityRenderScope({ resolve });

    scope.apply(true);

    expect(resolve).not.toHaveBeenCalled();
    expect(groups.map((g) => g.visible)).toEqual([true, false]);
  });
});
