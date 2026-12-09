import { describe, expect, it } from 'vitest';
import { emptyPlot, type PlotState } from './farm-plots';
import { visitActionOf, visitHintOf } from './farm-visit';

const NOW = 1_700_000_000_000;

function plot(patch: Partial<PlotState>): PlotState {
  return { ...emptyPlot(), cropId: 'qingcai', plantedAt: NOW - 1_000, ...patch };
}

describe('visitActionOf', () => {
  it('成熟菜畦可偷、生长中可帮浇、已帮浇只能等', () => {
    expect(visitActionOf(plot({ serverStage: 'ripe' }), NOW, 0)).toBe('steal');
    expect(visitActionOf(plot({ serverStage: 'sprout' }), NOW, 0)).toBe('water');
    expect(visitActionOf(plot({ serverStage: 'sprout', helpedWatered: true }), NOW, 0)).toBe(
      'wait',
    );
  });

  it('空地只能看看', () => {
    expect(visitActionOf(emptyPlot(), NOW, 0)).toBe('look');
  });
});

describe('visitHintOf', () => {
  it('题名取作物名，动作按可执行操作给出', () => {
    expect(visitHintOf(plot({ serverStage: 'ripe' }), NOW, 0)).toEqual({
      title: '青菜',
      action: '偷菜',
    });
    expect(visitHintOf(plot({ serverStage: 'sprout' }), NOW, 0)).toEqual({
      title: '青菜',
      action: '帮忙浇水',
    });
  });

  it('空地给出看看，缺失菜畦返回 null', () => {
    expect(visitHintOf(emptyPlot(), NOW, 0)).toEqual({ title: '菜畦', action: '看看' });
    expect(visitHintOf(undefined, NOW, 0)).toBeNull();
  });
});
