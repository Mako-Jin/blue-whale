/**
 * 城外树林与城内草丛（自 city.ts 抽出，纳入类型检查）。
 *
 * <p>两套 InstancedMesh 分担全域绿化：城外 620 株树（树干 + 树冠两份实例，共用
 * 树根矩阵）、城内 2600 簇草。落点规则是这里唯一有「业务含义」的部分——
 * 树要避开河道、草要避开御道与中轴、两者都要避开水面以下的地形，
 * 所以抽成 {@link isTreeSpot} / {@link isGrassSpot} 两个纯谓词，可直接单测。</p>
 *
 * <p>GLB 换装（tree.glb）保留在原位：low 档不换（软渲染 e2e 路径零变化），
 * 回调只换几何，不动实例矩阵与实例色——季节染色与 2 个 draw call 的结构不受影响。</p>
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { riverDist, terrainHeight } from './terrain';
import { moatCarve } from './moat';

/** 城外树：620 株；城内草：2600 簇（S8 定档，超过后实例矩阵更新开始吃 CPU）。 */
export const TREE_COUNT = 620;
export const GRASS_COUNT = 2600;

/** 树冠四季基色：春新绿 / 夏浓绿 / 秋金黄 / 冬霜灰。 */
export const SEASON_CROWN_COLORS = [0x5f8f42, 0x38632c, 0xb8782a, 0x7d8f7a] as const;

const Y_AXIS = new THREE.Vector3(0, 1, 0);

/**
 * 树能否种在这里。
 *
 * <p>避开全部河道（北江 + 三支流）22 米，滩地低于 -3 也不种——树长在水里
 * 比不种更糟；南岭密林带照常覆盖（不受城内权重影响）。</p>
 */
export function isTreeSpot(x: number, z: number): boolean {
  if (riverDist(x, z) < 22) return false;
  // 护城河：水带与岸坡都不种树（否则树根泡在水里、树冠戳出驳岸）
  if (moatCarve(x, z) > 0.05) return false;
  return terrainHeight(x, z) >= -3;
}

/**
 * 草能否长在这里。
 *
 * <p>只铺城外环路以内到 150 米：26 米内是建筑密集区、御道两侧 8 米是通行面，
 * 都要留白；水面（低于 -2.6）同理不种。</p>
 */
export function isGrassSpot(x: number, z: number): boolean {
  const d = Math.max(Math.abs(x), Math.abs(z));
  if (d > 150) return false;
  if (d < 26) return false;
  if (Math.abs(x) < 8 || Math.abs(z) < 8) return false;
  if (moatCarve(x, z) > 0.05) return false;
  return terrainHeight(x, z) >= -2.6;
}

export interface Vegetation {
  trunks: THREE.InstancedMesh;
  crowns: THREE.InstancedMesh;
  /** 每季候的树冠基色（applySeason 逐季候重染色用） */
  colorSeason: THREE.Color[];
}

export interface VegetationOptions {
  /** 画质档：low（软渲染）跳过 GLB 换装 */
  quality: 'high' | 'mid' | 'low';
  /** GLB 目录（已含 BASE_URL 前缀） */
  modelBase: string;
  /** 当前季候，决定初始树冠底色 */
  season: number;
  /** 与场景共享的材质工厂（保证光照口径一致） */
  material: (color: number, opts: { roughness: number }) => THREE.Material;
}

/** 建树林与草丛并挂到场景。 */
export function createVegetation(scene: THREE.Scene, opts: VegetationOptions): Vegetation {
  const trunkGeo = new THREE.CylinderGeometry(0.24, 0.42, 3.4, 6);
  trunkGeo.translate(0, 1.7, 0); // 底部锚点——树干/树冠共用「树根」矩阵
  const crownGeo = new THREE.ConeGeometry(2.5, 7.4, 7);
  crownGeo.translate(0, 6.4, 0);
  const trunkMat = opts.material(0x4a3524, { roughness: 0.95 });
  const crownMat = opts.material(0xffffff, { roughness: 0.92 });

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, TREE_COUNT);
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, TREE_COUNT);
  crowns.castShadow = false;
  trunks.castShadow = false;
  crowns.receiveShadow = true;

  const colorSeason = SEASON_CROWN_COLORS.map((hex) => new THREE.Color(hex));

  const q = new THREE.Quaternion();
  const pos = new THREE.Vector3();
  const scale = new THREE.Vector3(1, 1, 1);
  const matrix = new THREE.Matrix4();

  let n = 0;
  let guard = 0;
  while (n < TREE_COUNT && guard < TREE_COUNT * 40) {
    guard++;
    const a = Math.random() * Math.PI * 2;
    const r = 105 + Math.pow(Math.random(), 0.7) * 210;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (!isTreeSpot(x, z)) continue;
    const y = terrainHeight(x, z);
    const s = 0.6 + Math.random() * 0.9;
    q.setFromAxisAngle(Y_AXIS, Math.random() * Math.PI * 2);
    pos.set(x, y, z); // 树根锚点（树干/树冠中心已并入几何平移）
    scale.set(s, s, s);
    matrix.compose(pos, q, scale);
    trunks.setMatrixAt(n, matrix);
    crowns.setMatrixAt(n, matrix);

    const tint = colorSeason[opts.season]
      .clone()
      .offsetHSL(
        (Math.random() - 0.5) * 0.06,
        (Math.random() - 0.5) * 0.1,
        (Math.random() - 0.5) * 0.12,
      );
    crowns.setColorAt(n, tint);
    n++;
  }
  trunks.count = n;
  crowns.count = n;
  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
  scene.add(trunks, crowns);

  upgradeTreeModels(crowns, trunks, opts);

  addGrass(scene, opts.material, q, pos, scale, matrix);
  return { trunks, crowns, colorSeason };
}

/** 树形 GLB 升级：只换几何不换矩阵/实例色（见文件头说明）。 */
function upgradeTreeModels(
  crowns: THREE.InstancedMesh,
  trunks: THREE.InstancedMesh,
  opts: VegetationOptions,
): void {
  if (opts.quality === 'low') return;
  new GLTFLoader().load(
    `${opts.modelBase}/tree.glb`,
    (gltf) => {
      const byName = new Map<string, THREE.BufferGeometry[]>();
      gltf.scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (mesh.isMesh) {
          const name = (mesh.material as THREE.MeshStandardMaterial).name || '';
          const list = byName.get(name);
          if (list) list.push(mesh.geometry);
          else byName.set(name, [mesh.geometry]);
        }
      });
      const swap = (key: string, target: THREE.InstancedMesh) => {
        const list = byName.get(key);
        if (!list?.length) return;
        const merged = mergeGeometries(list, false);
        if (!merged) return;
        target.geometry.dispose();
        target.geometry = merged;
        target.name = `prop-tree-${key}`; // e2e 诊断：存在即说明 GLB 换装回调已执行
      };
      swap('trunk', trunks);
      swap('leaf', crowns);
    },
    undefined,
    () => {
      /* 加载失败静默：圆锥树兜底 */
    },
  );
}

/** 城内草丛：四棱锥做草簇，任意角度都不会变成「绿卡片」。
 *
 * <p>锥体**不封底**（`openEnded`）：底盖贴地、永远朝下，2600 簇白拿 10,400 个三角面
 * （每簇 8 → 4）——实例化的账要按「单件面数 × 实例数」算，藏在土里的面一点都不便宜。</p>
 */
function addGrass(
  scene: THREE.Scene,
  material: VegetationOptions['material'],
  q: THREE.Quaternion,
  pos: THREE.Vector3,
  scale: THREE.Vector3,
  matrix: THREE.Matrix4,
): void {
  const geo = new THREE.ConeGeometry(0.13, 0.55, 4, 1, true);
  geo.translate(0, 0.27, 0);
  const grass = new THREE.InstancedMesh(geo, material(0x5d7a38, { roughness: 1 }), GRASS_COUNT);
  grass.receiveShadow = true;
  let n = 0;
  let guard = 0;
  while (n < GRASS_COUNT && guard < GRASS_COUNT * 6) {
    guard++;
    const x = (Math.random() - 0.5) * 300;
    const z = (Math.random() - 0.5) * 300;
    if (!isGrassSpot(x, z)) continue;
    const y = terrainHeight(x, z);
    const s = 0.7 + Math.random() * 0.7;
    q.setFromAxisAngle(Y_AXIS, Math.random() * Math.PI * 2);
    pos.set(x, y, z);
    scale.set(s, s, s);
    matrix.compose(pos, q, scale);
    grass.setMatrixAt(n, matrix);
    n++;
  }
  grass.count = n;
  grass.instanceMatrix.needsUpdate = true;
  /* 名字给归因表用：2600 株草是「一份几何 × 实例数」，不看名字只会看到一行
     `(anon)` 带着一万个面，认不出是什么。 */
  grass.name = 'bww-grass';
  scene.add(grass);
}
