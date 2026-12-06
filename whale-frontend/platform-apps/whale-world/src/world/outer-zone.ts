/**
 * 外城四区（P3.1）：把九处外城殿宇归入娱乐 / 驿传 / 观象 / 学园四片地块，
 * 用地面色块、两侧矮栏与区旗把「散落在草地上的九座小屋」读成四处分区。
 *
 * <p>外城带只有一条环路，围出四面封闭的院墙会把通行带切成互不连通的小块
 * （见 {@code layout.ts} 对坊墙只服务内城的说明）。所以这里刻意不围四面：
 * 每处殿宇只铺一块前凸的地块，左右两侧立矮栏与界石，前后留空；玩家沿环路
 * 仍可自由穿行，但从颜色、栏木与区旗上能立刻分辨「这一段属于哪一区」。</p>
 *
 * <p>坐标与 {@code outer-decor.ts} 一致：局部原点在殿中心，+z 朝城心（殿门
 * 方向）；调用方把本组挂在按殿位姿摆放的父组下。全部为静态几何，随外城
 * 装饰组合批。</p>
 */

import * as THREE from 'three';

export type OuterZoneKey = 'entertainment' | 'courier' | 'observatory' | 'academy';

export interface OuterZoneDef {
  key: OuterZoneKey;
  name: string;
  nodeKeys: readonly string[];
}

/** 四区归类：顺序与 {@code outer-decor.ts} 的 OUTER_NODE_KEYS 对应 */
export const OUTER_ZONES: readonly OuterZoneDef[] = [
  {
    key: 'entertainment',
    name: '娱乐区',
    nodeKeys: ['yuefang-stage', 'yingxi-stage', 'qingyi-stage'],
  },
  { key: 'courier', name: '驿传区', nodeKeys: ['youyi-stage', 'chuanxin-stage'] },
  { key: 'observatory', name: '观象区', nodeKeys: ['guanxing-stage', 'yutu-stage'] },
  { key: 'academy', name: '学园区', nodeKeys: ['zhinang-stage', 'wenku-stage'] },
];

/** 按 nodeKey 查所属分区；非外城节点返回 undefined */
export function outerZoneOf(nodeKey: string): OuterZoneDef | undefined {
  return OUTER_ZONES.find((zone) => zone.nodeKeys.includes(nodeKey));
}

export interface OuterZoneMaterials {
  /** 四区地面色块与区旗布面（同区共用一块材质） */
  zone: Record<OuterZoneKey, THREE.Material>;
  /** 界石与栏柱 */
  edge: THREE.Material;
  /** 栏木与旗杆 */
  wood: THREE.Material;
  /** 旗顶与牌面压边 */
  gold: THREE.Material;
}

export interface OuterZoneSpec {
  nodeKey: string;
  /** 台基半宽（(w+9)/2×scale，与 palace.ts 同构） */
  halfW: number;
  /** 台基半深 */
  halfD: number;
}

export interface OuterZoneOptions {
  /** 区名牌面材质；写字需要 DOM canvas，由调用方注入，单测可省略 */
  sign?: (name: string) => THREE.Material;
}

/** 地块在殿两侧与后方各外扩多少米 */
const PAD_X = 3.5;
const PAD_BACK = 2.0;
/** 地块向城心方向铺出的前庭长度 */
const PAD_APRON = 4.5;

export function createOuterZone(
  mats: OuterZoneMaterials,
  spec: OuterZoneSpec,
  opts: OuterZoneOptions = {},
): THREE.Group {
  const group = new THREE.Group();
  group.name = `outer-zone-${spec.nodeKey}`;
  const zone = outerZoneOf(spec.nodeKey);
  if (!zone) return group;

  const { halfW, halfD } = spec;
  const cloth = mats.zone[zone.key];

  const add = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    castShadow = true,
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  const box = (
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    castShadow = true,
  ): THREE.Mesh => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z, castShadow);

  /* ---------------------------------------------------------------- 地块与边石 */
  const parcelW = (halfW + PAD_X) * 2;
  const parcelD = halfD * 2 + PAD_BACK + PAD_APRON;
  const parcelZ = (PAD_APRON - PAD_BACK) / 2;
  // 薄板压在地形上：顶面 0.03 米，低于接驳路石板（0.06 米）
  box(parcelW, 0.03, parcelD, cloth, 0, 0.015, parcelZ, false);

  // 左右与后缘压边，前缘留给接驳路与玩家进出
  for (const sx of [-1, 1]) {
    box(0.18, 0.06, parcelD, mats.edge, sx * (halfW + PAD_X - 0.09), 0.045, parcelZ, false);
  }
  box(parcelW, 0.06, 0.18, mats.edge, 0, 0.045, -(halfD + PAD_BACK) + 0.09, false);

  /* ---------------------------------------------------------------- 两侧矮栏 */
  /* 只做左右两道，沿殿的进深方向；前后留空，不切断沿环路的动线。 */
  const fenceX = halfW + PAD_X - 0.5;
  const fenceZ0 = -(halfD + PAD_BACK) + 0.6;
  const fenceZ1 = halfD + PAD_APRON - 1.4;
  const fenceLen = fenceZ1 - fenceZ0;
  for (const sx of [-1, 1]) {
    const x = sx * fenceX;
    const posts = 5;
    for (let i = 0; i < posts; i += 1) {
      const z = fenceZ0 + (fenceLen * i) / (posts - 1);
      box(0.18, 0.86, 0.18, mats.edge, x, 0.43, z);
    }
    for (const y of [0.42, 0.74]) {
      box(0.08, 0.08, fenceLen, mats.wood, x, y, (fenceZ0 + fenceZ1) / 2);
    }
  }

  /* ---------------------------------------------------------------- 区旗 */
  /* 前缘左右各一杆：同区同色，相邻分区颜色不同，远处一眼能分出四片。 */
  for (const sx of [-1, 1]) {
    const fx = sx * (halfW + PAD_X - 1.1);
    const fz = halfD + PAD_APRON - 1.1;
    box(0.62, 0.2, 0.62, mats.edge, fx, 0.1, fz);
    add(new THREE.CylinderGeometry(0.05, 0.065, 3.4, 7), mats.wood, fx, 1.7, fz);
    box(0.24, 0.16, 0.24, mats.gold, fx, 3.45, fz, false);
    // 布面朝前（+z），挂在旗杆靠内一侧
    box(0.9, 1.5, 0.03, cloth, fx + sx * 0.48, 2.5, fz, false);
    box(0.96, 1.56, 0.02, mats.gold, fx + sx * 0.48, 2.5, fz - 0.03, false);

    if (opts.sign) {
      const plaque = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.42), opts.sign(zone.name));
      plaque.position.set(fx + sx * 0.48, 2.82, fz + 0.03);
      group.add(plaque);
    }
  }

  return group;
}
