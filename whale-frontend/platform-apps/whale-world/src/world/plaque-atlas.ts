/**
 * 殿匾图集合批（P5.3 第廿一片，2026-12-09）。
 *
 * <p>换模之后 `static-palace` 里留下约 30 块殿匾：每块一个 5.4×2.1 米面片、
 * 一张 512×200 贴图、各一次绘制——面数几乎为零（共约 60 个三角形），却是
 * 城中最大的单块绘制来源（占 392 次的 8.7%）。本模块把它们合并成**一张图集 +
 * 一个共享材质 + 一个 mesh**，1 次绘制收口。</p>
 *
 * <h2>为什么图集下放弃殿匾懒建（P5.3 第九片的懒建在这里反而不成立）</h2>
 * <p>懒建省的是**显存**：60 米外只发 8×4 占位，走近才画 512×200 真图。但图集
 * 是一张固定尺寸纹理，某个分区画占位还是真图，这张纹理在 GPU 上的占用**完全
 * 一样**——懒建在图集下省不了显存，只省十几毫秒的 CPU 绘制，却要付出"走近
 * 重画分区 → 整张图集重传 → 一帧卡顿"的代价。所以殿匾开局一次画齐真图；
 * 坊门匾 / 路牌 / 城门匾不进图集，`plaque-lazy.ts` 那条链原样保留。</p>
 *
 * <h2>为什么不碰 palace.ts 的建造路径</h2>
 * <p>图集化是**建城 + 换模之后的后处理**：扫描 `palaceGroup` 下带
 * `userData.plaqueText` 的匾面片，读题字、读世界矩阵，把几何 UV 改写到图集分区，
 * 材质统一成共享图集材质，随后交给既有的 `batchStaticContainer` 并成 1 个
 * mesh。程序化殿宇的建造、换模保留、碰撞/寻路全部零改动。low 档（软渲染
 * e2e）同样图集化，路径一致。</p>
 *
 * <p>**识别键为什么是 `plaqueText` 而不是 `userData.plaque`**：后者挂在殿组上
 * （`palace.ts` 用 `g.userData.plaque` 让换模保留面片），换模后匾是那个保留组
 * 的子网格，网格自身没有这个键；按它扫只会得到 0 块。题字是建殿时写在**面片**
 * 上的纯数据，换模前后都跟着面片走，才是稳定的识别键。</p>
 *
 * <h2>i18n</h2>
 * <p>换语言时整张图集重画（题字用 `ct()` 的当前语言取词）。文字烤在纹理里，
 * 改不了节点；这是与单张匾相同的口径。</p>
 */
import * as THREE from 'three';
import { ct } from './city-terms';
import { PLAQUE_CLASSIC_COLORS, PLAQUE_DESIGN, paintPlaqueInto, takePlaque } from './textures';
import { scaleTexPixels, textTextureScale } from './texture-quality';

/** 图集分区尺寸按贴图档位缩（与单张匾同一档，避免图集反而更清晰/更糊） */
export function atlasTileSize(): { w: number; h: number } {
  return scaleTexPixels(PLAQUE_DESIGN.w, PLAQUE_DESIGN.h, textTextureScale());
}

/** 一块匾在图集里的槽位 */
interface Tile {
  mesh: THREE.Mesh;
  /** 中文题字（i18n 的查词键） */
  text: string;
  /** 分区左上角（像素） */
  x: number;
  y: number;
}

export interface PlaqueAtlasStats {
  /** 进图集的匾块数 */
  tiles: number;
  /** 图集像素宽 */
  width: number;
  /** 图集像素高 */
  height: number;
  /** 合并后共用的材质名（供资产报表/E2E 核对） */
  materialName: string;
}

export interface PlaqueAtlasHandle {
  /** 共享图集材质（合批按它分桶） */
  material: THREE.MeshBasicMaterial;
  /** 图集纹理 */
  texture: THREE.CanvasTexture;
  stats(): PlaqueAtlasStats;
  /** 换语言：按当前语言重画整张图集 */
  relabel(): void;
  /** 换纪：按主题两色重画整张图集（图集是一张大 canvas，就地重绘不重建材质） */
  reskin(bg: string, fg: string): void;
  /** 释放图集纹理与材质（整页卸载时调） */
  dispose(): void;
}

/** 图集材质名：`__bwwAssets` 用它做归属，把 30 块匾记成一项 */
const ATLAS_MATERIAL_NAME = 'bww-plaque-atlas';

/**
 * 把 `root` 子树里的殿匾图集化。
 *
 * @param root 含殿匾的容器（palaceGroup）
 * @param cols 图集列数，默认 8；行数按匾数向上取整
 * @returns 图集句柄；无匾时返回 tiles=0 的空句柄（不创建纹理/材质）
 */
export function atlasizePlaques(root: THREE.Object3D, cols = 8): PlaqueAtlasHandle {
  root.updateMatrixWorld(true);

  // 一次性收集：题字由 palace.ts 写在匾面片上，换模保留面片时一并保留
  const found: { mesh: THREE.Mesh; text: string }[] = [];
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const text = mesh.userData.plaqueText;
    if (typeof text !== 'string' || text.length === 0) return;
    found.push({ mesh, text });
  });

  // 无匾（单测空容器 / 将来某档跳过殿匾）：不建纹理与材质，返回可安全 dispose 的空句柄
  if (found.length === 0) {
    const emptyCanvas = document.createElement('canvas');
    emptyCanvas.width = 0;
    emptyCanvas.height = 0;
    const emptyTex = new THREE.CanvasTexture(emptyCanvas);
    const emptyMat = new THREE.MeshBasicMaterial();
    return {
      material: emptyMat,
      texture: emptyTex,
      stats: () => ({ tiles: 0, width: 0, height: 0, materialName: ATLAS_MATERIAL_NAME }),
      relabel: () => undefined,
      reskin: () => undefined,
      dispose: () => {
        emptyTex.dispose();
        emptyMat.dispose();
      },
    };
  }

  const tile = atlasTileSize();
  const rows = Math.max(1, Math.ceil(found.length / cols));
  const atlasW = tile.w * cols;
  const atlasH = tile.h * rows;

  const canvas = document.createElement('canvas');
  canvas.width = atlasW;
  canvas.height = atlasH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('plaque-atlas: 无法获取 2D 画布上下文');
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.name = ATLAS_MATERIAL_NAME;

  const material = new THREE.MeshBasicMaterial({ map: texture, toneMapped: false });
  material.name = ATLAS_MATERIAL_NAME;

  const tiles: Tile[] = [];
  found.forEach(({ mesh, text }, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = col * tile.w;
    const y = row * tile.h;
    tiles.push({ mesh, text, x, y });

    // 把面片的 UV 从 0..1 重映射到这块分区。CanvasTexture 的 V 轴与 canvas 的
    // y 轴相反：canvas y=0 是顶行，对应 UV v=1。故 u 正比于 x，v 反比于 y。
    const uv = mesh.geometry.attributes.uv;
    if (!uv) return;
    for (let k = 0; k < uv.count; k += 1) {
      const u = uv.getX(k);
      const v = uv.getY(k);
      uv.setXY(k, (x + u * tile.w) / atlasW, 1 - (y + (1 - v) * tile.h) / atlasH);
    }
    uv.needsUpdate = true;

    // 材质统一成共享图集材质：原有单张贴图/材质在这里就没人用了，直接释放，
    // 不留半张图集半张单张的显存双份。占位图还要从懒建登记表里取走——否则
    // 稍后创建的 plaque-lazy 驱动会把这批"没人认领"的占位记成 unmatched 报警。
    const oldMat = mesh.material as THREE.Material | THREE.Material[];
    mesh.material = material;
    const drop = (mat: THREE.Material): void => {
      const map = (mat as THREE.Material & { map?: THREE.Texture | null }).map;
      if (map) {
        takePlaque(map);
        map.dispose();
      }
      mat.dispose();
    };
    if (Array.isArray(oldMat)) oldMat.forEach(drop);
    else drop(oldMat);
  });

  /* 图集当前的两色：换语言重画要沿用它们，换纪则先改两色再整张重画 */
  let ink = { bg: PLAQUE_CLASSIC_COLORS.bg as string, fg: PLAQUE_CLASSIC_COLORS.fg as string };

  function repaint(): void {
    tiles.forEach((slot) => {
      paintPlaqueInto(
        ctx!,
        ct(slot.text),
        slot.x,
        slot.y,
        tile.w / PLAQUE_DESIGN.w,
        tile.h / PLAQUE_DESIGN.h,
        ink.bg,
        ink.fg,
      );
    });
    texture!.needsUpdate = true;
  }
  repaint();

  return {
    material,
    texture,
    stats: () => ({
      tiles: tiles.length,
      width: atlasW,
      height: atlasH,
      materialName: ATLAS_MATERIAL_NAME,
    }),
    relabel: repaint,
    reskin: (bg: string, fg: string) => {
      if (ink.bg === bg && ink.fg === fg) return;
      ink = { bg, fg };
      repaint();
    },
    dispose: () => {
      texture.dispose();
      material.dispose();
    },
  };
}
