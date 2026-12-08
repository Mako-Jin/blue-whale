import * as THREE from 'three';
import { paintPlaqueTexture, pendingPlaques, takePlaque } from './textures';

/**
 * 匾额贴图懒建驱动（P5.3 第九片）。
 *
 * <p>配对的另一半在 `textures.ts`：`setPlaqueLazy(true)` 之后 `plaqueTexture()`
 * 先发 8×4 占位图并登记待画信息，本模块负责"玩家走近就把真图换上去"。</p>
 *
 * <p>为什么阈值取 60 米：匾额 5.4×2.1 米，FOV 52° 下屏幕高度约 `2324/d` 像素，
 * 60 米处是 39px —— 匾上三四个字每个只剩十来个像素，本来就读不出来。在这个
 * 距离上升级，玩家还没到能辨认的观距（约 40 米内）就已经看到真图，感知不到
 * 切换。取更近（如 46 米 = 50px）跳变会更明显，取更远则白白多建一批。</p>
 *
 * <p>为什么每帧跑而不是节流：待建清单最多 32 条，一次遍历只是 32 次距离平方
 * 比较（直接读 `matrixWorld` 的第 13–15 个元素，不触发矩阵更新），成本远低于
 * 一次 `performance.now()` 以外的任何事。而节流在软渲染下是灾难——1.6fps 时
 * "每 12 帧"等于 7.5 秒，传送进殿后会盯着空白匾额好几秒。</p>
 */

/** 升级距离（米）：超过它就只留占位 */
export const PLAQUE_NEAR_METERS = 60;

export interface PlaqueLazyStats {
  /** 开场时登记的匾总数（占位纹理数） */
  total: number;
  /** 已换成真图的块数 */
  built: number;
  /** 仍挂占位的块数 */
  pending: number;
  /**
   * 找不到使用者的占位纹理数。
   *
   * <p>正常恒 0。非 0 意味着某块匾的贴图没挂到任何 mesh 上（被合批吃掉、
   * 或材质根本没进场景）——那它永远停在占位图，画面会缺一块匾。驱动不会
   * 自己修，只把它报出来，让 `__bwwPlaques()` 在 e2e 里能拦住。</p>
   */
  unmatched: number;
  /** 最近一次升级耗时（ms），看单块上传的真实代价 */
  lastBuildMs: number;
}

export interface PlaqueLazyHandle {
  /** 每帧调：相机移到近处的匾就换成真图 */
  update(camera: THREE.Camera): void;
  stats(): PlaqueLazyStats;
}

interface Slot {
  /** 匾的网格（世界矩阵是距离来源） */
  mesh: THREE.Mesh;
  /** 挂占位图的材质（升级后 `map` 指向真图） */
  material: THREE.MeshBasicMaterial;
  /** 占位纹理本身，用作 `pendingPlaques()` 的键 */
  placeholder: THREE.Texture;
}

/**
 * 建一个匾额懒建驱动。
 *
 * @param roots 需要扫描的根节点（宫殿组 / 外城装饰组 / 坊墙组）
 * @param near  升级距离（米），默认 {@link PLAQUE_NEAR_METERS}
 */
export function createPlaqueLazy(
  roots: THREE.Object3D[],
  near = PLAQUE_NEAR_METERS,
): PlaqueLazyHandle {
  const pending = pendingPlaques();
  const total = pending.size;
  const slots: Slot[] = [];
  let built = 0;
  let lastBuildMs = 0;

  // 一次性收集：占位纹理是 Map 的键，所以按材质反查就够了，不必猜命名
  for (const root of roots) {
    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      const material = mesh.material;
      if (!material || Array.isArray(material)) return;
      const map = (material as THREE.MeshBasicMaterial).map;
      if (!map || !pending.has(map)) return;
      slots.push({
        mesh,
        material: material as THREE.MeshBasicMaterial,
        placeholder: map,
      });
    });
  }

  const unmatched = Math.max(0, total - slots.length);
  if (unmatched > 0) {
    console.warn(`[plaque-lazy] ${unmatched}/${total} 块匾的占位图没挂到任何网格上，它们会一直空着`);
  }

  const near2 = near * near;
  const camPos = new THREE.Vector3();

  function upgrade(slot: Slot): void {
    const info = takePlaque(slot.placeholder);
    if (!info) return;
    const t0 = performance.now();
    const real = paintPlaqueTexture(info.text, info.bg, info.fg);
    slot.material.map = real;
    // 换的是 map 这个 uniform 的值，program 的 USE_MAP 开关没变，不重编译；
    // 但 three 的 `refreshUniformsCommon` 只在渲染时读一次 material.map，
    // 所以这里必须留一句，让材质在下一帧重新收集 uniform。
    slot.material.needsUpdate = true;
    built += 1;
    lastBuildMs = performance.now() - t0;
  }

  return {
    update(camera: THREE.Camera): void {
      if (slots.length === 0) return;
      camera.getWorldPosition(camPos);
      let write = 0;
      for (let i = 0; i < slots.length; i += 1) {
        const slot = slots[i];
        const e = slot.mesh.matrixWorld.elements;
        const dx = e[12] - camPos.x;
        const dy = e[13] - camPos.y;
        const dz = e[14] - camPos.z;
        if (dx * dx + dy * dy + dz * dz > near2) {
          slots[write] = slot;
          write += 1;
          continue;
        }
        upgrade(slot);
      }
      slots.length = write;
    },
    stats(): PlaqueLazyStats {
      return { total, built, pending: slots.length, unmatched, lastBuildMs };
    },
  };
}
