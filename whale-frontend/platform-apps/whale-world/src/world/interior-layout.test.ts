import { describe, expect, it } from 'vitest';

import cityLayout from './city-layout.json';
import schema from './interior-layout.schema.json';
import {
  validateInteriorLayout,
  validateInteriorLayouts,
  type InteriorLayout,
} from './interior-layout';
import { INTERIOR_PROP_KINDS } from './interior-themes';

/** 分区映射：city-layout 父节点 → 四级分区 */
const ZONE_BY_PARENT: Record<string, InteriorLayout['zone']> = {
  'royal-city': 'royal',
  'inner-city': 'inner',
  'outer-city': 'outer',
};

type CityNode = { nodeKey: string; nodeType: string; parentKey: string | null };

const cityNodes = (cityLayout as { buildings: CityNode[] }).buildings;
const zoneByNode = new Map<string, InteriorLayout['zone']>();
for (const node of cityNodes) {
  if (node.nodeType !== 'BUILDING' || !node.parentKey) {
    continue;
  }
  const zone = ZONE_BY_PARENT[node.parentKey];
  if (zone) {
    zoneByNode.set(node.nodeKey, zone);
  }
}

const layoutModules = import.meta.glob('./interior-layouts/*.json', {
  eager: true,
  import: 'default',
}) as Record<string, unknown>;

const layouts = Object.entries(layoutModules).map(([source, data]) => ({ source, data }));
const sample = structuredClone(
  layoutModules['./interior-layouts/shushu-hall.json'],
) as InteriorLayout;

describe('interior-layout schema', () => {
  it('示例与全部已登记布局通过校验', () => {
    expect(layouts.length).toBeGreaterThan(0);
    expect(validateInteriorLayouts(layouts)).toEqual([]);
    expect(validateInteriorLayout(sample)).toEqual([]);
  });

  it('每份布局的 nodeKey 与分区都能在 city-layout 中对上', () => {
    for (const { source, data } of layouts) {
      const layout = data as InteriorLayout;
      expect(zoneByNode.get(layout.nodeKey), `${source} 的 nodeKey`).toBe(layout.zone);
    }
  });

  it('schema 的陈设枚举与 INTERIOR_PROP_KINDS 保持同步', () => {
    const schemaKinds = schema.$defs.prop.properties.kind.enum as string[];
    expect([...schemaKinds].sort()).toEqual([...INTERIOR_PROP_KINDS].sort());
  });

  it('数枢殿为 S 级：前厅 / 公案 / 后室 / 耳房齐全，门外是皇城中轴', () => {
    expect(sample.grade).toBe('S');
    const kinds = sample.rooms.map((room) => room.kind);
    for (const kind of ['front-hall', 'office', 'back-room', 'side-room'] as const) {
      expect(kinds).toContain(kind);
    }
    expect(sample.backdrop).toBe('royal-axis');
  });

  it('皇城九中枢殿内景齐全，且每殿 3 个记忆点', () => {
    const royalHalls = layouts
      .map(({ data }) => data as InteriorLayout)
      .filter(
        (layout) =>
          layout.zone === 'royal' &&
          !['dianji-pavilion', 'yuheng-pavilion'].includes(layout.nodeKey),
      );
    expect(royalHalls.map((layout) => layout.nodeKey).sort()).toEqual(
      [
        'cangshu-hall',
        'duzhi-hall',
        'kaogong-hall',
        'qiju-hall',
        'shichen-hall',
        'shumi-hall',
        'shushu-hall',
        'tongzheng-hall',
        'zhengshi-hall',
      ].sort(),
    );
    for (const layout of royalHalls) {
      expect(layout.memoryPoints, `${layout.nodeKey} 记忆点`).toHaveLength(3);
    }
  });

  it('内城十二坊主宅内景齐全：B 级、前厅入口、公案屏风、3 个记忆点', () => {
    const districtHalls = layouts
      .map(({ data }) => data as InteriorLayout)
      .filter((layout) => layout.zone === 'inner');
    expect(districtHalls.map((layout) => layout.nodeKey).sort()).toEqual(
      [
        'bingbu-hall',
        'gongbu-hall',
        'hanlin-academy',
        'hubu-hall',
        'jiangzuo-bureau',
        'libu-hall',
        'libu-ritual-hall',
        'mengfu-hall',
        'shibosi-hall',
        'xingtan-hall',
        'xuanfu-court',
        'yingzao-bureau',
      ].sort(),
    );
    for (const layout of districtHalls) {
      expect(layout.grade, layout.nodeKey).toBe('B');
      expect(layout.entrance.roomId, layout.nodeKey).toBe('front-hall');
      expect(layout.screen?.roomId, layout.nodeKey).toBe('office');
      expect(layout.memoryPoints, layout.nodeKey).toHaveLength(3);
      expect(layout.props.length, layout.nodeKey).toBeGreaterThanOrEqual(1);
    }
  });
});

describe('interior-layout 非法配置', () => {
  it('拒绝未知陈设', () => {
    const layout = structuredClone(sample);
    layout.props[0] = { ...layout.props[0], kind: 'hologram' as never };
    expect(validateInteriorLayout(layout).join('\n')).toContain('props/0/kind');
  });

  it('拒绝重复房间 id', () => {
    const layout = structuredClone(sample);
    layout.rooms[1] = { ...layout.rooms[1], id: layout.rooms[0].id };
    expect(validateInteriorLayout(layout).join('\n')).toContain('重复');
  });

  it('拒绝入口房间不存在', () => {
    const layout = structuredClone(sample);
    layout.entrance.roomId = 'missing-room';
    expect(validateInteriorLayout(layout).join('\n')).toContain('entrance.roomId');
  });

  it('拒绝陈设引用不存在房间', () => {
    const layout = structuredClone(sample);
    layout.props[0] = { ...layout.props[0], roomId: 'missing-room' };
    expect(validateInteriorLayout(layout).join('\n')).toContain('props/0/roomId');
  });

  it('拒绝非正尺寸', () => {
    const layout = structuredClone(sample);
    layout.dimensions.widthM = 0;
    expect(validateInteriorLayout(layout).join('\n')).toContain('dimensions/widthM');
  });

  it('非 D 级缺少 3 个记忆点时拒绝', () => {
    const layout = structuredClone(sample);
    layout.memoryPoints = layout.memoryPoints.slice(0, 2);
    expect(validateInteriorLayout(layout).join('\n')).toContain('memoryPoints');
  });

  it('拒绝重复 nodeKey', () => {
    const errors = validateInteriorLayouts([
      { source: 'a.json', data: structuredClone(sample) },
      { source: 'b.json', data: structuredClone(sample) },
    ]);
    expect(errors.join('\n')).toContain('重复');
  });

  it('分区与 city-layout 不一致时能被发现', () => {
    const layout = structuredClone(sample);
    layout.zone = 'outer';
    expect(zoneByNode.get(layout.nodeKey)).not.toBe(layout.zone);
  });
});
