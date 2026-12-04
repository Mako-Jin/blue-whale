/**
 * 静态建筑合批（自 city.ts 抽出，纳入类型检查）。
 *
 * <p>真机（HD 630）实测：1486 个 Mesh、1154 份独立几何、全帧 1100+ draw calls，
 * 其中 static-palace 620 / static-district 168 / static-city 84 全是恒不动的建筑。
 * 这里把同一材质的静态 mesh 并成一个大 mesh，容器本身无位移，世界位置不变。</p>
 *
 * <p>口径：</p>
 * <ul>
 *   <li>按「材质对象 + 投影标志 + 接收阴影 + 几何属性签名」分桶——不同材质的
 *       瓦/墙/柱不能并，否则材质分配丢失；匾额自带贴图各自独立，天然不误并。</li>
 *   <li>半透明、InstancedMesh、带 onBeforeRender 的对象跳过（前者排序会乱，
 *       后者已被实例化，后者还有运行时回调）。</li>
 *   <li>子节点的局部变换先 updateMatrixWorld，再 applyMatrix4 烘进几何。</li>
 *   <li>mergeGeometries 要求所有几何属性一致，签名相同才并；万一并失败，
 *       整桶原样保留，绝不丢可见性。</li>
 *   <li>原几何 dispose 前去重：廊柱等常共享一份 geometry。</li>
 * </ul>
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export interface BatchStats {
  /** 合并出的批次数 */
  merged: number;
  /** 省下的 draw call 数（每桶元素数 - 1 之和） */
  saved: number;
}

/** 把 `root` 子树里同材质的静态 mesh 合批（就地改写 root 的子节点）。 */
export function batchStaticContainer(root: THREE.Group, label: string): BatchStats {
  root.updateMatrixWorld(true);
  const buckets = new Map<string, THREE.Mesh[]>();
  // 只取直接挂在容器子树里的 Mesh；嵌套 Group（如每座宫殿的 g）也遍历进去
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    if (o instanceof THREE.InstancedMesh || o instanceof THREE.SkinnedMesh) return;
    const mesh = o;
    if (
      typeof mesh.onBeforeRender === 'function' &&
      mesh.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender
    ) {
      return;
    }
    const mat = mesh.material as THREE.Material | THREE.Material[];
    if (Array.isArray(mat) || !mat || mat.transparent || mat.opacity < 1) return;
    // 属性签名：mergeGeometries 只并属性集合完全一致的几何
    const attrs = Object.keys(mesh.geometry.attributes).sort().join(',');
    const indexed = mesh.geometry.index ? 'i' : 'n';
    const groups = mesh.geometry.groups.length > 0 ? `g${mesh.geometry.groups.length}` : 'g0';
    const key = `${mat.uuid}|${mesh.castShadow ? 1 : 0}${mesh.receiveShadow ? 1 : 0}|${attrs}|${indexed}|${groups}`;
    const list = buckets.get(key);
    if (list) list.push(mesh);
    else buckets.set(key, [mesh]);
  });

  let merged = 0;
  let saved = 0;
  for (const [key, list] of buckets) {
    if (list.length < 3) continue; // 2 个以下合并收益不抵拷贝开销
    const geos = list.map((m) => m.geometry.clone().applyMatrix4(m.matrixWorld));
    let combined: THREE.BufferGeometry;
    try {
      const result = mergeGeometries(geos, false);
      if (!result) {
        geos.forEach((g) => g.dispose());
        continue;
      }
      combined = result;
    } catch {
      geos.forEach((g) => g.dispose());
      continue;
    }
    const template = list[0];
    const batch = new THREE.Mesh(combined, template.material);
    batch.name = `batch-${label}-${key.slice(0, 8)}`;
    batch.castShadow = template.castShadow;
    batch.receiveShadow = template.receiveShadow;
    batch.matrixAutoUpdate = false;
    batch.updateMatrix();
    // 几何已烘焙世界变换，再挂到 root（root 无位移/旋转）不会二次偏移
    root.add(batch);
    const oldGeos = new Set(list.map((m) => m.geometry));
    list.forEach((m) => m.parent?.remove(m));
    oldGeos.forEach((g) => g.dispose());
    merged++;
    saved += list.length - 1;
  }
  return { merged, saved };
}
