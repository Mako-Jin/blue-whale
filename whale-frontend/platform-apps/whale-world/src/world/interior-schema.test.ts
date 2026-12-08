import { describe, expect, it } from 'vitest';
import { INTERIOR_THEMES, interiorTheme } from './interior-themes';
import type { InteriorTheme } from './interior-themes';
import {
  INTERIOR_BACKDROPS,
  interiorLook,
  isHexColor,
  validateInteriorTable,
  validateInteriorTheme,
  ZONE_STYLES,
  zoneStyle,
} from './interior-schema';

/** 取一条真实主题做"合法样本"，避免用编造的字段测校验（那样测的是替身不是真表） */
function realTheme(): InteriorTheme {
  const theme = INTERIOR_THEMES['shushu-hall'];
  if (!theme) throw new Error('主题表缺少 shushu-hall');
  return theme;
}

/** 在真实主题上改一处，用来造反例 */
function broken(patch: Partial<InteriorTheme>): InteriorTheme {
  return { ...realTheme(), ...patch };
}

describe('ZONE_STYLES', () => {
  it('三个分区都有样式，且四色齐全', () => {
    for (const zone of ['royal', 'district', 'outer'] as const) {
      const style = ZONE_STYLES[zone];
      expect(style, zone).toBeTruthy();
      for (const key of ['stone', 'wall', 'roof', 'wood'] as const) {
        expect(isHexColor(style.court[key]), `${zone}.${key}`).toBe(true);
      }
      expect(isHexColor(style.lattice), `${zone}.lattice`).toBe(true);
    }
  });

  it('三个分区的院墙色互不相同（门内看出去要认得出在哪一环）', () => {
    const walls = [ZONE_STYLES.royal, ZONE_STYLES.district, ZONE_STYLES.outer].map(
      (s) => s.court.wall,
    );
    expect(new Set(walls).size).toBe(3);
  });

  it('zoneStyle 返回表里的同一个对象（不是每次新建，便于引用比较）', () => {
    expect(zoneStyle('royal')).toBe(ZONE_STYLES.royal);
  });

  it('未知分区退到内城（与主题表兜底一致，不返回 undefined）', () => {
    // 存档 / 旧数据里出现未登记分区时，宁可给内城的灰墙，也不要让 setHex 收到 undefined
    expect(zoneStyle('nowhere' as never)).toBe(ZONE_STYLES.district);
  });
});

describe('interiorLook', () => {
  it('庭院与格扇取分区样式，三个色取主题', () => {
    const theme = realTheme();
    const look = interiorLook(theme);
    expect(look.court).toBe(ZONE_STYLES[theme.zone].court);
    expect(look.lattice).toBe(ZONE_STYLES[theme.zone].lattice);
    expect(look.carpet).toBe(theme.carpet);
    expect(look.lamp).toBe(theme.lamp);
    expect(look.ambient).toBe(theme.ambient);
  });

  it('换分区就换庭院色，但主题色不受影响', () => {
    const royal = interiorLook({ ...realTheme(), zone: 'royal' });
    const outer = interiorLook({ ...realTheme(), zone: 'outer' });
    expect(royal.court.wall).not.toBe(outer.court.wall);
    expect(royal.lamp).toBe(outer.lamp);
  });

  it('32 座殿的配色全部能解析出来（没有一殿吃到 undefined）', () => {
    for (const [key, theme] of Object.entries(INTERIOR_THEMES)) {
      const look = interiorLook(theme);
      expect(isHexColor(look.court.stone), key).toBe(true);
      expect(isHexColor(look.lattice), key).toBe(true);
      expect(isHexColor(look.carpet), key).toBe(true);
      expect(isHexColor(look.lamp), key).toBe(true);
      expect(isHexColor(look.ambient), key).toBe(true);
    }
  });
});

describe('isHexColor', () => {
  it('接受合法颜色边界', () => {
    expect(isHexColor(0x000000)).toBe(true);
    expect(isHexColor(0xffffff)).toBe(true);
    expect(isHexColor(0x7a2f28)).toBe(true);
  });

  it('拒绝 NaN / 负数 / 超出 24 位 / 小数 / 字符串', () => {
    expect(isHexColor(Number.NaN)).toBe(false);
    expect(isHexColor(-1)).toBe(false);
    expect(isHexColor(0x1000000)).toBe(false);
    expect(isHexColor(0.5)).toBe(false);
    expect(isHexColor('0x7a2f28' as unknown as number)).toBe(false);
  });
});

describe('validateInteriorTheme', () => {
  it('真实主题通过', () => {
    expect(validateInteriorTheme('shushu-hall', realTheme())).toEqual([]);
  });

  it('key 与表键不一致要报（按 key 查找会落到兜底殿）', () => {
    const issues = validateInteriorTheme('shushu-hall', broken({ key: 'shushu' }));
    expect(issues.join('\n')).toContain('与表键不一致');
  });

  it('hint 为空要报', () => {
    expect(validateInteriorTheme('shushu-hall', broken({ hint: '   ' })).length).toBe(1);
  });

  it('没有陈设要报', () => {
    const issues = validateInteriorTheme('shushu-hall', broken({ props: [] }));
    expect(issues.join('\n')).toContain('props 为空');
  });

  it('未登记的陈设 id 要报', () => {
    const issues = validateInteriorTheme(
      'shushu-hall',
      broken({ props: ['orrery', 'throne' as never] }),
    );
    expect(issues.join('\n')).toContain('未登记的陈设');
  });

  it('同一殿重复登记同一件陈设要报', () => {
    const issues = validateInteriorTheme(
      'shushu-hall',
      broken({ props: ['orrery', 'orrery'] }),
    );
    expect(issues.join('\n')).toContain('重复登记');
  });

  it('未登记的门外背景要报', () => {
    const issues = validateInteriorTheme(
      'shushu-hall',
      broken({ backdrop: 'royal-balcony' as never }),
    );
    expect(issues.join('\n')).toContain('未登记的门外背景');
  });

  it('颜色非法要报（NaN 在 three 里不抛，只会变黑）', () => {
    const issues = validateInteriorTheme(
      'shushu-hall',
      broken({ carpet: Number.NaN, lamp: -1, ambient: 0x1000000 }),
    );
    expect(issues).toHaveLength(3);
    for (const field of ['carpet', 'lamp', 'ambient']) {
      expect(issues.join('\n')).toContain(field);
    }
  });

  it('一次能报多条（不因第一条就返回）', () => {
    const issues = validateInteriorTheme(
      'shushu-hall',
      broken({ key: 'wrong', hint: '', props: [] }),
    );
    expect(issues.length).toBeGreaterThanOrEqual(3);
  });
});

describe('validateInteriorTable', () => {
  it('现有 32 座殿的表全通过（这是本片最重要的一条回归）', () => {
    expect(validateInteriorTable(INTERIOR_THEMES)).toEqual([]);
  });

  it('聚合时报出是哪一殿、哪一条', () => {
    const table = {
      'shushu-hall': broken({ key: 'nope' }),
      'hubu-hall': { ...INTERIOR_THEMES['hubu-hall'], props: [] },
    } as Record<string, InteriorTheme>;
    const issues = validateInteriorTable(table);
    expect(issues.some((i) => i.startsWith('shushu-hall'))).toBe(true);
    expect(issues.some((i) => i.startsWith('hubu-hall'))).toBe(true);
  });

  it('兜底主题不在表里，因此不参与校验（它的 key 本来就不等于任何表键）', () => {
    const fallback = interiorTheme('this-hall-does-not-exist');
    expect(fallback.key).toBe('fallback');
    expect(validateInteriorTheme('fallback', fallback)).toEqual([]);
  });

  it('背景白名单与类型同源：8 种，无重复', () => {
    expect(INTERIOR_BACKDROPS).toHaveLength(8);
    expect(new Set(INTERIOR_BACKDROPS).size).toBe(8);
  });
});
