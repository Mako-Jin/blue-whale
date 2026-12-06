/**
 * 告示亭 —— 屏风的"实体外壳"。
 *
 * <p>屏风本身是 CSS3D 元素：WebGL 里一个三角形都没有，所以不投影、不参与
 * 深度、也从任何角度看都是一块平板。加了底座和脚下暗斑之后它不再"浮着"，
 * 但绕到侧面仍然是一张纸——因为它真的只有一张纸。</p>
 *
 * <p>这里给每面屏风配一座真亭子：石台、两根柱、上下枋、两坡瓦顶加正脊。
 * 全是 WebGL 实体，参与光照与阴影，从侧面、斜后方看都是"城里有座告示亭"，
 * 屏风只是挂在亭子中间的那块板。内容仍是 DOM（字是矢量、输入框是真的、
 * 滚动是真的），点击照旧走 screen.ts 的贴脸放大。</p>
 *
 * <p><b>为什么一套几何服务三档屏风：</b>三档尺寸几乎等比
 * （2.2×1.4 / 3.4×2.1 / 5.0×3.1，宽比 1 : 1.55 : 2.27、高比 1 : 1.5 : 2.2），
 * 所以按中屏建一套、实例矩阵统一缩放 {@code w / 3.4} 就够了。柱子会跟着粗一点、
 * 顶会跟着高一点，正好是大亭配大屏。</p>
 *
 * <p><b>代价：</b>2 个 draw call（木构件 1 + 瓦顶 1），与原来的 1 个底座相比净增 1。
 * 31 座亭子共 62 个实例，顶点不到 1 万。</p>
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** 基准尺寸：中屏。所有构件按它建，实例按 w / BASE_W 缩放 */
export const HALL_BASE_W = 3.4;
/** 石台高度（米）：屏风底边插进台面 6cm，见 screen.ts 的 SCREEN_FOOT_LIFT */
export const HALL_BASE_H = 0.22;
/**
 * 上枋底面高度（米，基准尺寸下）。
 *
 * <p>屏风顶必须正好顶到这条线：低一点会把屏风顶压进去，高一点会在板上沿
 * 留一条"洞里能看见背景"的缝，两者都很难看。screen.ts 按它反算亭子的
 * 竖向缩放（见 placeHall），所以这里必须是导出常量，不能在几何里写死。</p>
 */
export const HALL_BEAM_BOTTOM = 2.26;

/** 木构件颜色：柱、枋。不能太深——殿前常年背光，深胡桃在暗背景上会整根消失 */
const WOOD = 0x8a5a34;
/** 石台颜色：与城里汉白玉台基同一族，比木色亮，剪影上才分得开"石头"和"木头"。
 *  原来 0xada596 在正午直射下几乎泛白，正面看像一块水泥板；压到 0x9c9484
 *  仍比木构件亮一档，但不再抢屏风纸面的注意力。 */
const STONE = 0x9c9484;
/** 瓦顶颜色：青灰。第一版 0x5a6570 太深——亭子多立在城墙根，本来就在阴影里，
 *  再乘上天空 IBL 的冷蓝，整片屋顶退成深藏青，和背后的青砖墙糊成一块。
 *  提到 0x7b8284 后仍偏冷（瓦该是青的），但亮度足以从暗墙前浮出来。 */
const TILE = 0x7b8284;

/** 造一个已经摆好位的长方体几何 */
function box(
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  /* 统一转非索引：BoxGeometry 带索引，而 mergeGeometries 在索引/非索引混用时
     会静默丢面（城墙那次整段墙消失就是这个）。这里全部非索引，最稳。 */
  return g.toNonIndexed();
}

/**
 * 木构件：石台 + 柱础 + 柱 + 下枋 + 上枋。
 *
 * <p><b>亭子必须明显比牌面宽</b>：中屏宽 3.4，柱位在 x=±2.2、石台 4.8 宽，
 * 屏风两侧各空出 0.42 米。第一版把柱放在 ±1.78（贴着屏风边），
 * 结果柱子完全被屏风边缘盖住，看着就是"屏风自己有了一圈边框"——
 * 亭子等于白做。空出这一截，从正面才看得见"板是挂在两根柱中间的"。</p>
 *
 * <p><b>上枋底必须与屏风顶齐平</b>：中屏底边 0.16 + 高 2.1 = 2.26，
 * 所以上枋中心 2.345（高 0.17，底 2.26）。高一点会露出"板上面有个洞"，
 * 低一点会把屏风顶压进去——两者都很难看。</p>
 */
function buildStoneGeometry(): THREE.BufferGeometry {
  // 石台：比屏风宽 1.4、深 1.0，屏风插进台面
  return box(4.8, HALL_BASE_H, 1.0, 0, HALL_BASE_H / 2, 0);
}

function buildWoodGeometry(): THREE.BufferGeometry {
  const halfSpan = 2.4; // 与石台同宽
  const colX = 2.2; // 柱心距中线
  /* 柱径 0.32：第一版 0.18 太细——11 米外只有 16px，在背光的殿墙前整根消失，
     看着就是"屏风旁边什么也没有"。古建亭柱径高比约 1:7，2.04 高的柱配 0.3 左右。 */
  const colW = 0.42;
  const parts: THREE.BufferGeometry[] = [
    // 下枋：屏风下沿那根横档，挡住"板插进台子"的接缝
    box(halfSpan * 2, 0.12, 0.24, 0, 0.28, 0),
    // 上枋：柱头之间，顶下面那道梁；底边 = 屏风顶
    box(halfSpan * 2, 0.17, 0.28, 0, HALL_BEAM_BOTTOM + 0.085, 0),
  ];
  for (const sx of [-1, 1]) {
    parts.push(
      // 柱础
      box(0.62, 0.1, 0.62, sx * colX, 0.27, 0),
      // 柱：从台面顶（0.22）到上枋底（2.26）
      box(colW, 2.04, colW, sx * colX, 1.24, 0),
    );
  }

  /* 抱框：贴着屏风两侧立起来的一对窄木框，前后进深 0.16。
     屏风是 CSS3D 平面，厚度为零——侧面看永远是一张纸挑在两根柱子之间。
     加这一对之后，斜看能看见木料的进深，屏风才像"嵌在板框里的纸面"。
     只做左右、不做上下：上枋与下枋本来就压在屏风的顶边和底边（各遮
     5~18cm），再加横框就变成把内容裁掉一圈。框料 5cm 宽也是同理——
     屏风自身的 DOM 木框已有 9cm 视觉边，3D 框再宽就是"框套框"。 */
  const FRAME_W = 0.05;
  const FRAME_D = 0.16;
  const panelHalf = HALL_BASE_W / 2;
  const panelH = HALL_BEAM_BOTTOM - 0.16;
  for (const sx of [-1, 1]) {
    parts.push(
      box(FRAME_W, panelH, FRAME_D, sx * (panelHalf + FRAME_W / 2), 0.16 + panelH / 2, 0),
    );
  }

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) {
    throw new Error('[screen-hall] 木构件几何合并失败');
  }
  return merged;
}

/**
 * 瓦顶：两坡 + 正脊 + 两端封檐板。
 *
 * <p>坡面绕 x 轴转 ±0.52 rad（约 30°），脊在 z=0、檐在 z=±0.72。
 * 坡心 2.64 → 檐口 2.466（略高于上枋顶 2.43，压住梁头）、脊 2.814。</p>
 */
function buildTileGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const slope = 0.52;
  const halfDepth = 0.4;
  const eaveY = 2.64;
  const span = 5.0; // 檐口总宽：比石台再出檐 0.2
  /** 每坡瓦垄数：13 条在 5 米檐口上约 0.38m 一垄，远看是"瓦"，近看也不是搓板 */
  const RUNGS = 13;
  for (const sz of [-1, 1]) {
    const g = new THREE.BoxGeometry(span, 0.07, 0.8);
    /* rotateX(+θ) 把 +z 端压向 -y：前坡（+z）要"外低内高"，
       所以前坡取 +θ、后坡取 -θ，两片在脊处交成 ∧。 */
    g.rotateX(sz * slope);
    g.translate(0, eaveY, sz * halfDepth * Math.cos(slope));
    parts.push(g.toNonIndexed());

    /* 瓦垄：没有它，屋顶就是一块斜灰板——中式屋顶的辨识度全靠这一排棱。
       每条垄与坡面同角度，只沿坡面法线抬起 5cm，看着是"垄压在瓦面上"。
       法线 = rotateX(sz·θ) 作用在 (0,1,0) 上 = (0, cosθ, sz·sinθ)。
       注意 z 分量是 **sz·sin**（不是 -sz·sin）：写成负号就是把垄推进瓦面里，
       瓦面 0.07 厚、垄 0.055 厚，沉 5cm 后整条埋掉——屋顶又变回一块斜板。 */
    const ny = Math.cos(slope);
    const nz = sz * Math.sin(slope);
    for (let i = 0; i < RUNGS; i += 1) {
      const x = -span / 2 + (span * (i + 0.5)) / RUNGS;
      /* 垄断面 0.12 宽 × 0.075 高：占空比 31%。第一版 0.1×0.055（26%）
         在 8 米外只剩一条 1px 的亮线，等于没画。 */
      const rung = new THREE.BoxGeometry(0.12, 0.075, 0.78);
      rung.rotateX(sz * slope);
      rung.translate(x, eaveY + ny * 0.05, sz * halfDepth * Math.cos(slope) + nz * 0.05);
      parts.push(rung.toNonIndexed());
    }

    // 封檐板：坡面外端那圈立板，剪影上让檐口"有厚度"
    const fascia = new THREE.BoxGeometry(span + 0.04, 0.13, 0.06);
    fascia.translate(0, eaveY - 0.174, sz * 0.72);
    parts.push(fascia.toNonIndexed());
  }
  /* 正脊：压在两坡交点。0.11 高在 5 米檐口上细得像一条线（第一版就是），
     加到 0.2 才有"脊"的剪影；两端各出一小段脊头，压住坡角。 */
  parts.push(box(span + 0.08, 0.2, 0.18, 0, eaveY + 0.2, 0));
  for (const sx of [-1, 1]) {
    parts.push(box(0.16, 0.3, 0.22, sx * (span / 2 + 0.02), eaveY + 0.24, 0));
  }
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) {
    throw new Error('[screen-hall] 瓦顶几何合并失败');
  }
  return merged;
}

/** 一座亭子的两个 InstancedMesh（木 + 瓦） */
export interface ScreenHalls {
  /** 石台批 */
  stone: THREE.InstancedMesh;
  /** 木构件批（柱/枋/柱础） */
  wood: THREE.InstancedMesh;
  /** 瓦顶批（坡面/脊/封檐） */
  tile: THREE.InstancedMesh;
  /** 写一个实例（index 由调用方分配）。stoneMatrix 可单独给，见 set 注释 */
  set: (index: number, matrix: THREE.Matrix4, stoneMatrix?: THREE.Matrix4) => void;
  /** 隐藏一个实例（屏风收起时） */
  hide: (index: number) => void;
  dispose: () => void;
}

/**
 * 建两批 InstancedMesh 并挂进场景。
 *
 * @param scene 主场景
 * @param capacity 上限（现有 31 面屏风，留一倍余量）
 */
export function createScreenHalls(scene: THREE.Scene, capacity: number): ScreenHalls {
  const stoneGeo = buildStoneGeometry();
  const woodGeo = buildWoodGeometry();
  const tileGeo = buildTileGeometry();
  /* 用受光的 MeshStandard（与城里其他构件同口径），而不是 MeshBasic：
     平色材质下所有面亮度完全一致，瓦垄的顶面与侧面渲染成同一个颜色——
     几何起伏在画面上<b>等于不存在</b>（正交俯视验证过：坡面一片平）。
     之前一度改成 Basic 是因为"殿前亭子黑成剪影"，但那其实是深棕色木料
     贴着亮色殿墙产生的对比错觉，不是没光：场景有 IBL（scene.environment），
     强度 0.55~0.85，阴影里也有天光。
     保险起见仍给一点 emissive 兜底，保证最暗时不低于底色的 15%，
     不至于在檐影里退化成纯黑块。 */
  const shade = (color: number, rough: number) =>
    new THREE.MeshStandardMaterial({
      color,
      roughness: rough,
      metalness: 0.02,
      emissive: color,
      emissiveIntensity: 0.18,
    });
  const stoneMat = shade(STONE, 0.92);
  const woodMat = shade(WOOD, 0.85);
  const tileMat = shade(TILE, 0.7);

  const make = (geo: THREE.BufferGeometry, mat: THREE.Material, name: string) => {
    const mesh = new THREE.InstancedMesh(geo, mat, capacity);
    mesh.name = name;
    mesh.count = 0;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(mesh);
    return mesh;
  };

  const stone = make(stoneGeo, stoneMat, 'bww-screen-hall-stone');
  const wood = make(woodGeo, woodMat, 'bww-screen-hall-wood');
  const tile = make(tileGeo, tileMat, 'bww-screen-hall-tile');

  /* 隐藏用"缩到 1e-4 + 沉到地下"：全 0 矩阵会把顶点塌到世界原点，
     包围球缩成一个点，整批可能被视锥剔除——和底座踩过的是同一个坑。 */
  const hidden = new THREE.Matrix4().makeScale(1e-4, 1e-4, 1e-4).setPosition(0, -500, 0);

  return {
    stone,
    wood,
    tile,
    /* 石台可以独立给矩阵：亭子按屏风高度做了竖向缩放（小屏的亭子更矮），
       而石台的高度必须是**绝对** 0.22 米——屏风底边固定在 0.16 米，
       台面若跟着缩到 0.15，小屏的板就悬空 1cm，露出下面那道缝。
       不传 stoneMatrix 时退回与木构件同一套矩阵。 */
    set: (index, matrix, stoneMatrix) => {
      stone.setMatrixAt(index, stoneMatrix ?? matrix);
      wood.setMatrixAt(index, matrix);
      tile.setMatrixAt(index, matrix);
      stone.instanceMatrix.needsUpdate = true;
      wood.instanceMatrix.needsUpdate = true;
      tile.instanceMatrix.needsUpdate = true;
    },
    hide: (index) => {
      for (const m of [stone, wood, tile]) {
        m.setMatrixAt(index, hidden);
        m.instanceMatrix.needsUpdate = true;
      }
    },
    dispose: () => {
      for (const m of [stone, wood, tile]) {
        scene.remove(m);
        m.dispose();
      }
      stoneGeo.dispose();
      woodGeo.dispose();
      tileGeo.dispose();
      stoneMat.dispose();
      woodMat.dispose();
      tileMat.dispose();
    },
  };
}
