/**
 * 资产换模（GLB 皮）与批量合批（自 city.ts 抽出，纳入类型检查）。
 *
 * <p>城里的建筑先按 layout 数据程序化建出「骨」（台基/殿身/屋顶/匾额），再异步
 * 用 Blender 出的 GLB 换「皮」。换皮只换外形：碰撞、寻路、屏风锚点全走
 * city-layout.json 的逻辑数据，匾额是 i18n 动态纹理，不烘进模型、换模后保留。</p>
 *
 * <p>同资产多实例只 load 一次，几何按实例矩阵烘进世界坐标、再按材质合并——
 * N 实例 × M 材质只占 M 个 draw call。加载失败静默保留程序化几何：首帧即有
 * 形，不白屏不弹窗（但换模验收必须看 `__bwwScene().assets` 的证据，不能靠截图）。</p>
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * 模型根路径。
 *
 * <p><b>BASE_URL 可能没有尾斜杠</b>（qiankun 注入场景实测为 `'/world'`），直接
 * 拼会变成 `/worldassets/...`，全量 404 且静默兜底成程序化几何——P1/P2 的换模
 * 曾因此整整两批"看似成功"。</p>
 */
export const MODEL_BASE = `${(import.meta.env?.BASE_URL ?? '/').replace(/\/+$/, '')}/assets/models`;

/**
 * 殿宇资产注册表：nodeKey → GLB 文件名。
 *
 * <p>由 `tools/blender/hall-variants.json` 清单生成；同尺寸同色对的殿共用一个
 * 变体文件，由 {@link mountSwapBatch} 按文件分批。<b>新增殿坊必须在这里登记</b>，
 * 否则那块地永远只有程序化低模（单测 `city-assets.test.ts` 钉住这条）。</p>
 */
export const HALL_MODEL_FILES: Record<string, string> = {
  'shushu-hall': 'main-hall.glb',
  // 皇城内：八中枢配殿 + 南广场两角小阁（小阁 w6/d5/s0.5，勿套配殿模型）
  'shumi-hall': 'side-hall.glb',
  'duzhi-hall': 'side-hall.glb',
  'cangshu-hall': 'side-hall.glb',
  'shichen-hall': 'side-hall.glb',
  'zhengshi-hall': 'side-hall.glb',
  'kaogong-hall': 'side-hall.glb',
  'tongzheng-hall': 'side-hall.glb',
  'qiju-hall': 'side-hall.glb',
  'dianji-pavilion': 'pavilion.glb',
  'yuheng-pavilion': 'pavilion.glb',
  // 内城十二坊（绿顶红墙五殿共用 hall-hubu，其余按色顶/色墙一殿一变体）
  'hubu-hall': 'hall-hubu.glb',
  'jiangzuo-bureau': 'hall-hubu.glb',
  'yingzao-bureau': 'hall-hubu.glb',
  'mengfu-hall': 'hall-hubu.glb',
  'xuanfu-court': 'hall-hubu.glb',
  'gongbu-hall': 'hall-gongbu.glb',
  'libu-hall': 'hall-libu.glb',
  'libu-ritual-hall': 'hall-libu-ritual.glb',
  'bingbu-hall': 'hall-bingbu.glb',
  'hanlin-academy': 'hall-hanlin.glb',
  'xingtan-hall': 'hall-xingtan.glb',
  'shibosi-hall': 'hall-shibosi.glb',
  // 外城九处
  'yuefang-stage': 'hall-yuefang.glb',
  'yingxi-stage': 'hall-yingxi.glb',
  'qingyi-stage': 'hall-qingyi.glb',
  'youyi-stage': 'hall-youyi.glb',
  'chuanxin-stage': 'hall-chuanxin.glb',
  'yutu-stage': 'hall-yutu.glb',
  'guanxing-stage': 'hall-guanxing.glb',
  'zhinang-stage': 'hall-zhinang.glb',
  'wenku-stage': 'hall-wenku.glb',
};

/** 一个换模实例：世界矩阵 + 被替换的程序化组 + 要保留的对象（匾额）。 */
export interface SwapEntry {
  matrix: THREE.Matrix4;
  strip?: THREE.Group;
  keep?: THREE.Object3D;
}

/** 待换模清单：GLB 文件名 → 该文件的全部实例。 */
export type SwapBatch = Map<string, SwapEntry[]>;

export function createSwapBatch(): SwapBatch {
  return new Map();
}

/**
 * 登记一个要换模的殿。
 *
 * @returns 是否真的登记了（没配资产的殿返回 false，调用方可据此断言覆盖）
 */
export function regSwap(
  batch: SwapBatch,
  nodeKey: string | undefined,
  yaw: number,
  x: number,
  z: number,
  strip: THREE.Group,
): boolean {
  const file = nodeKey ? HALL_MODEL_FILES[nodeKey] : undefined;
  if (!file) {
    return false;
  }
  const list = batch.get(file) ?? [];
  list.push({
    matrix: new THREE.Matrix4().makeRotationY(yaw).setPosition(x, 0, z),
    strip,
    keep: strip.userData.plaque as THREE.Object3D | undefined,
  });
  batch.set(file, list);
  return true;
}

/**
 * 按**世界坐标**重铺盒式 UV：拿顶点法线挑主轴，把该面投到对应的两个世界轴上，
 * 再除以 `meters` 得到「每 N 米一循环」的贴图密度。
 *
 * <p>Blender 导出的每个 box 面的 UV 都是 0..1，砖纹贴上去会被拉成整面一块
 * （20 米宽的城台正面 = 一张砖纹放大 20 倍）。门楼换模后城台要和两侧城墙用
 * 同一张砖纹材质，UV 必须按米重铺，砖缝才对得上。</p>
 */
export function reprojectBoxUV(geo: THREE.BufferGeometry, meters: number): void {
  if (!(meters > 0)) {
    return;
  }
  const pos = geo.attributes.position;
  const nor = geo.attributes.normal;
  const uv = geo.attributes.uv;
  if (!pos || !nor || !uv) {
    return;
  }
  for (let i = 0; i < pos.count; i++) {
    const ax = Math.abs(nor.getX(i));
    const ay = Math.abs(nor.getY(i));
    const az = Math.abs(nor.getZ(i));
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (ay >= ax && ay >= az) uv.setXY(i, x / meters, z / meters);
    else if (ax >= az) uv.setXY(i, z / meters, y / meters);
    else uv.setXY(i, x / meters, y / meters);
  }
  uv.needsUpdate = true;
}

/** 释放一个程序化组里除 `keep` 外的全部几何与材质。 */
function stripGroup(strip: THREE.Group, keep?: THREE.Object3D): void {
  for (const child of [...strip.children]) {
    if (child === keep) {
      continue;
    }
    strip.remove(child);
    child.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) {
        return;
      }
      mesh.geometry.dispose();
      const m = mesh.material;
      if (Array.isArray(m)) m.forEach((mm) => mm.dispose());
      else m.dispose();
    });
  }
}

/**
 * 批量换模入口：同一资产多实例只 load 一次，加载后把各实例几何按实例矩阵烘进
 * 世界坐标、按材质合并成大 mesh 挂到 `parent`。`strip` 组中除 `keep`（匾额）外
 * 的程序化几何被替换并释放；`strip` 省略时只叠加（门楼：结构在构建期已跳过）。
 *
 * @param matMap 可选：把 GLB 里的材质名（wall/ashlar/red…）换成城里的共享材质。
 *        门楼必须给——否则城台用 GLB 自带的浅灰纯色，和两侧砖纹城墙站在一起
 *        就是「一块白板堵在门洞上」。
 * @param uvMeters 可选：给换上来的材质重铺世界坐标 UV（砖纹按米）。
 */
export function loadModelBatch(
  url: string,
  entries: SwapEntry[],
  parent: THREE.Object3D,
  matMap?: Record<string, THREE.Material>,
  uvMeters = 0,
): void {
  if (entries.length === 0) {
    return;
  }
  new GLTFLoader().load(
    url,
    (gltf) => {
      const src: { geo: THREE.BufferGeometry; mat: THREE.Material }[] = [];
      gltf.scene.updateMatrixWorld(true);
      gltf.scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) {
          return;
        }
        // 把节点自身 TRS 烘进顶点：Blender 导出的 box 部件尺寸在节点 scale 上，
        // 不烘的话合并后全部塌成 1³ 方块（石狮/门/窗曾因此消失）。
        src.push({
          geo: mesh.geometry.clone().applyMatrix4(mesh.matrixWorld),
          mat: mesh.material as THREE.Material,
        });
      });
      if (src.length === 0) {
        return;
      }
      for (const e of entries) {
        if (e.strip) {
          stripGroup(e.strip, e.keep);
        }
      }
      const byMat = new Map<THREE.Material, THREE.BufferGeometry[]>();
      const pick = (m: THREE.Material) => {
        if (!matMap) {
          return m;
        }
        // GLB 材质名可能带 .001 这类 Blender 去重后缀
        const key = (m.name || '').split('.')[0].toLowerCase();
        return matMap[key] ?? m;
      };
      for (const e of entries) {
        for (const s of src) {
          const g = s.geo.clone().applyMatrix4(e.matrix);
          if (uvMeters > 0) {
            reprojectBoxUV(g, uvMeters);
          }
          const mat = pick(s.mat);
          const list = byMat.get(mat);
          if (list) list.push(g);
          else byMat.set(mat, [g]);
        }
      }
      const fileName = url.slice(url.lastIndexOf('/') + 1);
      for (const [mat, geos] of byMat) {
        const merged = mergeGeometries(geos, false);
        geos.forEach((g) => g.dispose());
        if (!merged) {
          continue;
        }
        const mesh = new THREE.Mesh(merged, mat);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        // e2e 诊断：能认出合并网格来自哪个资产
        mesh.name = fileName;
        parent.add(mesh);
      }
    },
    undefined,
    () => {
      /* 加载失败静默保留程序化几何兜底：首帧即有形，不白屏不报错弹窗 */
    },
  );
}

/** 按文件把整批待换模清单打完（low 档由调用方决定要不要调）。 */
export function mountSwapBatch(batch: SwapBatch, parent: THREE.Object3D): void {
  for (const [file, entries] of batch) {
    loadModelBatch(`${MODEL_BASE}/${file}`, entries, parent);
  }
}
