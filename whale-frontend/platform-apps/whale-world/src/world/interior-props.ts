/**
 * 殿内主题陈设（程序化几何，按主题数据生成）。
 *
 * <p>每件陈设都只由盒体、圆柱、圆环拼成，按材质合批后一组主题通常只多出
 * 8–12 个 draw call。几何与 `interior.ts` 的厅壳共用同一套材质，换殿时只
 * 重建本组、不重建壳。</p>
 *
 * <p>约定：局部坐标原点在厅堂地面中心，+z 朝门（南）、-z 朝屏风（北）。
 * 所有陈设靠墙摆放，避免挡住「门 → 公案 → 屏风」的主视线。</p>
 */

import * as THREE from 'three';
import type { InteriorPropKind, InteriorTheme } from './interior-themes';

export interface PropMaterials {
  wood: THREE.Material;
  woodDark: THREE.Material;
  gold: THREE.Material;
  stone: THREE.Material;
  textile: THREE.Material;
  paper: THREE.Material;
  metal: THREE.Material;
  ceramic: THREE.Material;
  grain: THREE.Material;
  jade: THREE.Material;
  red: THREE.Material;
  redDark: THREE.Material;
  ember: THREE.Material;
  scrolls: THREE.Material[];
}

export interface PropLayout {
  /** 面阔 */
  w: number;
  /** 进深 */
  d: number;
  /** 檐高 */
  h: number;
}

/** 局部坐标碰撞盒（由 interior.ts 转成世界坐标） */
export interface LocalBlocker {
  x: number;
  z: number;
  hx: number;
  hz: number;
}

export type PutGeometry = (mat: THREE.Material, geo: THREE.BufferGeometry) => void;

/* ------------------------------------------------------------------ 几何 */

function boxG(
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  ry = 0,
): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  if (ry !== 0) g.rotateY(ry);
  g.translate(x, y, z);
  return g.toNonIndexed();
}

function cylG(
  rTop: number,
  rBottom: number,
  h: number,
  seg: number,
  x: number,
  y: number,
  z: number,
  rx = 0,
  rz = 0,
): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(rTop, rBottom, h, seg);
  if (rx !== 0) g.rotateX(rx);
  if (rz !== 0) g.rotateZ(rz);
  g.translate(x, y, z);
  return g.toNonIndexed();
}

function coneG(
  r: number,
  h: number,
  seg: number,
  x: number,
  y: number,
  z: number,
  ry = 0,
): THREE.BufferGeometry {
  const g = new THREE.ConeGeometry(r, h, seg);
  if (ry !== 0) g.rotateY(ry);
  g.translate(x, y, z);
  return g.toNonIndexed();
}

function sphereG(r: number, x: number, y: number, z: number, seg = 10): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(r, seg, Math.max(6, Math.floor(seg * 0.7)));
  g.translate(x, y, z);
  return g.toNonIndexed();
}

function torusG(
  r: number,
  tube: number,
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0,
): THREE.BufferGeometry {
  const g = new THREE.TorusGeometry(r, tube, 6, 18);
  if (rx !== 0) g.rotateX(rx);
  if (ry !== 0) g.rotateY(ry);
  if (rz !== 0) g.rotateZ(rz);
  g.translate(x, y, z);
  return g.toNonIndexed();
}

/* ------------------------------------------------------------------ 通用件 */

/** 一张案 / 桌（桌面 + 四腿）。 */
function table(
  x: number,
  z: number,
  w: number,
  d: number,
  h: number,
  mats: PropMaterials,
  put: PutGeometry,
): void {
  put(mats.wood, boxG(w, 0.12, d, x, h, z));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      put(
        mats.woodDark,
        boxG(0.12, h, 0.12, x + sx * (w / 2 - 0.16), h / 2, z + sz * (d / 2 - 0.16)),
      );
    }
  }
}

/** 后墙立柜：两具，皇家放卷轴、内城放罐与货、外城放书。 */
function backCabinet(
  x: number,
  z: number,
  variant: 'scroll' | 'jar' | 'book',
  mats: PropMaterials,
  put: PutGeometry,
): void {
  put(mats.wood, boxG(2.6, 3.4, 0.5, x, 1.7, z));
  put(mats.gold, boxG(2.7, 0.08, 0.56, x, 3.44, z));
  for (let i = 0; i < 4; i += 1) {
    const y = 0.55 + i * 0.82;
    put(mats.woodDark, boxG(2.3, 0.08, 0.42, x, y, z + 0.08));
    for (let j = 0; j < 7; j += 1) {
      const px = x - 0.95 + j * 0.31;
      if (variant === 'scroll') {
        put(
          mats.scrolls[(i + j) % mats.scrolls.length],
          cylG(0.1, 0.1, 0.62, 8, px, y + 0.36, z + 0.08),
        );
      } else if (variant === 'jar') {
        put(mats.ceramic, cylG(0.11, 0.14, 0.34, 8, px, y + 0.22, z + 0.08));
      } else {
        put(mats.paper, boxG(0.16, 0.4, 0.28, px, y + 0.25, z + 0.08));
        if ((i + j) % 3 === 0) {
          put(mats.textile, boxG(0.18, 0.42, 0.3, px, y + 0.26, z + 0.08));
        }
      }
    }
  }
}

/* ------------------------------------------------------------------ 陈设 */

/** 印信：案上三方印 + 朱砂盒 + 印架。 */
function propSeal(x: number, z: number, mats: PropMaterials, put: PutGeometry): LocalBlocker {
  table(x, z, 1.8, 0.95, 0.95, mats, put);
  for (let i = 0; i < 3; i += 1) {
    const px = x - 0.55 + i * 0.55;
    put(mats.gold, boxG(0.34, 0.22, 0.34, px, 1.13, z + 0.05));
    put(mats.gold, cylG(0.07, 0.09, 0.18, 8, px, 1.33, z + 0.05));
  }
  put(mats.red, boxG(0.46, 0.1, 0.42, x + 0.62, 1.07, z - 0.28));
  put(mats.wood, boxG(2.0, 0.12, 0.18, x, 1.55, z - 0.5));
  return { x, z, hx: 1.05, hz: 0.7 };
}

/** 钱柜：包铁木柜 + 铜锁 + 钱串 + 算盘。 */
function propCoffer(x: number, z: number, mats: PropMaterials, put: PutGeometry): LocalBlocker {
  put(mats.wood, boxG(1.6, 1.0, 1.0, x, 0.5, z));
  for (const y of [0.26, 0.74]) {
    put(mats.metal, boxG(1.66, 0.08, 1.06, x, y, z));
  }
  put(mats.metal, boxG(0.12, 1.02, 1.06, x, 0.5, z));
  put(mats.gold, boxG(0.2, 0.24, 0.1, x, 0.62, z + 0.53));
  for (let i = 0; i < 3; i += 1) {
    put(mats.gold, cylG(0.3, 0.3, 0.07, 10, x - 0.3 + i * 0.3, 1.03, z - 0.2));
  }
  put(mats.wood, boxG(0.92, 0.06, 0.42, x, 1.12, z + 0.16));
  for (let i = 0; i < 5; i += 1) {
    put(
      mats.gold,
      cylG(0.012, 0.012, 0.34, 6, x - 0.36 + i * 0.18, 1.16, z + 0.16, 0, Math.PI / 2),
    );
  }
  return { x, z, hx: 1.0, hz: 0.75 };
}

/** 卷轴书格：高柜 + 四层卷轴。 */
function propArchiveScrolls(
  x: number,
  z: number,
  mats: PropMaterials,
  put: PutGeometry,
): LocalBlocker {
  put(mats.wood, boxG(2.4, 3.2, 0.55, x, 1.6, z));
  for (let i = 0; i < 4; i += 1) {
    const y = 0.5 + i * 0.74;
    put(mats.woodDark, boxG(2.1, 0.08, 0.46, x, y, z + 0.06));
    for (let j = 0; j < 7; j += 1) {
      put(
        mats.scrolls[(i + j) % mats.scrolls.length],
        cylG(0.1, 0.1, 0.58, 8, x - 0.85 + j * 0.28, y + 0.34, z + 0.06),
      );
    }
  }
  put(mats.gold, boxG(2.5, 0.08, 0.6, x, 3.22, z));
  return { x, z, hx: 1.3, hz: 0.55 };
}

/** 漏刻：四级铜壶 + 滴水 + 水位。 */
function propClepsydra(x: number, z: number, mats: PropMaterials, put: PutGeometry): LocalBlocker {
  put(mats.stone, boxG(1.2, 0.36, 1.0, x, 0.18, z));
  put(mats.wood, boxG(0.16, 3.0, 1.0, x, 1.7, z - 0.36));
  const bowls: Array<[number, number]> = [
    [-0.6, 2.4],
    [-0.2, 1.95],
    [0.2, 1.5],
    [0.6, 1.05],
  ];
  for (const [dx, y] of bowls) {
    put(mats.gold, cylG(0.24, 0.2, 0.22, 10, x + dx, y, z));
    put(mats.jade, cylG(0.2, 0.2, 0.03, 10, x + dx, y + 0.12, z));
  }
  for (let i = 0; i < 3; i += 1) {
    put(mats.gold, cylG(0.012, 0.012, 0.24, 6, x - 0.44 + i * 0.42, bowls[i][1] - 0.2, z));
  }
  put(mats.ceramic, cylG(0.42, 0.38, 0.34, 12, x, 0.48, z));
  return { x, z, hx: 0.95, hz: 0.65 };
}

/** 文牍架：成摞文牍 + 悬挂卷宗 + 笔架。 */
function propDocumentRacks(
  x: number,
  z: number,
  mats: PropMaterials,
  put: PutGeometry,
): LocalBlocker {
  put(mats.wood, boxG(1.9, 0.12, 0.7, x, 0.9, z));
  for (const sx of [-1, 1]) {
    put(mats.woodDark, boxG(0.1, 0.9, 0.1, x + sx * 0.8, 0.45, z - 0.2));
  }
  for (let i = 0; i < 4; i += 1) {
    put(
      mats.paper,
      boxG(0.5, 0.06, 0.38, x - 0.55 + (i % 2) * 0.6, 1.02 + Math.floor(i / 2) * 0.14, z + 0.05),
    );
  }
  put(mats.wood, boxG(0.5, 0.16, 0.24, x + 0.15, 1.05, z - 0.06));
  put(mats.wood, boxG(0.05, 0.44, 0.05, x + 0.3, 1.28, z - 0.06));
  put(mats.paper, boxG(0.9, 1.5, 0.04, x, 1.55, z - 0.4));
  put(mats.wood, boxG(1.0, 0.06, 0.08, x, 2.34, z - 0.4));
  return { x, z, hx: 1.05, hz: 0.55 };
}

/** 名册柜：抽屉 + 名牌 + 铜环。 */
function propRoster(x: number, z: number, mats: PropMaterials, put: PutGeometry): LocalBlocker {
  put(mats.wood, boxG(1.8, 2.0, 0.6, x, 1.0, z));
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 2; col += 1) {
      const px = x - 0.42 + col * 0.84;
      const py = 0.55 + row * 0.56;
      put(mats.woodDark, boxG(0.72, 0.42, 0.06, px, py, z + 0.32));
      put(mats.paper, boxG(0.26, 0.1, 0.03, px, py + 0.08, z + 0.36));
      put(mats.gold, cylG(0.05, 0.05, 0.04, 8, px, py - 0.1, z + 0.37, Math.PI / 2));
    }
  }
  put(mats.gold, boxG(1.86, 0.08, 0.66, x, 2.02, z));
  return { x, z, hx: 1.0, hz: 0.5 };
}

/** 信匣：多格信箱 + 三封彩色信。 */
function propLetterBoxes(
  x: number,
  z: number,
  mats: PropMaterials,
  put: PutGeometry,
): LocalBlocker {
  put(mats.wood, boxG(2.0, 2.0, 0.5, x, 1.4, z));
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 3; col += 1) {
      const px = x - 0.6 + col * 0.6;
      const py = 0.75 + row * 0.58;
      put(mats.woodDark, boxG(0.5, 0.48, 0.36, px, py, z + 0.1));
      if ((row + col) % 2 === 0) {
        put(mats.paper, boxG(0.34, 0.28, 0.06, px, py, z + 0.3));
        put(mats.red, boxG(0.16, 0.05, 0.02, px, py + 0.06, z + 0.34));
      }
    }
  }
  put(mats.gold, boxG(2.06, 0.08, 0.56, x, 2.42, z));
  return { x, z, hx: 1.1, hz: 0.45 };
}

/** 史册：长案 + 大开本史册 + 展卷架。 */
function propChronicle(x: number, z: number, mats: PropMaterials, put: PutGeometry): LocalBlocker {
  put(mats.wood, boxG(2.2, 0.12, 0.7, x, 0.86, z));
  for (const sx of [-1, 1]) {
    put(mats.woodDark, boxG(0.14, 0.86, 0.14, x + sx * 0.95, 0.43, z));
  }
  const colors = [mats.red, mats.textile, mats.gold, mats.woodDark, mats.jade];
  for (let i = 0; i < 6; i += 1) {
    put(colors[i % colors.length], boxG(0.28, 0.4, 0.42, x - 0.7 + i * 0.28, 1.13, z));
  }
  put(mats.wood, boxG(0.9, 0.1, 0.5, x + 0.35, 1.42, z - 0.1, 0.32));
  put(mats.paper, boxG(0.8, 0.03, 0.42, x + 0.35, 1.49, z - 0.1, 0.32));
  return { x, z, hx: 1.15, hz: 0.5 };
}

/** 浑仪 / 浑天仪：石座 + 铜环 + 中心球。 */
function propArmillary(x: number, z: number, mats: PropMaterials, put: PutGeometry): LocalBlocker {
  put(mats.stone, cylG(0.75, 0.85, 0.5, 12, x, 0.25, z));
  put(mats.gold, cylG(0.16, 0.22, 1.5, 10, x, 1.25, z));
  put(mats.gold, torusG(1.0, 0.06, x, 2.1, z, Math.PI / 2, 0, 0));
  put(mats.gold, torusG(0.82, 0.05, x, 2.1, z, 0, 0.55, Math.PI / 2));
  put(mats.gold, torusG(0.64, 0.045, x, 2.1, z, Math.PI / 2.6, 0, 0.4));
  put(mats.jade, sphereG(0.3, x, 2.1, z, 12));
  put(mats.gold, sphereG(0.08, x, 3.0, z, 8));
  return { x, z, hx: 0.85, hz: 0.85 };
}

/** 总控浑天仪：与浑仪同源，尺寸略大、多一道地平环。 */
function propOrrery(x: number, z: number, mats: PropMaterials, put: PutGeometry): LocalBlocker {
  const b = propArmillary(x, z, mats, put);
  put(mats.gold, torusG(1.18, 0.05, x, 1.55, z, Math.PI / 2, 0, 0));
  return { ...b, hx: 1.0, hz: 1.0 };
}

/** 粮囤：两座圆囤 + 囤顶 + 粮袋。 */
function propGranary(x: number, z: number, mats: PropMaterials, put: PutGeometry): LocalBlocker {
  for (const dx of [-0.65, 0.65]) {
    put(mats.grain, cylG(0.5, 0.56, 1.15, 12, x + dx, 0.58, z));
    for (const y of [0.32, 0.72]) {
      put(mats.woodDark, cylG(0.58, 0.58, 0.06, 12, x + dx, y, z));
    }
    put(mats.wood, coneG(0.66, 0.55, 12, x + dx, 1.43, z));
    put(mats.gold, sphereG(0.07, x + dx, 1.74, z, 6));
  }
  put(mats.paper, boxG(0.7, 0.34, 0.5, x, 0.17, z + 0.95));
  put(mats.grain, cylG(0.22, 0.22, 0.05, 8, x, 0.36, z + 0.95));
  return { x, z, hx: 1.3, hz: 1.0 };
}

/** 工具架：木架 + 锤 / 锯 / 凿 + 工作台。 */
function propToolRack(x: number, z: number, mats: PropMaterials, put: PutGeometry): LocalBlocker {
  put(mats.wood, boxG(0.12, 2.2, 0.16, x - 0.9, 1.3, z));
  put(mats.wood, boxG(0.12, 2.2, 0.16, x + 0.9, 1.3, z));
  put(mats.wood, boxG(1.92, 0.12, 0.16, x, 2.34, z));
  put(mats.wood, boxG(1.92, 0.1, 0.14, x, 1.55, z));
  // 锤
  put(mats.wood, cylG(0.04, 0.04, 0.7, 6, x - 0.6, 1.45, z + 0.08));
  put(mats.metal, boxG(0.26, 0.14, 0.14, x - 0.6, 1.84, z + 0.08));
  // 锯
  put(mats.metal, boxG(0.06, 0.9, 0.3, x - 0.1, 1.55, z + 0.08));
  put(mats.wood, boxG(0.1, 0.3, 0.16, x - 0.1, 2.02, z + 0.08));
  // 凿
  for (let i = 0; i < 3; i += 1) {
    put(mats.wood, cylG(0.03, 0.03, 0.34, 6, x + 0.35 + i * 0.18, 1.82, z + 0.08));
    put(mats.metal, cylG(0.02, 0.03, 0.2, 6, x + 0.35 + i * 0.18, 1.55, z + 0.08));
  }
  table(x + 0.2, z + 0.95, 1.6, 0.7, 0.8, mats, put);
  put(mats.wood, boxG(0.5, 0.16, 0.3, x + 0.2, 0.9, z + 0.95));
  return { x, z: z + 0.4, hx: 1.15, hz: 1.1 };
}

/** 武备库：兵器架 + 长枪 + 圆盾。 */
function propWeaponRack(x: number, z: number, mats: PropMaterials, put: PutGeometry): LocalBlocker {
  put(mats.wood, boxG(0.16, 2.4, 0.2, x - 1.0, 1.4, z));
  put(mats.wood, boxG(0.16, 2.4, 0.2, x + 1.0, 1.4, z));
  put(mats.wood, boxG(2.16, 0.16, 0.2, x, 2.5, z));
  put(mats.wood, boxG(2.16, 0.12, 0.2, x, 1.0, z));
  for (let i = 0; i < 4; i += 1) {
    const px = x - 0.72 + i * 0.48;
    put(mats.wood, cylG(0.045, 0.05, 2.3, 6, px, 1.3, z + 0.06));
    put(mats.gold, coneG(0.09, 0.3, 6, px, 2.55, z + 0.06));
    put(mats.red, boxG(0.1, 0.24, 0.04, px, 2.38, z + 0.2));
  }
  put(mats.stone, cylG(0.52, 0.52, 0.08, 14, x + 0.95, 1.1, z + 0.55, Math.PI / 2));
  put(mats.gold, cylG(0.12, 0.12, 0.1, 10, x + 0.95, 1.1, z + 0.55, Math.PI / 2));
  return { x, z, hx: 1.15, hz: 0.6 };
}

/** 礼器：石台 + 铜鼎 + 两件豆。 */
function propRitualVessels(
  x: number,
  z: number,
  mats: PropMaterials,
  put: PutGeometry,
): LocalBlocker {
  put(mats.stone, boxG(2.0, 0.5, 0.9, x, 0.25, z));
  put(mats.gold, cylG(0.46, 0.4, 0.5, 12, x - 0.35, 0.78, z));
  put(mats.gold, cylG(0.52, 0.5, 0.1, 12, x - 0.35, 1.08, z));
  for (let i = 0; i < 3; i += 1) {
    const a = (i / 3) * Math.PI * 2;
    put(
      mats.gold,
      cylG(0.05, 0.07, 0.3, 6, x - 0.35 + Math.cos(a) * 0.26, 0.55, z + Math.sin(a) * 0.26),
    );
  }
  for (const dx of [0.35, 0.68]) {
    put(mats.ceramic, cylG(0.13, 0.1, 0.16, 10, x + dx, 0.98, z));
    put(mats.ceramic, cylG(0.22, 0.16, 0.18, 10, x + dx, 1.16, z));
    put(mats.wood, cylG(0.04, 0.04, 0.5, 6, x + dx, 0.75, z));
  }
  return { x, z, hx: 1.1, hz: 0.6 };
}

/** 书案：小案 + 摊开的书 + 笔筒 + 墨砚。 */
function propStudyDesk(x: number, z: number, mats: PropMaterials, put: PutGeometry): LocalBlocker {
  table(x, z, 1.8, 0.9, 0.78, mats, put);
  put(mats.paper, boxG(0.7, 0.04, 0.5, x - 0.25, 0.86, z));
  put(mats.paper, boxG(0.7, 0.04, 0.5, x + 0.45, 0.86, z));
  put(mats.ceramic, cylG(0.14, 0.11, 0.24, 10, x + 0.72, 0.95, z - 0.25));
  for (let i = 0; i < 4; i += 1) {
    put(mats.wood, cylG(0.015, 0.015, 0.34, 5, x + 0.68 + i * 0.03, 1.15, z - 0.25));
  }
  put(mats.stone, boxG(0.3, 0.08, 0.22, x - 0.7, 0.86, z - 0.22));
  put(mats.wood, boxG(0.5, 0.44, 0.4, x, 0.22, z + 0.95));
  put(mats.textile, boxG(0.46, 0.08, 0.36, x, 0.48, z + 0.95));
  return { x, z, hx: 1.0, hz: 0.75 };
}

/** 讲堂鼓：立鼓 + 鼓架 + 鼓槌。 */
function propAcademyDrum(
  x: number,
  z: number,
  mats: PropMaterials,
  put: PutGeometry,
): LocalBlocker {
  put(mats.wood, boxG(0.18, 1.5, 0.2, x - 0.65, 1.0, z));
  put(mats.wood, boxG(0.18, 1.5, 0.2, x + 0.65, 1.0, z));
  put(mats.red, cylG(0.62, 0.62, 0.9, 14, x, 1.25, z, 0, Math.PI / 2));
  put(mats.gold, cylG(0.63, 0.63, 0.06, 14, x - 0.45, 1.25, z, 0, Math.PI / 2));
  put(mats.gold, cylG(0.63, 0.63, 0.06, 14, x + 0.45, 1.25, z, 0, Math.PI / 2));
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    put(mats.gold, sphereG(0.05, x + Math.cos(a) * 0.62, 1.25 + Math.sin(a) * 0.62, z + 0.46));
  }
  for (let i = 0; i < 2; i += 1) {
    put(mats.wood, cylG(0.03, 0.03, 0.6, 6, x + 0.9, 1.1 + i * 0.12, z + 0.25, 0, 0.7));
  }
  return { x, z, hx: 1.0, hz: 0.6 };
}

/** 货架：布匹 / 陶罐 / 柜台。 */
function propGoodsShelf(x: number, z: number, mats: PropMaterials, put: PutGeometry): LocalBlocker {
  put(mats.wood, boxG(1.9, 2.4, 0.5, x, 1.3, z));
  for (let i = 0; i < 3; i += 1) {
    const y = 0.55 + i * 0.72;
    put(mats.woodDark, boxG(1.7, 0.08, 0.42, x, y, z + 0.08));
    for (let j = 0; j < 5; j += 1) {
      const px = x - 0.62 + j * 0.31;
      if (i === 1) {
        put(mats.ceramic, cylG(0.1, 0.13, 0.34, 8, px, y + 0.22, z + 0.08));
      } else {
        const cloth = [mats.textile, mats.red, mats.jade, mats.gold, mats.paper][(i * 5 + j) % 5];
        put(cloth, boxG(0.26, 0.2, 0.34, px, y + 0.14, z + 0.08));
      }
    }
  }
  table(x, z + 1.0, 1.7, 0.7, 0.82, mats, put);
  put(mats.grain, boxG(0.4, 0.3, 0.3, x, 0.98, z + 1.0));
  return { x, z: z + 0.4, hx: 1.1, hz: 1.0 };
}

/** 炉火：石砌炉 + 炭火 + 铁砧 + 风箱。 */
function propForge(x: number, z: number, mats: PropMaterials, put: PutGeometry): LocalBlocker {
  put(mats.stone, boxG(1.5, 0.8, 1.0, x, 0.4, z));
  put(mats.ember, boxG(0.9, 0.16, 0.6, x, 0.82, z));
  put(mats.stone, boxG(0.35, 1.8, 0.35, x - 0.55, 1.7, z - 0.3));
  put(mats.metal, boxG(0.5, 0.22, 0.3, x + 0.55, 1.0, z + 0.3));
  put(mats.wood, cylG(0.22, 0.24, 0.5, 10, x + 0.55, 0.3, z + 0.3));
  put(mats.wood, boxG(0.7, 0.12, 0.4, x + 0.6, 1.1, z - 0.45));
  put(mats.textile, boxG(0.5, 0.3, 0.3, x + 0.6, 1.3, z - 0.45));
  return { x, z, hx: 1.1, hz: 0.75 };
}

/** 营造木料：交叉堆叠的木方 + 图纸架。 */
function propTimber(x: number, z: number, mats: PropMaterials, put: PutGeometry): LocalBlocker {
  for (let i = 0; i < 3; i += 1) {
    for (let j = 0; j < 2; j += 1) {
      put(
        mats.wood,
        boxG(1.8, 0.24, 0.34, x, 0.18 + i * 0.28, z - 0.35 + j * 0.42, j === 1 ? Math.PI / 2 : 0),
      );
    }
  }
  put(mats.wood, boxG(0.12, 1.6, 0.12, x + 1.0, 0.8, z + 0.4));
  put(mats.wood, boxG(0.12, 1.6, 0.12, x - 1.0, 0.8, z + 0.4));
  put(mats.paper, boxG(1.8, 1.1, 0.05, x, 1.5, z + 0.4));
  put(mats.woodDark, boxG(2.0, 0.08, 0.12, x, 2.1, z + 0.42));
  put(mats.woodDark, boxG(2.0, 0.08, 0.12, x, 0.9, z + 0.42));
  return { x, z: z + 0.1, hx: 1.2, hz: 0.9 };
}

/** 盟誓鼎：大型铜鼎 + 盟书木牌。 */
function propOathCauldron(
  x: number,
  z: number,
  mats: PropMaterials,
  put: PutGeometry,
): LocalBlocker {
  put(mats.stone, boxG(1.6, 0.36, 1.3, x, 0.18, z));
  put(mats.gold, cylG(0.62, 0.5, 0.72, 14, x, 0.86, z));
  put(mats.gold, cylG(0.7, 0.66, 0.1, 14, x, 1.26, z));
  for (let i = 0; i < 3; i += 1) {
    const a = (i / 3) * Math.PI * 2;
    put(mats.gold, cylG(0.08, 0.1, 0.4, 6, x + Math.cos(a) * 0.36, 0.36, z + Math.sin(a) * 0.36));
  }
  put(mats.gold, torusG(0.22, 0.05, x - 0.5, 1.2, z, 0, Math.PI / 2, 0));
  put(mats.gold, torusG(0.22, 0.05, x + 0.5, 1.2, z, 0, Math.PI / 2, 0));
  for (let i = 0; i < 3; i += 1) {
    put(mats.wood, boxG(0.36, 1.1, 0.06, x - 0.4 + i * 0.4, 0.9, z + 0.95));
    put(mats.red, boxG(0.12, 0.18, 0.04, x - 0.4 + i * 0.4, 1.28, z + 0.99));
  }
  return { x, z: z + 0.2, hx: 1.0, hz: 0.9 };
}

/** 宣抚衙署：大案 + 舆图 + 节杖。 */
function propPacifyDesk(x: number, z: number, mats: PropMaterials, put: PutGeometry): LocalBlocker {
  table(x, z, 2.1, 1.0, 0.8, mats, put);
  put(mats.paper, boxG(1.5, 0.03, 0.72, x, 0.9, z));
  put(mats.gold, torusG(0.18, 0.03, x + 0.5, 0.94, z, Math.PI / 2, 0, 0));
  put(mats.wood, cylG(0.05, 0.06, 2.8, 8, x - 0.95, 1.4, z - 0.5));
  put(mats.red, boxG(0.5, 1.0, 0.04, x - 0.65, 2.35, z - 0.5));
  put(mats.gold, sphereG(0.1, x - 0.95, 2.9, z - 0.5, 8));
  return { x, z, hx: 1.15, hz: 0.9 };
}

/** 戏台：台基 + 红柱 + 上场门帘 + 小鼓。 */
function propStage(x: number, z: number, mats: PropMaterials, put: PutGeometry): LocalBlocker {
  put(mats.wood, boxG(4.0, 0.3, 2.4, x, 0.15, z));
  for (const sx of [-1, 1]) {
    put(mats.red, cylG(0.16, 0.18, 3.0, 10, x + sx * 1.7, 1.8, z - 0.85));
    put(mats.red, boxG(0.5, 2.2, 0.06, x + sx * 1.2, 1.35, z - 0.9));
  }
  put(mats.redDark, boxG(3.8, 0.28, 0.3, x, 3.3, z - 0.85));
  put(mats.gold, boxG(4.2, 0.16, 2.6, x, 3.5, z - 0.85));
  put(mats.red, cylG(0.3, 0.3, 0.5, 12, x - 0.9, 0.55, z + 0.35));
  put(mats.gold, cylG(0.31, 0.31, 0.05, 12, x - 0.9, 0.82, z + 0.35));
  return { x, z: z - 0.2, hx: 2.0, hz: 1.25 };
}

/** 影戏院：白幕 + 放映机 + 长凳。 */
function propScreenBooth(
  x: number,
  z: number,
  mats: PropMaterials,
  put: PutGeometry,
): LocalBlocker {
  put(mats.paper, boxG(2.8, 1.8, 0.05, x, 2.0, z - 0.3));
  put(mats.woodDark, boxG(3.0, 0.1, 0.12, x, 2.95, z - 0.3));
  put(mats.woodDark, boxG(3.0, 0.1, 0.12, x, 1.05, z - 0.3));
  for (const sx of [-1, 1]) {
    put(mats.wood, boxG(0.12, 2.0, 0.12, x + sx * 1.45, 1.95, z - 0.3));
  }
  table(x, z + 0.9, 1.0, 0.6, 0.85, mats, put);
  put(mats.metal, boxG(0.34, 0.28, 0.4, x, 1.05, z + 0.9));
  put(mats.jade, cylG(0.1, 0.1, 0.06, 10, x, 1.14, z + 0.7, Math.PI / 2));
  return { x, z: z + 0.3, hx: 1.5, hz: 0.9 };
}

/** 茶席：两桌 + 四凳 + 茶具。 */
function propTeaSeats(x: number, z: number, mats: PropMaterials, put: PutGeometry): LocalBlocker {
  for (const dz of [-0.7, 0.7]) {
    table(x, z + dz, 0.85, 0.85, 0.62, mats, put);
    for (const sx of [-1, 1]) {
      put(mats.wood, cylG(0.2, 0.22, 0.44, 8, x + sx * 0.72, 0.22, z + dz));
      put(mats.textile, cylG(0.22, 0.22, 0.06, 8, x + sx * 0.72, 0.46, z + dz));
    }
    put(mats.ceramic, cylG(0.16, 0.12, 0.2, 10, x, 0.72, z + dz));
    put(mats.ceramic, cylG(0.2, 0.16, 0.06, 10, x, 0.84, z + dz));
    for (let i = 0; i < 2; i += 1) {
      put(mats.ceramic, cylG(0.05, 0.04, 0.07, 8, x - 0.2 + i * 0.4, 0.68, z + dz + 0.18));
    }
  }
  return { x, z, hx: 1.1, hz: 1.35 };
}

/** 驿匣：多格信柜 + 驿袋 + 长凳。 */
function propMailBoxes(x: number, z: number, mats: PropMaterials, put: PutGeometry): LocalBlocker {
  put(mats.wood, boxG(2.0, 2.2, 0.5, x, 1.5, z));
  for (let row = 0; row < 4; row += 1) {
    for (let col = 0; col < 3; col += 1) {
      const px = x - 0.6 + col * 0.6;
      const py = 0.65 + row * 0.46;
      put(mats.woodDark, boxG(0.5, 0.38, 0.34, px, py, z + 0.1));
      if ((row + col) % 2 === 0) {
        put(mats.paper, boxG(0.3, 0.24, 0.05, px, py, z + 0.3));
      }
    }
  }
  put(mats.gold, boxG(2.06, 0.08, 0.56, x, 2.64, z));
  put(mats.textile, boxG(0.6, 0.7, 0.35, x + 1.15, 0.35, z));
  put(mats.wood, boxG(1.4, 0.12, 0.4, x, 0.5, z + 1.0));
  for (const sx of [-1, 1]) {
    put(mats.wood, boxG(0.1, 0.5, 0.1, x + sx * 0.6, 0.25, z + 1.0));
  }
  return { x, z: z + 0.2, hx: 1.35, hz: 1.0 };
}

/** 讲席：讲台 + 卷板 + 三张听席。 */
function propLectern(x: number, z: number, mats: PropMaterials, put: PutGeometry): LocalBlocker {
  put(mats.wood, boxG(1.1, 1.0, 0.7, x, 0.5, z - 0.4));
  put(mats.wood, boxG(1.25, 0.1, 0.85, x, 1.02, z - 0.4, 0.25));
  put(mats.paper, boxG(0.9, 0.04, 0.6, x, 1.09, z - 0.4, 0.25));
  put(mats.wood, boxG(1.8, 1.2, 0.06, x, 1.9, z - 1.2));
  put(mats.paper, boxG(1.5, 0.9, 0.03, x, 1.9, z - 1.16));
  for (let i = 0; i < 3; i += 1) {
    put(mats.textile, boxG(0.9, 0.1, 0.7, x - 1.0 + i * 1.0, 0.32, z + 0.9));
    put(mats.wood, boxG(0.8, 0.28, 0.1, x - 1.0 + i * 1.0, 0.14, z + 0.9));
  }
  return { x, z: z + 0.2, hx: 1.6, hz: 1.1 };
}

/** 书城：两座书柜 + 阅读案。 */
function propBookStacks(x: number, z: number, mats: PropMaterials, put: PutGeometry): LocalBlocker {
  for (const dx of [-0.75, 0.75]) {
    put(mats.wood, boxG(1.3, 3.0, 0.5, x + dx, 1.5, z - 0.4));
    for (let i = 0; i < 4; i += 1) {
      const y = 0.45 + i * 0.68;
      put(mats.woodDark, boxG(1.1, 0.08, 0.42, x + dx, y, z - 0.34));
      for (let j = 0; j < 6; j += 1) {
        const cloth = [mats.paper, mats.red, mats.jade, mats.textile][(i + j) % 4];
        put(cloth, boxG(0.12, 0.36, 0.3, x + dx - 0.42 + j * 0.16, y + 0.22, z - 0.34));
      }
    }
  }
  table(x, z + 0.9, 2.0, 0.8, 0.78, mats, put);
  put(mats.paper, boxG(0.8, 0.04, 0.5, x - 0.3, 0.85, z + 0.9));
  put(mats.paper, boxG(0.8, 0.04, 0.5, x + 0.45, 0.85, z + 0.9));
  return { x, z: z + 0.2, hx: 1.4, hz: 1.2 };
}

/** 舆案：大案 + 舆图 + 山形 + 指北针。 */
function propMapTable(x: number, z: number, mats: PropMaterials, put: PutGeometry): LocalBlocker {
  table(x, z, 2.4, 1.1, 0.82, mats, put);
  put(mats.paper, boxG(2.0, 0.04, 0.9, x, 0.9, z));
  for (let i = 0; i < 5; i += 1) {
    put(mats.grain, coneG(0.16, 0.34, 6, x - 0.7 + i * 0.35, 1.08, z - 0.15 + (i % 2) * 0.3));
  }
  put(mats.jade, boxG(1.0, 0.03, 0.08, x, 0.92, z + 0.25));
  put(mats.gold, torusG(0.16, 0.03, x + 0.75, 0.94, z + 0.25, Math.PI / 2, 0, 0));
  put(mats.red, coneG(0.05, 0.2, 4, x + 0.75, 1.02, z + 0.25));
  return { x, z, hx: 1.3, hz: 0.9 };
}

/* ------------------------------------------------------------------ 分发 */

function signature(
  kind: InteriorPropKind,
  x: number,
  z: number,
  mats: PropMaterials,
  put: PutGeometry,
): LocalBlocker {
  switch (kind) {
    case 'seal':
      return propSeal(x, z, mats, put);
    case 'coffer':
      return propCoffer(x, z, mats, put);
    case 'archiveScrolls':
      return propArchiveScrolls(x, z, mats, put);
    case 'clepsydra':
      return propClepsydra(x, z, mats, put);
    case 'documentRacks':
      return propDocumentRacks(x, z, mats, put);
    case 'roster':
      return propRoster(x, z, mats, put);
    case 'letterBoxes':
      return propLetterBoxes(x, z, mats, put);
    case 'chronicle':
      return propChronicle(x, z, mats, put);
    case 'orrery':
      return propOrrery(x, z, mats, put);
    case 'granary':
      return propGranary(x, z, mats, put);
    case 'toolRack':
      return propToolRack(x, z, mats, put);
    case 'weaponRack':
      return propWeaponRack(x, z, mats, put);
    case 'ritualVessels':
      return propRitualVessels(x, z, mats, put);
    case 'studyDesk':
      return propStudyDesk(x, z, mats, put);
    case 'academyDrum':
      return propAcademyDrum(x, z, mats, put);
    case 'goodsShelf':
      return propGoodsShelf(x, z, mats, put);
    case 'forge':
      return propForge(x, z, mats, put);
    case 'timber':
      return propTimber(x, z, mats, put);
    case 'oathCauldron':
      return propOathCauldron(x, z, mats, put);
    case 'pacifyDesk':
      return propPacifyDesk(x, z, mats, put);
    case 'stage':
      return propStage(x, z, mats, put);
    case 'screenBooth':
      return propScreenBooth(x, z, mats, put);
    case 'teaSeats':
      return propTeaSeats(x, z, mats, put);
    case 'mailBoxes':
      return propMailBoxes(x, z, mats, put);
    case 'armillary':
      return propArmillary(x, z, mats, put);
    case 'lectern':
      return propLectern(x, z, mats, put);
    case 'bookStacks':
      return propBookStacks(x, z, mats, put);
    case 'mapTable':
      return propMapTable(x, z, mats, put);
  }
}

/**
 * 按主题生成一整套陈设几何。
 *
 * @returns 需要加入室内碰撞的局部盒（后墙立柜已由厅壳固定，不在此重复）
 */
export function buildThemeProps(
  theme: InteriorTheme,
  layout: PropLayout,
  mats: PropMaterials,
  put: PutGeometry,
): LocalBlocker[] {
  const blockers: LocalBlocker[] = [];
  const cabX = layout.w / 2 - 3.4;
  const cabZ = -layout.d / 2 + 1.2;
  const variant = theme.zone === 'royal' ? 'scroll' : theme.zone === 'district' ? 'jar' : 'book';
  for (const sx of [-1, 1]) {
    backCabinet(sx * cabX, cabZ, variant, mats, put);
  }

  const sideX = layout.w / 2 - 3.0;
  theme.props.forEach((kind, i) => {
    const x = i % 2 === 0 ? sideX : -sideX;
    const z = 1.0 + (i >= 2 ? 2.4 : 0);
    blockers.push(signature(kind, x, z, mats, put));
  });
  return blockers;
}
