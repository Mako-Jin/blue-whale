/**
 * 外墙角楼与马面：把一圈「直墙 + 垛口」补成有棱线的城防。
 *
 * <p>改造前外城墙就是四面笔直的墙，四角只有墙段相交，读不出「城」的转角。
 * 这里补两件最常见的城防构件：</p>
 * <ul>
 *   <li><b>角楼</b>：四角各一座 12×12 的墩台，台上立红身金瓦的方亭；</li>
 *   <li><b>马面</b>：每面墙两座向外凸出的墩台，台顶带垛口，间距约 110 米。</li>
 * </ul>
 *
 * <p>尺寸全部贴住护城河内岸（116 米）：角楼墩台外缘正好落在岸线，马面前缘
 * 115.8 米，不压水面。全部为静态几何，随 {@code cityGroup} 合批；玩家被限制
 * 在 {@code OUTER - 4} 以内，够不到这些构件，不进碰撞与寻路。</p>
 */

import * as THREE from 'three';
import { CITY_GEOMETRY } from './layout';

export interface WallDecorMaterials {
  /** 墩台整石 */
  ashlar: THREE.Material;
  /** 压顶与垛口 */
  wallDark: THREE.Material;
  /** 角楼红身 */
  red: THREE.Material;
  /** 描金腰线 / 宝顶 */
  gold: THREE.Material;
  /** 角楼瓦顶 */
  roof: THREE.Material;
}

/** 马面沿墙间距（从城门中心向两侧各 55 米） */
const BASTION_ALONG = 55;
/** 马面尺寸：沿墙 8 米、外凸 4.5 米 */
const BASTION_W = 8;
const BASTION_D = 4.5;

export function createWallDecor(mats: WallDecorMaterials): THREE.Group {
  const group = new THREE.Group();
  group.name = 'wall-decor';

  const OUTER = CITY_GEOMETRY.outerWall;
  // 墙外皮：110 + 3.2 / 2 = 111.6；马面嵌入墙身 0.3 米，避免出现接缝
  const face = OUTER + CITY_GEOMETRY.wallThickness.outer / 2;
  const bastionZ = face + BASTION_D / 2 - 0.3;

  const mesh = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
  ): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
    return m;
  };
  const box = (
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
  ): THREE.Mesh => mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z);

  /* ---------------------------------------------------------------- 四座角楼 */
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const cx = sx * OUTER;
      const cz = sz * OUTER;

      // 墩台：外缘正好压住护城河内岸（116）
      box(12, 11, 12, mats.ashlar, cx, 5.5, cz);
      box(12.6, 0.7, 12.6, mats.wallDark, cx, 11.35, cz);

      // 台顶垛口：四边各 4 个
      const e = 5.75;
      for (const off of [-4.2, -1.4, 1.4, 4.2]) {
        box(1.2, 1.0, 0.5, mats.wallDark, cx + off, 12.2, cz + sz * e);
        box(0.5, 1.0, 1.2, mats.wallDark, cx + sx * e, 12.2, cz + off);
      }

      // 楼身：红墙、金腰线、出檐
      box(9.2, 2.4, 9.2, mats.red, cx, 12.9, cz);
      box(9.6, 0.24, 9.6, mats.gold, cx, 14.22, cz);
      box(10.6, 0.34, 10.6, mats.wallDark, cx, 14.5, cz);

      // 四坡瓦顶（四棱锥旋转 45°，与方亭对齐）
      const roofGeo = new THREE.ConeGeometry(9.4, 3.4, 4);
      roofGeo.rotateY(Math.PI / 4);
      mesh(roofGeo, mats.roof, cx, 16.0, cz);

      // 宝顶
      mesh(new THREE.CylinderGeometry(0.12, 0.24, 1.0, 8), mats.gold, cx, 18.2, cz);
      mesh(new THREE.SphereGeometry(0.3, 10, 8), mats.gold, cx, 18.85, cz);
    }
  }

  /* ---------------------------------------------------------------- 八座马面 */
  /* 南 / 北两面沿 x 排布，东 / 西两面沿 z 排布；每面两座，避开正门。 */
  for (const along of [-BASTION_ALONG, BASTION_ALONG]) {
    for (const [sx, sz] of [
      [0, 1],
      [0, -1],
      [1, 0],
      [-1, 0],
    ]) {
      const x = sx === 0 ? along : sx * bastionZ;
      const z = sz === 0 ? along : sz * bastionZ;
      const w = sx === 0 ? BASTION_W : BASTION_D;
      const d = sz === 0 ? BASTION_W : BASTION_D;

      box(w, 10.5, d, mats.ashlar, x, 5.25, z);
      box(w + 0.6, 0.55, d + 0.6, mats.wallDark, x, 10.75, z);

      // 外缘三个垛口
      for (const off of [-2.6, 0, 2.6]) {
        if (sx === 0) {
          box(1.4, 1.0, 0.45, mats.wallDark, x + off, 11.6, z + sz * (BASTION_D / 2 - 0.22));
        } else {
          box(0.45, 1.0, 1.4, mats.wallDark, x + sx * (BASTION_D / 2 - 0.22), 11.6, z + off);
        }
      }
    }
  }

  return group;
}
