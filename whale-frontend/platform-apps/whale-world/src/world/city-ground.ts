/**
 * 地形地面（Phase 5.2 第十一片，自 city.ts 抽出，纳入类型检查）。
 *
 * <p>地面是整张 760×760 米、200×200 段的平面网格：每个顶点按
 * {@link terrainHeight} 抬到地形高度，再刷一层顶点色。颜色不是贴图，而是按
 * 「高度 + 离河距离」叠出来的六层：草地 → 农田田块 → 滩湿地 → 河泥 → 岩屑 → 雪线。
 * 纯色材质在 IBL+ACES 下的大面积地面会是一块发光板，顶点色至少给出层理。</p>
 *
 * <p>{@link groundColorAt} 单独导出，是因为它是这段唯一有判断逻辑的部分：
 * 坡地过渡、田块阈值、河滩权重都可能被地形参数改动带偏，单测直接钉住。</p>
 */

import * as THREE from 'three';
import { riverDist, smooth, terrainHeight } from './terrain';

/** 地面边长（米）：比外墙 92 米与城外保护区都大一圈，边缘不露底 */
export const GROUND_SIZE = 760;
/**
 * 网格分段：160 段 ≈ 4.75 米一格（P5.3 第四片，原 200 段 ≈ 3.8 米）。
 *
 * <p>这个数不是"随手降一档"，是按顶点色噪声的最短波长定的：{@link groundColorAt} 里
 * 最快的项是 `sin(x*0.21)·cos(z*0.19)`，波长约 30 米，4.75 米采样 = 6.3 次/周期；
 * 再稀（120 段 = 6.3 米）就掉到 4.75 次/周期，色块开始混叠成斑。高度那边最细的
 * 特征属于南岭山脊，波长 150 米往上，4.75 米远在奈奎斯特线上方，轮廓不受影响。</p>
 *
 * <p>200 段多出来的采样每周期只多 1.8 次，却要多付 40% 的顶点与索引（几何 2.15 → 1.18MB，
 * 三角 8 万 → 5.12 万）。刀落在这里是因为**地面是场景里唯一按规格生成、能直接砍的几何**，
 * GLB 资产要动得走 Draco，不在这一片。</p>
 */
export const GROUND_SEGMENTS = 160;

const C_GRASS_A = new THREE.Color(0x47632f);
const C_GRASS_B = new THREE.Color(0x577039);
const C_ROCK = new THREE.Color(0x6c665a);
const C_ROCK_HI = new THREE.Color(0x8c8578);
const C_SNOW = new THREE.Color(0xdfe6ea);
const C_MUD = new THREE.Color(0x6d6247);
/** 滩湿地 */
const C_WET = new THREE.Color(0x4f5a38);
/** 平原草地农田·两种田块色 */
const C_FARM_A = new THREE.Color(0x8a9448);
const C_FARM_B = new THREE.Color(0x6e7d3c);

/**
 * 某点地面的顶点色（写入并返回 {@code out}，避免逐顶点分配）。
 *
 * <p>层次顺序即优先级：后面一层按权重覆盖前一层，所以河床最后一定是河泥、
 * 雪线最后一定是雪。所有过渡都用 {@link smooth} 而不是阶跃，否则 3.8 米的
 * 网格上会出现硬边色带。</p>
 */
export function groundColorAt(x: number, z: number, out = new THREE.Color()): THREE.Color {
  const h = terrainHeight(x, z);
  const noise = (Math.sin(x * 0.21) * Math.cos(z * 0.19) + 1) * 0.5;
  out.copy(C_GRASS_A).lerp(C_GRASS_B, noise);

  // ④ 植被遮罩：平原田块（16 米网格伪随机取色，只在离河较远的低地）
  const field = Math.sin(Math.floor(x / 16) * 12.9898 + Math.floor(z / 16) * 78.233) * 43758.5453;
  const fpatch = field - Math.floor(field);
  if (h > -3 && h < 6 && riverDist(x, z) > 40) {
    out.lerp(fpatch > 0.5 ? C_FARM_A : C_FARM_B, 0.55 * (1 - smooth(h, 4, 8)));
  }

  // 滩湿地：河道两侧的低洼带
  const rd = riverDist(x, z);
  if (h < 0.6 && rd < 46) {
    out.lerp(C_WET, (1 - smooth(rd, 30, 46)) * smooth(-h + 0.6, 0, 2.5) * 0.8);
  }
  if (h < -2) out.lerp(C_MUD, smooth(-h, 2, 9));
  if (h > 8) out.lerp(C_ROCK, smooth(h, 8, 24));
  if (h > 24) out.lerp(C_ROCK_HI, smooth(h, 24, 34));
  if (h > 34) out.lerp(C_ROCK_HI, smooth(h, 34, 44));
  if (h > 38) out.lerp(C_SNOW, smooth(h, 38, 46)); // 南岭雪线（仅最高峰）
  return out;
}

export interface CityGroundOptions {
  scene: THREE.Scene;
}

export interface CityGroundHandle {
  mesh: THREE.Mesh;
  /** 季候换色直接改这张材质的 color（见 city.ts 的 applySeason） */
  material: THREE.MeshStandardMaterial;
}

/**
 * 建整张地面：抬顶点 → 刷顶点色 → 法线重算 → 单张白色标准材质（颜色全来自顶点色）。
 *
 * <p>几何里有一份 `uv` 是 `PlaneGeometry` 白送的：这张地面的材质没有 `map`，颜色全在
 * 顶点色里，`uv` 从头到尾没人读。40,401 个顶点 × 2 分量 × 4 字节 = 316KB 的纯浪费，
 * 直接删掉——它不改变任何一个像素。</p>
 */
export function createCityGround(options: CityGroundOptions): CityGroundHandle {
  const geo = new THREE.PlaneGeometry(GROUND_SIZE, GROUND_SIZE, GROUND_SEGMENTS, GROUND_SEGMENTS);
  geo.rotateX(-Math.PI / 2);
  geo.deleteAttribute('uv');
  /* 命名进体量报表（`scene-budget` 的几何标签取 `名字@归属`），否则一行 `PlaneGeometry`
     看不出是地面还是幕布 */
  geo.name = 'city-ground-grid';

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const tmpC = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, terrainHeight(x, z));
    groundColorAt(x, z, tmpC);
    colors[i * 3] = tmpC.r;
    colors[i * 3 + 1] = tmpC.g;
    colors[i * 3 + 2] = tmpC.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const material = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.97,
    metalness: 0.02,
  });
  material.vertexColors = true;

  const mesh = new THREE.Mesh(geo, material);
  /* 命名是殿内剔除的契约（city-render-scope.ts）：地面 760×760 站在殿里看不见，
     但每帧都要光栅化整张顶点色地形。 */
  mesh.name = 'city-ground';
  mesh.receiveShadow = true;
  options.scene.add(mesh);

  return { mesh, material };
}
