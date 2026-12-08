import { describe, expect, it } from 'vitest';
import { INTERIOR_THEMES, interiorTheme } from './interior-themes';
import type { InteriorTheme } from './interior-themes';
import {
  BRIGHTNESS_RANGE,
  DEFAULT_LIGHT_RIG,
  INTERIOR_BACKDROPS,
  interiorLightRig,
  interiorLook,
  resolveBrightness,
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

describe('灯架（P5.1 第二片）', () => {
  it('默认灯架就是今天在用的那套数字', () => {
    // 这几个数是 P4.6「可互动家具」定的：改它等于改全城的殿内亮度
    expect(DEFAULT_LIGHT_RIG.on).toEqual({ lamp: 92, wash: 72, ambient: 0.85, shade: 1.5 });
    expect(DEFAULT_LIGHT_RIG.off).toEqual({ lamp: 0, wash: 0, ambient: 0.3, shade: 0.08 });
  });

  it('没写 brightness 的殿拿到的就是默认灯架本体（不是等价副本）', () => {
    const theme = realTheme();
    expect(theme.brightness).toBeUndefined();
    expect(interiorLightRig(theme)).toBe(DEFAULT_LIGHT_RIG);
  });

  it('写了 brightness 就按系数缩放拨亮那一档', () => {
    const rig = interiorLightRig({ ...realTheme(), brightness: 0.5 });
    expect(rig.on.lamp).toBe(46);
    expect(rig.on.wash).toBe(36);
    expect(rig.on.ambient).toBeCloseTo(0.425, 5);
    // 灯罩自发光同乘：否则灯罩亮着却照不亮东西，看着像贴纸
    expect(rig.on.shade).toBeCloseTo(0.75, 5);
  });

  it('拨暗那一档不跟着缩放（"暂时不要光"不该因为某殿更亮而变亮）', () => {
    const rig = interiorLightRig({ ...realTheme(), brightness: 1.6 });
    expect(rig.off).toBe(DEFAULT_LIGHT_RIG.off);
  });

  it('亮度系数夹进合法区间，越界与非法值按 1 处理', () => {
    expect(resolveBrightness({ ...realTheme(), brightness: 5 })).toBe(BRIGHTNESS_RANGE.max);
    expect(resolveBrightness({ ...realTheme(), brightness: 0.01 })).toBe(BRIGHTNESS_RANGE.min);
    expect(resolveBrightness({ ...realTheme(), brightness: Number.NaN })).toBe(1);
    expect(resolveBrightness(realTheme())).toBe(1);
  });

  it('32 座殿都能解析出两档灯架，且拨暗时点光与洗墙一定是 0', () => {
    for (const [key, theme] of Object.entries(INTERIOR_THEMES)) {
      const rig = interiorLightRig(theme);
      expect(rig.on.lamp, key).toBeGreaterThan(0);
      expect(rig.off.lamp, key).toBe(0);
      expect(rig.off.wash, key).toBe(0);
      // 拨暗不是全黑：环境光留一点，仍要看得见路
      expect(rig.off.ambient, key).toBeGreaterThan(0);
    }
  });

  it('brightness 越界在校验里报（而不是等到 dial 出来一块黑）', () => {
    const issues = validateInteriorTheme('shushu-hall', broken({ brightness: 3 }));
    expect(issues.join('\n')).toContain('brightness');
  });

  it('brightness 合法时不报', () => {
    expect(validateInteriorTheme('shushu-hall', broken({ brightness: 0.8 }))).toEqual([]);
  });
});
