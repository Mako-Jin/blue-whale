/**
 * 外城接驳石板路：从九处外城殿宇的入口石（r=80）铺到殿前台基前缘（r≈88），
 * 并在靠城心一侧立一块指路牌。
 *
 * <p>此前外城九处只是散在草地上的殿宇：传送门落在环路上，可从环路望过去
 * 看不出「从哪儿进去」。铺一条 3.2 米宽的石板路，把入口石与殿门连起来，
 * 是最便宜的空间引导。</p>
 *
 * <p>路面只到殿前：起点 r=80 已在环城市集（r≈76）之外，不经坊墙、不进碰撞，
 * 也不会把外城通行带切成小块。全部构件随外城装饰组按材质合批。</p>
 */

import * as THREE from 'three';
import { DISTRICTS, PALACES } from './layout';

export interface OuterPathMaterials {
  /** 石板 */
  stone: THREE.Material;
  /** 深色石：错缝石板与两侧牙石 */
  stoneDark: THREE.Material;
  /** 木作：指路牌杆 */
  wood: THREE.Material;
  /** 描金：牌面压顶 */
  gold: THREE.Material;
}

export interface OuterPathOptions {
  /**
   * 指路牌牌面材质；给定殿名，返回带字材质。
   *
   * <p>做成注入而不是在本模块里直接画 Canvas：牌面要写字，需要 DOM canvas，
   * 而本模块的单测跑在 node 环境。调用方（city.ts）用 plaqueTexture 生成，
   * 单测传一块纯色材质即可。</p>
   */
  plaque?: (name: string) => THREE.Material;
}

/** 路宽的一半（总宽 3.2 米） */
const PATH_HALF_WIDTH = 1.6;

export function createOuterPaths(
  mats: OuterPathMaterials,
  opts: OuterPathOptions = {},
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'outer-paths';

  const inner = new Set(DISTRICTS.map((d) => d.nodeKey));

  const add = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    yaw = 0,
  ): void => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.rotation.y = yaw;
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    group.add(mesh);
  };

  for (const p of PALACES) {
    // 内城十二坊已有坊墙与坊门，不再铺接驳路
    if (inner.has(p.nodeKey)) continue;

    // 殿前台基前缘：与 createPalace 的台基尺寸同一算法
    const halfDepth = ((p.d + 9) / 2) * p.scale;
    const frontX = p.x + Math.sin(p.yaw) * halfDepth;
    const frontZ = p.z + Math.cos(p.yaw) * halfDepth;

    const dx = frontX - p.portal.x;
    const dz = frontZ - p.portal.z;
    const len = Math.hypot(dx, dz);
    if (!(len > 1)) continue;

    const yaw = Math.atan2(dx, dz);

    /* ---- 错缝石板：一段一块，深浅交替 ---- */
    const tiles = Math.max(1, Math.round(len / 1.7));
    const seg = len / tiles;
    for (let i = 0; i < tiles; i += 1) {
      const t = (i + 0.5) / tiles;
      add(
        new THREE.BoxGeometry(PATH_HALF_WIDTH * 2, 0.06, Math.max(0.4, seg - 0.08)),
        i % 2 === 0 ? mats.stone : mats.stoneDark,
        p.portal.x + dx * t,
        0.03,
        p.portal.z + dz * t,
        yaw,
      );
    }

    /* ---- 两侧牙石 ---- */
    const perpX = Math.cos(yaw);
    const perpZ = -Math.sin(yaw);
    for (const side of [-1, 1]) {
      add(
        new THREE.BoxGeometry(0.16, 0.05, len),
        mats.stoneDark,
        p.portal.x + dx / 2 + perpX * PATH_HALF_WIDTH * side,
        0.025,
        p.portal.z + dz / 2 + perpZ * PATH_HALF_WIDTH * side,
        yaw,
      );
    }

    /* ---- 指路牌：立在入口石右后侧，牌面朝向城心 ---- */
    const sx = p.portal.x + perpX * 2.3 - (dx / len) * 0.8;
    const sz = p.portal.z + perpZ * 2.3 - (dz / len) * 0.8;
    add(new THREE.BoxGeometry(0.56, 0.26, 0.56), mats.stoneDark, sx, 0.13, sz, yaw);
    add(new THREE.BoxGeometry(0.15, 2.35, 0.15), mats.wood, sx, 1.3, sz, yaw);
    add(new THREE.BoxGeometry(1.15, 0.44, 0.07), mats.wood, sx, 2.15, sz, yaw);
    add(new THREE.BoxGeometry(1.21, 0.06, 0.09), mats.gold, sx, 2.36, sz, yaw);

    // 牌面朝城心（本地 -z），让从城里走出来的玩家先看到殿名
    if (opts.plaque) {
      const plaque = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 0.4), opts.plaque(p.name));
      plaque.position.set(
        sx - Math.sin(yaw) * 0.04,
        2.15,
        sz - Math.cos(yaw) * 0.04,
      );
      plaque.rotation.y = yaw + Math.PI;
      group.add(plaque);
    }
  }

  return group;
}
