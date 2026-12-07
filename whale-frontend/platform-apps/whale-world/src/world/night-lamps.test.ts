/**
 * 夜景灯位表：落位规则的边界（不要插进城墙/皇城/坊台基里）。
 *
 * <p>这些断言都是「站上去会穿模」或「灯白白浪费」的具体情形，实机看不出来
 * ——一排灯里混进一盏插在墙里的，夜里只会少一格亮。</p>
 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  LAMP_OFFSET,
  LAMP_STONE_EMISSIVE,
  LAMP_WOOD_EMISSIVE,
  collectLampSlots,
  createCityLampField,
} from './night-lamps';

const GEO = { outerWall: 110, innerWall: 58, ringRoadRadius: 76, royalWall: 30 };
const slots = collectLampSlots(GEO);
const dist = (s: { x: number; z: number }) => Math.hypot(s.x, s.z);

describe('night-lamps 落位', () => {
  it('南北中轴两侧都有灯，横向偏移一致（灯柱在御道边、不压路面中线）', () => {
    const axis = slots.filter((s) => Math.abs(s.x - LAMP_OFFSET) < 0.01 && s.z !== 0);
    expect(axis.length).toBeGreaterThanOrEqual(8);
    expect(slots.some((s) => Math.abs(s.x + LAMP_OFFSET) < 0.01 && s.z > 20)).toBe(true);
  });

  it('东西御道也排了灯（原先只有中轴一条街有灯，夜里东西向全黑）', () => {
    const cross = slots.filter((s) => Math.abs(s.z - LAMP_OFFSET) < 0.01 && Math.abs(s.x) > 20);
    expect(cross.length).toBeGreaterThanOrEqual(8);
  });

  it('没有灯掉进皇城里（皇城广场只在外圈 r=40 上）', () => {
    expect(slots.filter((s) => dist(s) < GEO.royalWall + 4).length).toBe(0);
  });

  it('没有灯插进内城墙带（轴线方向 innerWall±10 一律跳过）', () => {
    /* 只看贴着轴线的那两排（|x|<12 看 z，|z|<12 看 x）：环城路那 12 盏本来就在
       坊间空档里，横坐标落在 48~68 是正常的，不是「插进墙」。 */
    const axisOnly = slots.filter((s) => Math.abs(s.x) < 12 || Math.abs(s.z) < 12);
    const inBand = axisOnly.filter((s) => {
      const along = Math.abs(s.x) < 12 ? Math.abs(s.z) : Math.abs(s.x);
      return along > GEO.innerWall - 10 && along < GEO.innerWall + 10;
    });
    expect(inBand.length).toBe(0);
  });

  it('灯都在墙内侧留白范围内，不会穿出外墙', () => {
    expect(slots.every((s) => Math.max(Math.abs(s.x), Math.abs(s.z)) <= GEO.outerWall - 6)).toBe(
      true,
    );
  });

  it('环城路 24 盏（十二个坊间空档各两盏），都在 r=76 上', () => {
    const ring = slots.filter((s) => Math.abs(dist(s) - GEO.ringRoadRadius) < 0.05);
    expect(ring.length).toBe(24);
    /* 十二坊落在 15°+30k；灯在 30k±8°，与最近坊心至少差 7°（坊只占 ±3.6°） */
    for (const s of ring) {
      const deg = (Math.atan2(s.z, s.x) * 180) / Math.PI;
      const toDistrict = (((deg - 15) % 30) + 30) % 30;
      const gap = Math.min(toDistrict, 30 - toDistrict);
      expect(gap).toBeGreaterThan(3.6);
    }
  });

  it('没有重复灯位（路口不会叠两根柱子）', () => {
    const keys = new Set(slots.map((s) => `${s.x.toFixed(1)},${s.z.toFixed(1)}`));
    expect(keys.size).toBe(slots.length);
  });

  it('总量够密：全城 40 盏以上（改前只有中轴 14 盏）', () => {
    expect(slots.length).toBeGreaterThanOrEqual(40);
  });
});

/** 造一套场景侧输入：共享材质由「场景」给，灯场只许克隆不许改原件 */
function buildField() {
  const host = new THREE.Scene();
  const stone = new THREE.MeshStandardMaterial();
  const wood = new THREE.MeshStandardMaterial();
  const paper = new THREE.MeshBasicMaterial();
  const field = createCityLampField({
    host,
    geo: GEO,
    stone,
    wood,
    paper,
    useModel: false,
    modelBase: '/models',
  });
  return { host, stone, wood, paper, field };
}

function named(root: THREE.Object3D, key: string): THREE.Object3D | undefined {
  return root.getObjectByName(key);
}

describe('night-lamps 城市场景装配（P5.2 第二十片）', () => {
  it('灯场直接挂到场景（光池加法混合，不进静态合批）', () => {
    const { host, field } = buildField();
    expect(field.root.parent).toBe(host);
    expect(field.root.name).toBe('bww-lamps');
    expect(named(field.root, 'prop-lamp-pools')).toBeTruthy();
  });

  it('木件/石座是灯的专用副本，带夜间自发光；共享材质不被污染', () => {
    const { stone, wood, field } = buildField();

    const woodMesh = named(field.root, 'prop-lamp-wood') as THREE.InstancedMesh;
    const stoneMesh = named(field.root, 'prop-lamp-stone') as THREE.InstancedMesh;
    expect(woodMesh.material).not.toBe(wood);
    expect(stoneMesh.material).not.toBe(stone);

    /* 没自发光时只看得见悬空的灯笼，柱子全黑；这两份颜色就是那一版的修正 */
    expect((woodMesh.material as THREE.MeshStandardMaterial).emissive.getHex()).toBe(
      LAMP_WOOD_EMISSIVE,
    );
    expect((stoneMesh.material as THREE.MeshStandardMaterial).emissive.getHex()).toBe(
      LAMP_STONE_EMISSIVE,
    );
    /* 原件必须保持纯黑：共享 matWood 一旦点亮，全城木构一起发光 */
    expect(wood.emissive.getHex()).toBe(0x000000);
    expect(stone.emissive.getHex()).toBe(0x000000);
  });

  it('纸罩共享同一份材质（昼夜变色只改这一处）', () => {
    const { paper, field } = buildField();
    const paperMesh = named(field.root, 'prop-lamp-paper') as THREE.InstancedMesh;
    expect(paperMesh.material).toBe(paper);
  });

  it('setNight 控制光池与灯晕显隐、柱身自发光强度，dispose 可重复调用不抛', () => {
    const { field } = buildField();
    /* 显隐开关在光池的组节点上（mesh 自己恒可见），关灯时整组一起收 */
    const pools = (named(field.root, 'prop-lamp-pools') as THREE.Object3D).parent as THREE.Object3D;
    const halos = named(field.root, 'lamp-halos') as THREE.Object3D;
    const woodMat = (named(field.root, 'prop-lamp-wood') as THREE.InstancedMesh)
      .material as THREE.MeshStandardMaterial;
    const stoneMat = (named(field.root, 'prop-lamp-stone') as THREE.InstancedMesh)
      .material as THREE.MeshStandardMaterial;

    field.setNight(0);
    expect(pools.visible).toBe(false);
    expect(halos.visible).toBe(false);
    /* 白天仍留一点底色：全灭会让柱身变成一根纯黑剪影 */
    expect(woodMat.emissiveIntensity).toBeCloseTo(0.15, 6);
    expect(stoneMat.emissiveIntensity).toBeCloseTo(0.1, 6);

    field.setNight(1);
    expect(pools.visible).toBe(true);
    expect(halos.visible).toBe(true);
    expect(woodMat.emissiveIntensity).toBeCloseTo(1.0, 6);
    expect(stoneMat.emissiveIntensity).toBeCloseTo(0.55, 6);

    expect(() => field.dispose()).not.toThrow();
  });
});
