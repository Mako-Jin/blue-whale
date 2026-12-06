// 城池历法单测：节气分界、天象确定性（同段同值、跨段换值）、季候权重（夏天不下雪）、
// 以及调试参数的解析口径（中英别名 + 数字下标，认不出就返回 null 交给自动档）。

import { describe, expect, it } from 'vitest';

import {
  SKY_CLEAR,
  SKY_HAZE,
  SKY_RAIN,
  SKY_SNOW,
  WEATHER_SLOT_HOURS,
  hashUnit,
  parseSeasonParam,
  parseWeatherParam,
  seasonOf,
  weatherOf,
  weatherSlotOf,
} from './world-calendar';

/** 本地时间构造（月从 0 起，与 Date 一致——测试里直接写「12 月 6 日」更不容易看错）。 */
const at = (y: number, m: number, d: number, h = 12): Date => new Date(y, m - 1, d, h, 0, 0, 0);

describe('seasonOf', () => {
  it('按立春/立夏/立秋/立冬分界，而不是按自然月一号', () => {
    expect(seasonOf(at(2026, 2, 3))).toBe(3); // 立春前一天仍是冬
    expect(seasonOf(at(2026, 2, 4))).toBe(0); // 立春
    expect(seasonOf(at(2026, 5, 4))).toBe(0);
    expect(seasonOf(at(2026, 5, 5))).toBe(1); // 立夏
    expect(seasonOf(at(2026, 8, 6))).toBe(1);
    expect(seasonOf(at(2026, 8, 7))).toBe(2); // 立秋
    expect(seasonOf(at(2026, 11, 6))).toBe(2);
    expect(seasonOf(at(2026, 11, 7))).toBe(3); // 立冬
    expect(seasonOf(at(2026, 12, 31))).toBe(3);
    expect(seasonOf(at(2027, 1, 1))).toBe(3); // 跨年不会掉进「春」
  });

  it('十二月六日是冬（这条是本次需求的原始场景：12 月进城该是冬景）', () => {
    expect(seasonOf(at(2026, 12, 6, 11))).toBe(3);
  });

  it('一年 365 天每季都出现过，且没有任何一天解析成非法下标', () => {
    const seen = new Set<number>();
    for (let day = 0; day < 365; day++) {
      const d = new Date(2026, 0, 1 + day, 12);
      const s = seasonOf(d);
      expect(s).toBeGreaterThanOrEqual(0);
      expect(s).toBeLessThanOrEqual(3);
      seen.add(s);
    }
    expect([...seen].sort()).toEqual([0, 1, 2, 3]);
  });
});

describe('hashUnit', () => {
  it('确定性：同输入同输出，且落在 [0,1)', () => {
    for (let i = 0; i < 200; i++) {
      const v = hashUnit(20300 + i, i % 8, i % 4);
      expect(v).toBe(hashUnit(20300 + i, i % 8, i % 4));
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('不是常数序列：相邻日/时段的取值要真的散开', () => {
    const values = new Set<number>();
    for (let i = 0; i < 50; i++) {
      values.add(hashUnit(20300, i, 3));
    }
    expect(values.size).toBeGreaterThan(40);
  });
});

describe('weatherSlotOf', () => {
  it('同一段内（3 小时）序号不变，跨段 +1', () => {
    const base = at(2026, 12, 6, 0);
    expect(weatherSlotOf(at(2026, 12, 6, 2))).toBe(weatherSlotOf(base));
    expect(weatherSlotOf(at(2026, 12, 6, 3))).toBe(weatherSlotOf(base) + 1);
    expect(weatherSlotOf(at(2026, 12, 7, 0))).toBe(weatherSlotOf(base) + 24 / WEATHER_SLOT_HOURS);
  });
});

describe('weatherOf', () => {
  it('同一时段内恒定：不会是每帧/每分钟乱跳的随机天气', () => {
    const a = weatherOf(at(2026, 12, 6, 9), 3);
    expect(weatherOf(at(2026, 12, 6, 10), 3)).toBe(a);
    expect(weatherOf(at(2026, 12, 6, 11), 3)).toBe(a);
  });

  it('换时段会变：一天里不是只有一种天象', () => {
    const slots = new Set<number>();
    for (let h = 0; h < 24; h++) {
      slots.add(weatherOf(at(2026, 12, 6, h), 3));
    }
    expect(slots.size).toBeGreaterThan(1);
  });

  it('夏天抽不到雪，冬天能抽到雪', () => {
    let summerSnow = 0;
    let winterSnow = 0;
    for (let day = 0; day < 92; day++) {
      for (let h = 0; h < 24; h += 3) {
        const july = new Date(2026, 5, 1 + day, h);
        if (weatherOf(july, 1) === SKY_SNOW) {
          summerSnow += 1;
        }
        if (weatherOf(new Date(2026, 11, 1 + (day % 31), h), 3) === SKY_SNOW) {
          winterSnow += 1;
        }
      }
    }
    expect(summerSnow).toBe(0);
    expect(winterSnow).toBeGreaterThan(20);
  });

  it('四季都能抽出晴天（权重表没有把某一季锁死成单一档）', () => {
    for (let season = 0; season < 4; season++) {
      let clears = 0;
      for (let day = 0; day < 120; day++) {
        if (weatherOf(new Date(2026, 2, 1 + day, 9), season) === SKY_CLEAR) {
          clears += 1;
        }
      }
      expect(clears, `season=${season}`).toBeGreaterThan(20);
    }
  });

  it('返回的档位始终在 0..3（不会越界给 WEATHER 数组取到 undefined）', () => {
    for (let season = 0; season < 4; season++) {
      for (let day = 0; day < 60; day++) {
        const w = weatherOf(new Date(2026, 0, 1 + day, day % 24), season);
        expect([SKY_CLEAR, SKY_RAIN, SKY_SNOW, SKY_HAZE]).toContain(w);
      }
    }
  });
});

describe('调试参数解析', () => {
  it('季候：中文、英文、数字下标都认', () => {
    expect(parseSeasonParam('冬')).toBe(3);
    expect(parseSeasonParam('winter')).toBe(3);
    expect(parseSeasonParam('WINTER')).toBe(3);
    expect(parseSeasonParam('fall')).toBe(2);
    expect(parseSeasonParam('1')).toBe(1);
  });

  it('天象：中文、英文都认；live 不在这里处理（由调用方判）', () => {
    expect(parseWeatherParam('雪')).toBe(2);
    expect(parseWeatherParam('snow')).toBe(2);
    expect(parseWeatherParam('0')).toBe(0);
    expect(parseWeatherParam('live')).toBeNull();
  });

  it('认不出、空串、越界下标一律返回 null（交给自动档，不静默落到春/晴）', () => {
    expect(parseSeasonParam(null)).toBeNull();
    expect(parseSeasonParam('')).toBeNull();
    expect(parseSeasonParam('   ')).toBeNull();
    expect(parseSeasonParam('9')).toBeNull();
    expect(parseWeatherParam('blizzard')).toBeNull();
    expect(parseWeatherParam('4')).toBeNull();
  });
});
