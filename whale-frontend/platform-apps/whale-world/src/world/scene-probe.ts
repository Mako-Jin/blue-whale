/**
 * 场景构成探针（自 city.ts 抽出，纳入类型检查）。
 *
 * <p>只在 `?debug=1` 下挂到 `window.__bwwDump` / `window.__bwwScene`：真机掉帧时
 * 先回答「draw call 大头是谁、挂在哪个容器、几何/材质复用了多少」，再下刀，
 * 不靠猜。两个函数都是只读遍历，不碰渲染状态。</p>
 */
import * as THREE from 'three';

const isDrawable = (o: THREE.Object3D): boolean =>
  o instanceof THREE.Mesh ||
  o instanceof THREE.Line ||
  o instanceof THREE.Points ||
  o instanceof THREE.Sprite;

export interface DumpEntry extends Record<string, unknown> {
  d: number;
  name: string;
  type: string;
  meshes: number;
  tris: number;
  mats: string[];
  pos: string;
}

/**
 * 子树明细下钻：看清「这组 mesh 是谁、几个面、共用什么材质、动不动」。
 *
 * @param namePart 顶层组名匹配串；'anon' 特指无名顶层组
 */
export function dumpSubtree(scene: THREE.Object3D, namePart: string): DumpEntry[] {
  const out: DumpEntry[] = [];
  scene.children.forEach((c) => {
    const nm = c.name || '';
    const hit = namePart === 'anon' ? !nm : nm.includes(namePart);
    if (!hit) return;
    const walk = (o: THREE.Object3D, d: number) => {
      let meshes = 0;
      let tris = 0;
      const mats = new Set<string>();
      o.traverse((x) => {
        if (!isDrawable(x)) return;
        const m = x as THREE.Mesh;
        meshes++;
        const g = m.geometry;
        if (g) {
          tris += Math.floor((g.index ? g.index.count : (g.attributes?.position?.count ?? 0)) / 3);
        }
        const mm = m.material;
        const list = Array.isArray(mm) ? mm : mm ? [mm] : [];
        for (const q of list) {
          const qm = q as THREE.Material;
          mats.add(qm.name || qm.type || '?');
        }
      });
      out.push({
        d,
        name: o.name || '(anon)',
        type: o.type,
        meshes,
        tris,
        mats: [...mats].slice(0, 8),
        pos: `${o.position.x.toFixed(0)},${o.position.z.toFixed(0)}`,
      });
      if (d > 0) o.children.forEach((ch) => walk(ch, d - 1));
    };
    walk(c, 1);
  });
  return out;
}

export interface ReuseStats {
  unique: number;
  shared: number;
  maxUsers: number;
}

export interface RootDumpEntry {
  name: string;
  type: string;
  meshes: number;
  /** 只有顶层组本身有：直属子节点个数（下钻出来的孙节点没有这一项） */
  children?: number;
  pos: string;
}

export interface SceneStats {
  meshes: number;
  instanced: number;
  instances: number;
  shadowCasters: number;
  assets: Record<string, number>;
  geometryReuse: ReuseStats;
  materialReuse: ReuseStats;
  byType: Record<string, number>;
  byRoot: Record<string, number>;
  byRootChild: Record<string, number>;
  rootDump: RootDumpEntry[];
}

const reuse = (map: Map<unknown, number>): ReuseStats => ({
  unique: map.size,
  shared: [...map.values()].filter((n) => n > 1).length,
  maxUsers: Math.max(0, ...map.values()),
});

/**
 * 场景构成统计：drawCalls 大头出自哪类对象、挂在哪个顶层容器。
 *
 * <p>byType 按 geometry.type 分组（≈未合批 draw call 上限），byRoot 按场景
 * 直系子节点归组——cityGroup/palaceGroup/districtGroup 是静态建筑，
 * npcs/avatar/whale/粒子组是动态的，优化只挑静态且未实例化的组。</p>
 */
export function sceneStats(scene: THREE.Object3D): SceneStats {
  const byType: Record<string, number> = {};
  const byRoot: Record<string, number> = {};
  const byRootChild: Record<string, number> = {};
  const assets: Record<string, number> = {};
  const geomUsers = new Map<THREE.BufferGeometry, number>();
  const matUsers = new Map<THREE.Material, number>();
  let meshes = 0;
  let instanced = 0;
  let instances = 0;
  let shadowCasters = 0;
  scene.traverse((o) => {
    if (!isDrawable(o)) return;
    const mesh = o as THREE.Mesh;
    meshes++;
    const type = mesh.geometry?.type ?? o.type;
    byType[type] = (byType[type] ?? 0) + 1;
    // 找场景直系祖先：静态建筑三大容器 vs 动态对象（NPC/鲸/粒子）
    let root = o;
    while (root.parent && root.parent !== scene) root = root.parent;
    const rootName = root === o ? o.type : root.name || root.type;
    byRoot[rootName] = (byRoot[rootName] ?? 0) + 1;
    // 顶层匿名组再下钻一层（rootName → 直系子节点名）：「Group 469」这种大头必须
    // 知道具体挂的是谁才能下刀
    let child = o;
    while (child.parent && child.parent !== root && child.parent !== scene) {
      child = child.parent;
    }
    const childKey = `${rootName}/${child.name || child.type}`;
    byRootChild[childKey] = (byRootChild[childKey] ?? 0) + 1;
    if (o instanceof THREE.InstancedMesh) {
      instanced++;
      instances += o.count;
    }
    if (mesh.castShadow) shadowCasters++;
    // loadModelBatch 合并网格以源资产文件名命名——用于 e2e 验证换模到位；
    // prop-* 前缀用于实例化点缀（灯笼等）的同目的诊断
    if (mesh.name.endsWith('.glb') || mesh.name.startsWith('prop-')) {
      assets[mesh.name] = (assets[mesh.name] ?? 0) + 1;
    }
    /* 跨文件合批后（city-assets 的 MergePool）一个网格来自多份资产，名字不再等于
       文件名，来源记在 userData.sources。不在这里展开的话，「每份资产都上屏」这类
       门禁会把合并网格判成资产缺失——而它其实是被合了，不是没加载。 */
    const sources = mesh.userData?.sources as string[] | undefined;
    if (sources) {
      for (const s of sources) assets[s] = (assets[s] ?? 0) + 1;
    }
    if (mesh.geometry) geomUsers.set(mesh.geometry, (geomUsers.get(mesh.geometry) ?? 0) + 1);
    if (mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) matUsers.set(m, (matUsers.get(m) ?? 0) + 1);
    }
  });
  // 顶层匿名组逐子节点明细（名字 + 含 mesh 数）——「Group 469」归谁
  const rootDump = scene.children
    .filter((c) => !c.name || c.name === 'Group')
    .flatMap((c) => {
      let n = 0;
      c.traverse((o) => {
        if (isDrawable(o)) n++;
      });
      const self: RootDumpEntry = {
        name: c.name || '(anon)',
        type: c.type,
        meshes: n,
        children: c.children.length,
        pos: c.position.x.toFixed(0) + ',' + c.position.z.toFixed(0),
      };
      // 大组再下钻一层孙节点
      const subs = c.children.map((s) => {
        let m = 0;
        s.traverse((o) => {
          if (isDrawable(o)) m++;
        });
        return {
          name: s.name || '(anon)',
          type: s.type,
          meshes: m,
          pos: s.position.x.toFixed(0) + ',' + s.position.z.toFixed(0),
        };
      });
      return n >= 20 ? [self, ...subs.slice(0, 10)] : [];
    });
  return {
    meshes,
    instanced,
    instances,
    shadowCasters,
    assets,
    geometryReuse: reuse(geomUsers),
    materialReuse: reuse(matUsers),
    byType: Object.fromEntries(
      Object.entries(byType)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 20),
    ),
    byRoot: Object.fromEntries(
      Object.entries(byRoot)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 20),
    ),
    byRootChild: Object.fromEntries(
      Object.entries(byRootChild)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 40),
    ),
    rootDump,
  };
}
