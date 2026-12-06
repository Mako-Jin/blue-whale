/**
 * 外城茶楼（P3.4 / P4.2 首批）：一层开敞茶座与柜台，二层露台与茶桌，
 * 外挂楼梯从地面走上露台。
 *
 * <p>选址在清议堂（−15°）与邮驿（−60°）之间的外城空档：半径 94 米，
 * 离两座殿各约 36 米，不压南门御道（x≈±0 的灯会段），也不占环路。
 * 正面（局部 +z）朝城心，玩家从环路走来先见柜台与茶座，右侧楼梯直上二层。</p>
 *
 * <p><b>为什么导出 {@link heightAt}：</b>城池此前只有地形高度，没有楼层概念。
 * 茶楼是第一批「可上楼」的落地平台：台阶按局部 z 线性抬升，露台按当前脚高
 * 决定是否踩上去——玩家在一层从露台下方穿过时不会被凭空弹到二层。</p>
 *
 * <p><b>碰撞带高度区间：</b>楼身与柜台只在地面层挡人（yMax≈3），二层玩家
 * 可以跨过楼身走到露台；露台栏杆只在二层生效（yMin≈2.6），不会拦住一层
 * 茶座里的客人。楼梯内外扶手始终挡人，防止从半空走下来。</p>
 */

import * as THREE from 'three';
import type { Blocker } from './collision';

export interface TeaHouseMaterials {
  /** 台基、台阶 */
  stone: THREE.Material;
  /** 铺地压边 */
  stoneDark: THREE.Material;
  /** 柱、柜台、茶桌、栏杆 */
  wood: THREE.Material;
  /** 墙身、门板、檐口 */
  woodDark: THREE.Material;
  /** 茶席、幌子 */
  red: THREE.Material;
  /** 茶具与描金 */
  gold: THREE.Material;
  /** 二层小屋顶 */
  roof: THREE.Material;
  /** 檐下灯笼 */
  lamp: THREE.Material;
}

/** 茶楼布局（局部坐标：+z 朝城心） */
export const TEA_HOUSE_LAYOUT = {
  /** 外城空档方位角（度）：清议堂 −15°、邮驿 −60° 之间 */
  angleDeg: -37.5,
  /** 离城心的半径（米） */
  radius: 94,
  /** 台基半宽 / 半深 */
  halfW: 8.4,
  halfD: 5.8,
  /** 一层开敞茶座：正面前半 */
  teaHalfW: 6.6,
  teaFrontZ: 5.2,
  /** 二层露台：盖在茶座后方的楼身之上 */
  deckHalfW: 6.6,
  deckFrontZ: 0.6,
  deckBackZ: -5.2,
  deckY: 3.4,
  /** 外挂楼梯：右侧，从前往后升高 */
  stairX0: 6.6,
  stairX1: 8.0,
  stairFrontZ: 5.2,
  stairTopZ: 0.2,
  /** 二层茶桌交互点 */
  teaX: 0,
  teaZ: -2.2,
  teaRadius: 2.2,
} as const;

/** 茶楼世界位姿：半径 94 的外城空档，正面朝城心 */
export const TEA_HOUSE = (() => {
  const angle = (TEA_HOUSE_LAYOUT.angleDeg * Math.PI) / 180;
  const x = Math.cos(angle) * TEA_HOUSE_LAYOUT.radius;
  const z = Math.sin(angle) * TEA_HOUSE_LAYOUT.radius;
  // 局部 +z 要指向城心：世界方向 (-x, -z) 即 sin(yaw), cos(yaw)
  const yaw = Math.atan2(-x, -z);
  return { x, z, yaw };
})();

/** 露台茶桌的交互点 */
export interface TeaSpot {
  x: number;
  z: number;
  radius: number;
  /** 交互点所在楼面高度（米） */
  floorY: number;
}

export interface TeaHouse {
  /** 茶楼全部静态件：交给外城装饰组合批 */
  statics: THREE.Group;
  /** 楼身、柜台、栏杆与楼梯扶手的碰撞盒（带高度区间） */
  blockers: Blocker[];
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** 世界坐标 → 茶楼局部坐标 */
function toLocal(x: number, z: number): { lx: number; lz: number } {
  const dx = x - TEA_HOUSE.x;
  const dz = z - TEA_HOUSE.z;
  const cos = Math.cos(TEA_HOUSE.yaw);
  const sin = Math.sin(TEA_HOUSE.yaw);
  return { lx: dx * cos - dz * sin, lz: dx * sin + dz * cos };
}

/** 茶楼局部坐标 → 世界坐标（站桩 NPC 等外部落位也用它） */
export function teaHousePoint(lx: number, lz: number): { x: number; z: number } {
  return toWorld(lx, lz);
}

/** 茶楼局部坐标 → 世界坐标 */
function toWorld(lx: number, lz: number): { x: number; z: number } {
  const cos = Math.cos(TEA_HOUSE.yaw);
  const sin = Math.sin(TEA_HOUSE.yaw);
  return {
    x: TEA_HOUSE.x + lx * cos + lz * sin,
    z: TEA_HOUSE.z - lx * sin + lz * cos,
  };
}

/**
 * 茶楼范围内的落脚高度。
 *
 * <p>优先级：楼梯（始终按坡面） → 露台（只有当前脚高已接近露台才踩上去） →
 * 台基与一层地面。范围外返回 {@code null}，调用方回退到 {@code terrainHeight}。</p>
 *
 * @param x 世界 x
 * @param z 世界 z
 * @param fromY 当前脚高（默认地面）；一层从露台下方走过时不会被抬到二层
 * @returns 落脚高度；不在茶楼范围内返回 null
 */
export function heightAt(x: number, z: number, fromY = 0): number | null {
  const { lx, lz } = toLocal(x, z);
  const L = TEA_HOUSE_LAYOUT;

  /* 外挂楼梯：从 stairFrontZ 的 0 线性升到 stairTopZ 的 deckY。
     左右扶手已在碰撞里挡住侧向进入，这里按坡面给高度即可。 */
  if (
    lx > L.deckHalfW + 0.01 &&
    lx <= L.stairX1 + 0.05 &&
    lz >= L.stairTopZ - 0.05 &&
    lz <= L.stairFrontZ + 0.05
  ) {
    return clamp01((L.stairFrontZ - lz) / (L.stairFrontZ - L.stairTopZ)) * L.deckY;
  }

  /* 露台：只有脚高已经接近露台（从楼梯上来）才抬到二层；
     站在一层茶座里从楼身下方经过时仍是地面。 */
  if (lx >= -L.deckHalfW && lx <= L.deckHalfW && lz >= L.deckBackZ && lz <= L.deckFrontZ) {
    return fromY >= L.deckY - 0.9 ? L.deckY : 0;
  }

  // 台基与一层茶座：地面
  if (lx >= -L.halfW && lx <= L.halfW && lz >= -L.halfD && lz <= L.halfD) {
    return 0;
  }
  return null;
}

/** 二层茶桌的交互点（世界坐标） */
export function teaSpot(): TeaSpot {
  const p = toWorld(TEA_HOUSE_LAYOUT.teaX, TEA_HOUSE_LAYOUT.teaZ);
  return {
    x: p.x,
    z: p.z,
    radius: TEA_HOUSE_LAYOUT.teaRadius,
    floorY: TEA_HOUSE_LAYOUT.deckY,
  };
}

/**
 * 建一座外城茶楼。
 *
 * @param mats 由城市注入的材质
 * @returns 静态件与碰撞盒
 */
export function createTeaHouse(mats: TeaHouseMaterials): TeaHouse {
  const L = TEA_HOUSE_LAYOUT;
  const statics = new THREE.Group();
  statics.name = 'tea-house';
  statics.position.set(TEA_HOUSE.x, 0, TEA_HOUSE.z);
  statics.rotation.y = TEA_HOUSE.yaw;

  const mesh = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    cast = true,
  ): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = true;
    statics.add(m);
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
    cast = true,
  ): THREE.Mesh => mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z, cast);

  /* ---------------------------------------------------------------- 台基与铺地 */
  box(L.halfW * 2, 0.04, L.halfD * 2, mats.stoneDark, 0, 0.02, 0, false);
  // 前缘与两侧压边：把台基与草地分开
  box(L.halfW * 2, 0.08, 0.2, mats.stone, 0, 0.06, L.halfD - 0.1, false);
  for (const sx of [-1, 1]) {
    box(0.2, 0.08, L.halfD * 2, mats.stone, sx * (L.halfW - 0.1), 0.06, 0, false);
  }

  /* ---------------------------------------------------------------- 楼身与柜台 */
  const wallTop = L.deckY - 0.24; // 露台板底
  // 后墙与两侧墙：一层是封闭的茶炉间，二层在其上铺露台
  box(L.deckHalfW * 2, wallTop, 0.24, mats.woodDark, 0, wallTop / 2, L.deckBackZ + 0.12);
  for (const sx of [-1, 1]) {
    box(
      0.24,
      wallTop,
      L.deckFrontZ - L.deckBackZ,
      mats.woodDark,
      sx * L.deckHalfW,
      wallTop / 2,
      (L.deckBackZ + L.deckFrontZ) / 2,
    );
  }
  // 前墙分两段，中间留一扇关着的门；柜台在门前，客人不进后间
  const doorHalf = 1.2;
  for (const sx of [-1, 1]) {
    const segW = L.deckHalfW - doorHalf;
    box(segW, wallTop, 0.16, mats.wood, sx * (doorHalf + segW / 2), wallTop / 2, L.deckFrontZ);
  }
  box(doorHalf * 2, 2.4, 0.12, mats.woodDark, 0, 1.2, L.deckFrontZ - 0.02);
  box(doorHalf * 2 - 0.2, 0.08, 0.06, mats.gold, 0, 2.2, L.deckFrontZ - 0.1, false);
  box(0.1, 0.1, 0.06, mats.gold, 0.42, 1.15, L.deckFrontZ - 0.12, false);

  // 露台前檐四根廊柱：把二层挑檐撑起来
  for (const sx of [-1, 1]) {
    for (const px of [2.2, 6.2]) {
      box(0.18, wallTop, 0.18, mats.wood, sx * px, wallTop / 2, L.deckFrontZ + 0.05);
    }
  }

  // 柜台：朝茶座，台面描金
  box(6.0, 0.95, 0.55, mats.wood, 0, 0.475, 1.05);
  box(6.2, 0.08, 0.72, mats.woodDark, 0, 0.99, 1.05, false);
  box(1.2, 0.05, 0.03, mats.gold, 0, 0.9, 1.33, false);
  box(0.18, 0.22, 0.18, mats.gold, -1.8, 1.15, 1.05);
  box(0.14, 0.18, 0.14, mats.red, 1.6, 1.13, 1.05);

  /* ---------------------------------------------------------------- 一层茶座 */
  /** 一张茶桌：桌面、四腿、茶席、茶壶与两只杯，两侧各一条长凳 */
  const teaTable = (x: number, z: number): void => {
    box(1.15, 0.1, 1.15, mats.wood, x, 0.78, z);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        box(0.08, 0.74, 0.08, mats.woodDark, x + sx * 0.45, 0.37, z + sz * 0.45);
      }
    }
    box(0.9, 0.06, 0.3, mats.red, x, 0.85, z);
    box(0.14, 0.1, 0.14, mats.gold, x - 0.2, 0.92, z - 0.12);
    box(0.08, 0.05, 0.08, mats.gold, x + 0.24, 0.87, z + 0.14);
    for (const sz of [-1, 1]) {
      box(1.0, 0.34, 0.28, mats.woodDark, x, 0.17, z + sz * 0.88);
    }
  };
  teaTable(-3.8, 3.2);
  teaTable(0.2, 3.7);
  teaTable(3.8, 3.2);

  /* ---------------------------------------------------------------- 外挂楼梯 */
  const run = L.stairFrontZ - L.stairTopZ;
  const rise = L.deckY;
  const stairCx = (L.stairX0 + L.stairX1) / 2;
  const stairW = L.stairX1 - L.stairX0;
  const steps = 12;
  for (let i = 0; i < steps; i += 1) {
    const h = ((i + 1) * rise) / steps;
    const z = L.stairFrontZ - ((i + 0.5) * run) / steps;
    box(stairW, h, run / steps + 0.02, mats.stone, stairCx, h / 2, z);
  }
  // 楼梯内外扶手：立柱按坡面排，扶手随坡度倾斜
  for (const rx of [L.stairX0, L.stairX1]) {
    const posts = 6;
    for (let i = 0; i <= posts; i += 1) {
      const t = i / posts;
      box(0.09, 1.0, 0.09, mats.wood, rx, t * rise + 0.5, L.stairFrontZ - t * run);
    }
    const handrail = box(
      0.1,
      0.1,
      Math.hypot(run, rise),
      mats.woodDark,
      rx,
      rise / 2 + 0.95,
      (L.stairFrontZ + L.stairTopZ) / 2,
      false,
    );
    // +z 端（楼梯下口）更低
    handrail.rotation.x = Math.atan2(rise, run);
  }

  /* ---------------------------------------------------------------- 二层露台 */
  box(
    L.deckHalfW * 2,
    0.24,
    L.deckFrontZ - L.deckBackZ,
    mats.woodDark,
    0,
    L.deckY - 0.12,
    (L.deckBackZ + L.deckFrontZ) / 2,
  );

  /** 一段露台栏杆：立柱 + 上下横杆（局部轴对齐） */
  const rail = (x1: number, z1: number, x2: number, z2: number): void => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const mx = (x1 + x2) / 2;
    const mz = (z1 + z2) / 2;
    const alongZ = Math.abs(z2 - z1) > Math.abs(x2 - x1);
    const posts = Math.max(1, Math.round(len / 1.6));
    for (let i = 0; i <= posts; i += 1) {
      const t = i / posts;
      box(0.1, 1.05, 0.1, mats.wood, x1 + (x2 - x1) * t, L.deckY + 0.52, z1 + (z2 - z1) * t);
    }
    box(
      alongZ ? 0.08 : len,
      0.1,
      alongZ ? len : 0.08,
      mats.woodDark,
      mx,
      L.deckY + 1.02,
      mz,
      false,
    );
    box(alongZ ? 0.06 : len, 0.06, alongZ ? len : 0.06, mats.wood, mx, L.deckY + 0.55, mz, false);
  };
  rail(-L.deckHalfW, L.deckBackZ, L.deckHalfW, L.deckBackZ);
  rail(-L.deckHalfW, L.deckBackZ, -L.deckHalfW, L.deckFrontZ);
  rail(-L.deckHalfW, L.deckFrontZ, L.deckHalfW, L.deckFrontZ);
  // 右侧留出上梯口（z −0.2…0.6）
  rail(L.deckHalfW, L.deckBackZ, L.deckHalfW, -0.2);

  // 二层小屋顶：四柱撑起，茶桌正好在檐下
  for (const sx of [-1, 1]) {
    for (const pz of [-4.4, -0.4]) {
      box(0.2, 2.6, 0.2, mats.wood, sx * 4.6, L.deckY + 1.3, pz);
    }
  }
  box(10.4, 0.22, 5.0, mats.roof, 0, L.deckY + 2.72, -2.4);
  box(10.6, 0.08, 0.32, mats.gold, 0, L.deckY + 2.87, -2.4, false);
  box(10.6, 0.14, 0.24, mats.woodDark, 0, L.deckY + 2.6, 0.05, false);

  /* ---------------------------------------------------------------- 二层茶桌 */
  const tx = L.teaX;
  const tz = L.teaZ;
  box(1.1, 0.1, 1.1, mats.wood, tx, L.deckY + 0.78, tz);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      box(0.08, 0.74, 0.08, mats.woodDark, tx + sx * 0.42, L.deckY + 0.37, tz + sz * 0.42);
    }
  }
  box(0.95, 0.06, 0.3, mats.red, tx, L.deckY + 0.85, tz, false);
  box(0.16, 0.2, 0.16, mats.gold, tx, L.deckY + 0.98, tz);
  for (const sx of [-1, 1]) {
    box(0.09, 0.05, 0.09, mats.gold, tx + sx * 0.3, L.deckY + 0.9, tz + 0.06, false);
    mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.42, 10),
      mats.woodDark,
      tx + sx * 0.95,
      L.deckY + 0.21,
      tz,
    );
  }

  /* ---------------------------------------------------------------- 檐下灯笼与茶旗 */
  for (const sx of [-1, 1]) {
    box(0.06, 0.5, 0.06, mats.woodDark, sx * 5.4, L.deckY - 0.25, L.deckFrontZ + 0.15, false);
    mesh(
      new THREE.CylinderGeometry(0.22, 0.22, 0.34, 10),
      mats.lamp,
      sx * 5.4,
      L.deckY - 0.72,
      L.deckFrontZ + 0.15,
      false,
    );
    mesh(
      new THREE.CylinderGeometry(0.13, 0.13, 0.07, 10),
      mats.gold,
      sx * 5.4,
      L.deckY - 0.53,
      L.deckFrontZ + 0.15,
      false,
    );
  }
  // 茶旗：立在楼梯口左侧，不挡楼梯
  box(0.1, 3.6, 0.1, mats.wood, 5.9, 1.8, 4.6);
  box(0.7, 1.3, 0.04, mats.red, 5.9, 2.95, 4.6, false);
  box(0.76, 0.06, 0.06, mats.gold, 5.9, 3.62, 4.6, false);

  /* ---------------------------------------------------------------- 碰撞盒 */
  const blockers: Blocker[] = [];
  const solid = (
    lx: number,
    lz: number,
    hx: number,
    hz: number,
    yMin: number,
    yMax: number,
  ): void => {
    const p = toWorld(lx, lz);
    blockers.push({
      x: p.x,
      z: p.z,
      hx,
      hz,
      yaw: TEA_HOUSE.yaw,
      kind: 'tea',
      yMin,
      yMax,
    });
  };

  // 楼身与柜台：只在地面层挡人；二层玩家 y≈3.4 可跨过
  solid(0, (L.deckBackZ + L.deckFrontZ) / 2, L.deckHalfW, (L.deckFrontZ - L.deckBackZ) / 2, -1, 3);
  solid(0, 1.05, 3.1, 0.4, -1, 1.2);
  // 露台栏杆：只在二层生效
  solid(0, L.deckBackZ, L.deckHalfW, 0.12, 2.6, 4.8);
  solid(
    -L.deckHalfW,
    (L.deckBackZ + L.deckFrontZ) / 2,
    0.12,
    (L.deckFrontZ - L.deckBackZ) / 2,
    2.6,
    4.8,
  );
  solid(0, L.deckFrontZ, L.deckHalfW, 0.12, 2.6, 4.8);
  // 右栏杆只铺到 z=−0.2，留出上梯口
  const stairOpeningZ = -0.2;
  solid(
    L.deckHalfW,
    (L.deckBackZ + stairOpeningZ) / 2,
    0.12,
    (stairOpeningZ - L.deckBackZ) / 2,
    2.6,
    4.8,
  );
  // 楼梯内外扶手：全程挡人，防止从半空横跨
  for (const rx of [L.stairX0, L.stairX1]) {
    solid(rx, (L.stairFrontZ + L.stairTopZ) / 2, 0.1, run / 2, -1, 8);
  }

  return { statics, blockers };
}
