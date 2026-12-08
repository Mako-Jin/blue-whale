import { describe, expect, it } from 'vitest';
import { HALL_MODEL_FILES } from './city-assets';
import {
  INTERIOR_PROP_KINDS,
  INTERIOR_THEMES,
  type InteriorBackdrop,
  hasInteriorTheme,
  interiorTheme,
} from './interior-themes';
import { MAIN_HALL, PALACES, SIDE_HALLS } from './layout';

/** 皇城 11 座：数枢殿 + 八中枢配殿 + 典籍阁 / 玉衡阁 */
const ROYAL_KEYS = new Set([
  'shushu-hall',
  'shumi-hall',
  'duzhi-hall',
  'cangshu-hall',
  'shichen-hall',
  'zhengshi-hall',
  'kaogong-hall',
  'tongzheng-hall',
  'qiju-hall',
  'dianji-pavilion',
  'yuheng-pavilion',
]);

/** 内城 12 坊 */
const DISTRICT_KEYS = new Set([
  'hubu-hall',
  'jiangzuo-bureau',
  'yingzao-bureau',
  'mengfu-hall',
  'xuanfu-court',
  'gongbu-hall',
  'libu-hall',
  'libu-ritual-hall',
  'bingbu-hall',
  'hanlin-academy',
  'xingtan-hall',
  'shibosi-hall',
]);

const BACKDROPS = new Set<InteriorBackdrop>([
  'royal-court',
  'royal-axis',
  'royal-garden',
  'district-yard',
  'district-lane',
  'outer-street',
  'outer-stage',
  'outer-observatory',
]);

const PROP_KINDS = new Set<string>(INTERIOR_PROP_KINDS);

describe('INTERIOR_THEMES 主题表', () => {
  it('布局里每一座可进入建筑都登记了主题', () => {
    const layoutKeys = [MAIN_HALL, ...SIDE_HALLS, ...PALACES].map((h) => h.nodeKey);
    const missing = layoutKeys.filter((key) => !hasInteriorTheme(key));
    expect(missing).toEqual([]);
  });

  it('模型注册表与主题表一一对应（新增建筑不得只登记一半）', () => {
    const modelKeys = new Set(Object.keys(HALL_MODEL_FILES));
    const themeKeys = new Set(Object.keys(INTERIOR_THEMES));
    expect([...themeKeys].filter((key) => !modelKeys.has(key))).toEqual([]);
    expect([...modelKeys].filter((key) => !themeKeys.has(key))).toEqual([]);
  });

  it('分区与建筑层级一致：皇城 11 / 内城 12 / 外城 9', () => {
    for (const key of ROYAL_KEYS) expect(interiorTheme(key).zone).toBe('royal');
    for (const key of DISTRICT_KEYS) expect(interiorTheme(key).zone).toBe('district');
    const outer = Object.values(INTERIOR_THEMES).filter((t) => t.zone === 'outer');
    expect(outer).toHaveLength(9);
  });

  it('每殿至少一件主题陈设，且陈设 id、背景 id 都在白名单内', () => {
    for (const theme of Object.values(INTERIOR_THEMES)) {
      expect(theme.props.length).toBeGreaterThanOrEqual(1);
      expect(new Set(theme.props).size).toBe(theme.props.length);
      for (const prop of theme.props) {
        expect(PROP_KINDS.has(prop)).toBe(true);
      }
      expect(BACKDROPS.has(theme.backdrop)).toBe(true);
      expect(theme.hint.length).toBeGreaterThan(0);
    }
  });

  it('九中枢殿各落三件主题陈设（P1.7 3D 落位）', () => {
    const nine = [...ROYAL_KEYS].filter((key) => !key.endsWith('-pavilion'));
    expect(nine).toHaveLength(9);
    for (const key of nine) {
      const theme = interiorTheme(key);
      expect(theme.props, key).toHaveLength(3);
      expect(new Set(theme.props).size, key).toBe(3);
    }
  });

  it('九中枢殿各有一个不重复的记忆点（不能两殿同一套陈设）', () => {
    const seen = new Set<string>();
    for (const key of ROYAL_KEYS) {
      const signature = [...interiorTheme(key).props].sort().join('+');
      expect(seen.has(signature)).toBe(false);
      seen.add(signature);
    }
  });

  /* brightness 是"这殿该更暗"的唯一入口（P5.1）。钉两条：
     ① 谁该暗是**登记在案**的，不能靠某次手滑给全城调暗；
     ② 其余殿必须没有 brightness —— 默认 1 等于改造前的视觉，不该悄悄漂移。 */
  it('该更暗的殿是登记在案的三座（藏书 / 典籍 / 观星），其余殿一律不写 brightness', () => {
    const dim = Object.entries(INTERIOR_THEMES)
      .filter(([, theme]) => theme.brightness !== undefined)
      .map(([key]) => key)
      .sort();
    expect(dim).toEqual(['cangshu-hall', 'dianji-pavilion', 'guanxing-stage']);
    for (const key of ['cangshu-hall', 'dianji-pavilion']) {
      // 纸墨库房：暗一档就够，别暗到看不见书格
      expect(INTERIOR_THEMES[key].brightness).toBe(0.8);
    }
    // 观星台最暗：灯全开看不见星象盘
    expect(INTERIOR_THEMES['guanxing-stage'].brightness).toBe(0.7);
  });

  it('未登记的 nodeKey 兜底为庶务厅，不抛异常也不空白', () => {
    const theme = interiorTheme('no-such-hall');
    expect(theme.key).toBe('fallback');
    expect(theme.props.length).toBeGreaterThan(0);
    expect(theme.backdrop).toBe('district-yard');
  });
});
