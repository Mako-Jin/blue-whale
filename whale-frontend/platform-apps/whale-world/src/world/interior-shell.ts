/**
 * 殿内「壳」（P5.1 第三片）：一间厅里**不随殿变**的那部分。
 *
 * <p>P5.1 前两片把颜色与灯架变成了数据，但真正撑起这间屋子的是几何：台明、四壁、
 * 南门门扇、东耳房、八根檐柱、梁枋、藻井、公案、屏座、两座灯架的柱身、一只香炉。
 * 它们和 `interior.ts` 里的主题陈设、庭院幕布、匾额、光源、探针接线混在一千行里，
 * 想改"门洞再宽 20 公分"得先在一堆 `present()` 逻辑里找到那一行。</p>
 *
 * <p>这里把这段整体搬出来，边界按"重不重建"切：<b>壳只建一次、永远不重建</b>，
 * 所以凡是随殿变的东西（陈设、庭院配色、灯光、匾额）都不在这一片里。
 * 顺带把几何参数交给 {@link InteriorShellConfig}（`interior-shell` 的调用方
 * 只需给一份配置，不必知道哪根柱子在哪个坐标）。</p>
 *
 * <p><b>合批口径照旧：</b>同材质几何合并成一个 mesh——室内有 8 根柱、十几道梁枋、
 * 几十根格条，逐件 add 会产生上百个 draw call，比整座城的城墙还贵。合批后固定
 * 与材质种数相同的静态 mesh，DC 不随房间变大而涨。</p>
 *
 * <p><b>为什么几何与碰撞盒写在同一片里：</b>两者读同一批数字（墙厚、门洞宽、耳房矩形、
 * 公案与书格位置）。分开写就是"看得见却走不过去"和"撞空气"的来源。</p>
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Blocker } from './collision';
import type { PropMaterials } from './interior-props';
import { eastRoomRect, sideDeskRect, type InteriorShellConfig } from './interior-schema';

/** 门外庭院四色（配色由 `present()` 按分区改，材质本体归壳所有） */
export interface CourtMaterialSet {
  stone: THREE.MeshStandardMaterial;
  wall: THREE.MeshStandardMaterial;
  roof: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
}

/**
 * 壳的全部材质。
 *
 * <p>主题陈设（`interior-props.ts`）与门外庭院都从这里取材质——**同一份对象**，
 * 换殿只重建几何、不重建材质，这是"同材質合并"能一直成立的前提。</p>
 */
export interface ShellMaterials {
  floor: THREE.MeshStandardMaterial;
  stone: THREE.MeshStandardMaterial;
  wall: THREE.MeshStandardMaterial;
  pillar: THREE.MeshStandardMaterial;
  beam: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  gold: THREE.MeshStandardMaterial;
  textile: THREE.MeshStandardMaterial;
  /** 格扇：自发光，模拟天光透纸（`map` 是运行时画的 Canvas） */
  lattice: THREE.MeshBasicMaterial;
  /** 格扇木条：与纸面同一条"不受光"的路子（纸是自发光的，木条受光就会亮出一档） */
  latticeBar: THREE.MeshBasicMaterial;
  paper: THREE.MeshStandardMaterial;
  woodDark: THREE.MeshStandardMaterial;
  metal: THREE.MeshStandardMaterial;
  ceramic: THREE.MeshStandardMaterial;
  grain: THREE.MeshStandardMaterial;
  jade: THREE.MeshStandardMaterial;
  red: THREE.MeshStandardMaterial;
  redDark: THREE.MeshStandardMaterial;
  ember: THREE.MeshStandardMaterial;
  /** 经史子集四色卷轴（后墙书格与主题书格共用） */
  scrolls: THREE.MeshStandardMaterial[];
  /** 门外庭院专用：不能复用厅内材质，否则会把墙柱一起染了 */
  court: CourtMaterialSet;
  /** 主题陈设的材质包（与壳同源） */
  props: PropMaterials;
}

export interface InteriorShell {
  /** 壳的根节点（已加进场景、`visible=false`） */
  group: THREE.Group;
  materials: ShellMaterials;
  /** 合批后的静态 mesh：数量 = 用到的材质种数，拆除与单测都要用 */
  staticMeshes: THREE.Mesh[];
  /** 殿门开度：0 关 / 1 全开（P4.1 门自动开合） */
  setDoorOpen: (open: number) => void;
  /** 静态碰撞盒（世界坐标）：四壁 / 耳房 / 公案 / 书格 / 檐柱 */
  blockers: Blocker[];
  /** 只拆壳自己造的东西（合批几何、门扇与门廊几何、材质、格扇纸面贴图） */
  dispose: () => void;
}

/** 局部坐标 → 世界坐标（厅悬在城池上空，驻地是世界原点） */
export function localToWorld(
  origin: { x: number; z: number },
  lx: number,
  lz: number,
): { x: number; z: number } {
  return { x: origin.x + lx, z: origin.z + lz };
}

/** 把几何转成非索引并烘焙位移，便于按材质合批 */
function box(
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  ry = 0,
): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  if (ry !== 0) {
    g.rotateY(ry);
  }
  return g.toNonIndexed();
}

function cyl(
  rTop: number,
  rBottom: number,
  h: number,
  seg: number,
  x: number,
  y: number,
  z: number,
): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(rTop, rBottom, h, seg);
  g.translate(x, y, z);
  return g.toNonIndexed();
}

/**
 * 格扇的**糊纸暖光**（只有渐变，没有木条）。
 *
 * <p>室内不能真开窗（一开就看见天空盒和城池），但四壁全封闭会闷得像地窖。
 * 做法是在侧墙上立一块自发光的面：格心透出暮色般的暖光，看起来像"外面天还亮着"，
 * 实际一点光都没透进来。</p>
 *
 * <p><b>为什么只剩渐变（P5.3 第十八片）</b>：这张图原来是 512×768 的"渐变 + 木格条"，
 * 一张就 2.00MB——占殿内资产（4.43MB）的 45%，而且是**每进一次殿都要重画+重传**
 * 一次。但木格条是高频线稿、渐变是低频背景，两者的分辨率需求差两个数量级：
 * 渐变在 64×96 上双线性放大到 4.4 米墙面，误差来自曲率（径向渐变的二阶导极小），
 * 肉眼不可见；木条则永远是"欠采样就糊、过采样就吃显存"。所以把木条交给**几何**
 * （见 {@link latticeBars}）——它在任何距离都锐利，三块格扇的木条合计只有几百个
 * 顶点、并成一个静态 mesh（多 1 次 draw call）。64×96 是 24KB，比原来省 1.98MB。</p>
 */
export const LATTICE_GLOW_SIZE = { w: 64, h: 96 } as const;

function latticeGlowTexture(): THREE.CanvasTexture {
  const { w: W, h: H } = LATTICE_GLOW_SIZE;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    /* 半径与内径都按高度取比例（原有 512×768 上的 40 / 0.7×768），
       缩到 64×96 后渐变形状与原来逐点对应，不是"重新调了一个感觉像的" */
    const glow = ctx.createRadialGradient(W / 2, H / 2, 40 * (H / 768), W / 2, H / 2, H * 0.7);
    glow.addColorStop(0, '#f6e3bd');
    glow.addColorStop(0.6, '#dcc094');
    glow.addColorStop(1, '#8f7554');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * 一格扇的木条：竖档 + 横档 + 外框。
 *
 * <p>尺寸按原来贴图上的像素比例走（外框 15px、档条 5px ÷ 512px 宽），所以格子疏密
 * 与原来一致。档条没有沿用原来的 6px：贴图上的线经 mip 与双线性采样后两侧各有
 * 1–2px 软边，"实心"部分只有 4px 上下；几何是硬边，按 6px 做出来近景实测比原版
 * 粗约四成，按 5px 才落在同一档观感（同理外框 18px → 15px）。</p>
 *
 * <p><b>为什么是"面"不是"盒子"</b>：第一版做成 3cm 厚的盒子，结果外侧面的投影
 * 让档条又粗一圈，侧面的明暗交界还在每个交叉点画出一道脏点——而原来的木条只是
 * 漆在纸上的线。改成贴在纸前 4/6/8mm 的三层面片后，档条只剩"宽度 + 颜色"两个
 * 变量可调。三层面片各错开 2mm 是为了躲开交叉点的 z-fighting（共面必然打架，
 * 2mm 在 3 米观距下看不出来）。</p>
 *
 * @returns 面片几何（已烘进格扇局部坐标；旋转与落位由调用方做）
 *
 * <p>导出供单测（{@link interior-shell.test.ts}）：格条数、凸出量与共面关系是
 * "贴图换几何"这一片唯一会写错又看不出来的地方——少一根横档、横竖共面打架，
 * 单看截图都像"就这样"。</p>
 */
export function latticeBars(
  w: number,
  h: number,
  cols: number,
  rows: number,
): THREE.BufferGeometry[] {
  const barW = w * (5 / 512);
  const frameW = w * (15 / 512);
  /** 三层各自的凸出量（米）：纸面在 z=0，越小越像漆上去的 */
  const Z = { vertical: 0.004, horizontal: 0.006, frame: 0.008 };
  const out: THREE.BufferGeometry[] = [];
  const bar = (bw: number, bh: number, lx: number, ly: number, z: number) => {
    const g = new THREE.PlaneGeometry(bw, bh);
    g.translate(lx, ly, z);
    out.push(g.toNonIndexed());
  };
  // 竖档：整根通高
  for (let i = 1; i < cols; i++) {
    bar(barW, h, -w / 2 + (w / cols) * i, 0, Z.vertical);
  }
  // 横档：整根通宽
  for (let i = 1; i < rows; i++) {
    bar(w, barW, 0, -h / 2 + (h / rows) * i, Z.horizontal);
  }
  // 外框：左右两根夹在上下两根之间，四角不重叠
  bar(w, frameW, 0, h / 2 - frameW / 2, Z.frame);
  bar(w, frameW, 0, -h / 2 + frameW / 2, Z.frame);
  const innerH = h - frameW * 2;
  bar(frameW, innerH, -w / 2 + frameW / 2, 0, Z.frame);
  bar(frameW, innerH, w / 2 - frameW / 2, 0, Z.frame);
  return out;
}

/**
 * 建壳。
 *
 * @param options.scene 场景（壳自己加进去、拆除时自己摘掉）
 * @param options.origin 厅堂驻地（世界坐标；决定组位置与碰撞盒换算）
 * @param options.cfg 几何参数（`INTERIOR_SHELL`，P5.1 第三片起数据化）
 * @returns 壳的句柄
 */
export function buildInteriorShell(options: {
  scene: THREE.Scene;
  origin: { x: number; y: number; z: number };
  cfg: InteriorShellConfig;
}): InteriorShell {
  const { scene, origin, cfg } = options;
  const group = new THREE.Group();
  group.name = 'bww-interior';
  group.position.set(origin.x, origin.y, origin.z);
  group.visible = false;
  scene.add(group);

  const W = cfg.size.w;
  const D = cfg.size.d;
  const H = cfg.size.h;
  const { w: DOOR_W, h: DOOR_H, swing: DOOR_SWING } = cfg.door;
  const WALL_T = cfg.wallT;
  const SCREEN = cfg.screen;
  const deskZ = cfg.deskZ;
  const R = eastRoomRect(cfg);
  const SIDE_DESK = sideDeskRect(cfg);

  /* ---------------------------------------------------------------- 材质 */

  /** 金砖地：深灰褐、低反光。 roughness 卡在 0.62——太亮会像塑料，太哑看不出砖缝 */
  const matFloor = new THREE.MeshStandardMaterial({
    color: 0x33291f,
    roughness: 0.62,
    metalness: 0.08,
  });
  /** 台明与柱础：汉白玉偏暖 */
  const matStone = new THREE.MeshStandardMaterial({ color: 0x9d907a, roughness: 0.9 });
  /** 墙面：米色抹灰 */
  const matWall = new THREE.MeshStandardMaterial({ color: 0x8d7b62, roughness: 0.96 });
  /** 朱柱 */
  const matPillar = new THREE.MeshStandardMaterial({ color: 0x76291f, roughness: 0.78 });
  /** 梁枋：青绿彩画底 */
  const matBeam = new THREE.MeshStandardMaterial({ color: 0x2c5548, roughness: 0.8 });
  /** 天花与家具：深栗木 */
  const matWood = new THREE.MeshStandardMaterial({ color: 0x3d2a1c, roughness: 0.85 });
  /** 描金构件 */
  const matGold = new THREE.MeshStandardMaterial({
    color: 0xb08d3e,
    roughness: 0.5,
    metalness: 0.55,
  });
  /** 坐垫/地毯：随殿换色 */
  const matTextile = new THREE.MeshStandardMaterial({ color: 0x7a2f28, roughness: 0.95 });
  /** 格扇（自发光，模拟天光透纸） */
  const matLattice = new THREE.MeshBasicMaterial({ map: latticeGlowTexture(), toneMapped: false });
  /**
   * 格扇木条：`#63401f` 是按"画面上与原来那条漆线同深浅"逐档试出来的。
   *
   * <p>三个锚点（近景 1:1 采样同一根竖档）：原版漆线 `(115,90,58)`；`#482c12`
   * 压到 `(72,44,18)` 偏黑；受光木料 `matWoodDark` 抬到 `(125,78,43)` 偏亮。
   * `#63401f` 落在 `(139,106,71)`，与硬边带来的对比度提升搭配最接近原版观感。</p>
   *
   * <p>为什么必须走 `MeshBasicMaterial`：纸是自发光的（不参与光照），木条若用
   * 木料材质受光，同一盏檐灯会把整块格扇从"暗格剪影"变成"浅棕格子"——不是色差
   * 几个灰阶的问题，是观感换了一种。与纸面同一条不受光的路子才对得上。</p>
   */
  const matLatticeBar = new THREE.MeshBasicMaterial({ color: 0x63401f, toneMapped: false });
  /** 案上摊开的卷宗：米色纸 */
  const matPaper = new THREE.MeshStandardMaterial({ color: 0xd9cbaa, roughness: 0.95 });
  /** 深栗木：柜体背板、抽屉、桌椅腿 */
  const matWoodDark = new THREE.MeshStandardMaterial({ color: 0x2b1d13, roughness: 0.9 });
  /** 铁 / 青铜件：包角、锁、兵器 */
  const matMetal = new THREE.MeshStandardMaterial({
    color: 0x55595e,
    roughness: 0.42,
    metalness: 0.75,
  });
  /** 陶器：粮罐、茶具 */
  const matCeramic = new THREE.MeshStandardMaterial({ color: 0x6d8a7c, roughness: 0.35 });
  /** 粮食 / 土黄：粮囤、舆图山形 */
  const matGrain = new THREE.MeshStandardMaterial({ color: 0xc9a24a, roughness: 0.9 });
  /** 玉 / 水色：漏刻水面、浑仪中心 */
  const matJade = new THREE.MeshStandardMaterial({
    color: 0x4f7f6a,
    roughness: 0.32,
    metalness: 0.1,
  });
  /** 朱红：印泥、旗帜、鼓身 */
  const matRed = new THREE.MeshStandardMaterial({ color: 0x8f2f24, roughness: 0.8 });
  /** 深红：戏台梁枋 */
  const matRedDark = new THREE.MeshStandardMaterial({ color: 0x5e1d16, roughness: 0.85 });
  /** 炭火：炉膛自发光 */
  const matEmber = new THREE.MeshStandardMaterial({
    color: 0xff7a2a,
    emissive: 0xff5a10,
    emissiveIntensity: 1.4,
    roughness: 0.7,
  });
  /** 经史子集四色卷轴：后墙书格与主题书格共用 */
  const scrollColors = [0xb08d3e, 0x8a5a34, 0x4a6b5a, 0x6b3a3a].map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 }),
  );
  /* 殿外庭院专用材质：按分区换色，不能复用壳材质（否则会把厅内墙柱一起染了） */
  const matCourtStone = new THREE.MeshStandardMaterial({ color: 0xb9b09b, roughness: 0.9 });
  const matCourtWall = new THREE.MeshStandardMaterial({ color: 0x8f3a2c, roughness: 0.94 });
  const matCourtRoof = new THREE.MeshStandardMaterial({
    color: 0x9c7426,
    roughness: 0.55,
    metalness: 0.18,
  });
  const matCourtWood = new THREE.MeshStandardMaterial({ color: 0x76291f, roughness: 0.8 });

  const materials: ShellMaterials = {
    floor: matFloor,
    stone: matStone,
    wall: matWall,
    pillar: matPillar,
    beam: matBeam,
    wood: matWood,
    gold: matGold,
    textile: matTextile,
    lattice: matLattice,
    latticeBar: matLatticeBar,
    paper: matPaper,
    woodDark: matWoodDark,
    metal: matMetal,
    ceramic: matCeramic,
    grain: matGrain,
    jade: matJade,
    red: matRed,
    redDark: matRedDark,
    ember: matEmber,
    scrolls: scrollColors,
    court: {
      stone: matCourtStone,
      wall: matCourtWall,
      roof: matCourtRoof,
      wood: matCourtWood,
    },
    props: {
      wood: matWood,
      woodDark: matWoodDark,
      gold: matGold,
      stone: matStone,
      textile: matTextile,
      paper: matPaper,
      metal: matMetal,
      ceramic: matCeramic,
      grain: matGrain,
      jade: matJade,
      red: matRed,
      redDark: matRedDark,
      ember: matEmber,
      scrolls: scrollColors,
    },
  };

  /* ---------------------------------------------------------------- 合批 */
  /* 每类材质一个 BufferGeometry 列表，最后 merge 成一个 mesh：
     室内有 8 根柱、十几道梁枋、几十根格条，逐件 add 会产生上百个 draw call，
     在集显上比整座城的城墙还贵。合批后固定 7 个静态 mesh。 */
  const buckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const put = (mat: THREE.Material, geo: THREE.BufferGeometry) => {
    const list = buckets.get(mat);
    if (list) {
      list.push(geo);
    } else {
      buckets.set(mat, [geo]);
    }
  };

  /** 没进合批的几何（门扇、门环、门廊地面）：壳自己拆，别指望合并批次会带上它们 */
  const extraGeometries: THREE.BufferGeometry[] = [];

  /* ---------------------------------------------------------------- 地面与台明 */
  // 台明：比厅堂外扩 1.2 米、下沉 1 米，俯视时不至于像悬空的一块板
  put(matStone, box(W + 2.4, 1.0, D + 2.4, 0, -0.9, 0));
  // 金砖地：略高于台明顶面
  put(matFloor, box(W, 0.3, D, 0, -0.15, 0));

  /* ---------------------------------------------------------------- 四壁 */
  // 后墙
  put(matWall, box(W, H, WALL_T, 0, H / 2, -D / 2));
  // 西山墙
  put(matWall, box(WALL_T, H, D, -W / 2, H / 2, 0));
  // 东山墙：留出耳房门洞（P4.2 多房间首批）
  {
    const sideD = (D - R.doorW) / 2;
    const sideZ = R.doorW / 2 + sideD / 2;
    put(matWall, box(WALL_T, H, sideD, W / 2, H / 2, -sideZ));
    put(matWall, box(WALL_T, H, sideD, W / 2, H / 2, sideZ));
    put(matWall, box(WALL_T, H - R.doorH, R.doorW, W / 2, R.doorH + (H - R.doorH) / 2, 0));
  }
  // 前墙（南）：留门洞，左右各一段 + 门上过梁
  {
    const sideW = (W - DOOR_W) / 2;
    const sideX = DOOR_W / 2 + sideW / 2;
    put(matWall, box(sideW, H, WALL_T, -sideX, H / 2, D / 2));
    put(matWall, box(sideW, H, WALL_T, sideX, H / 2, D / 2));
    put(matWall, box(DOOR_W, H - DOOR_H, WALL_T, 0, DOOR_H + (H - DOOR_H) / 2, D / 2));
  }

  /* ---------------------------------------------------------------- 门框 */
  // 门洞两侧抱框 + 上槛：朱红，明确"这里是一道门"
  put(matPillar, box(0.34, DOOR_H, 0.5, -DOOR_W / 2 - 0.1, DOOR_H / 2, D / 2));
  put(matPillar, box(0.34, DOOR_H, 0.5, DOOR_W / 2 + 0.1, DOOR_H / 2, D / 2));
  put(matPillar, box(DOOR_W + 0.9, 0.4, 0.5, 0, DOOR_H + 0.1, D / 2));

  /* ---------------------------------------------------------------- 门扇（P4.1） */
  // 两扇木门挂在门洞两侧；玩家靠近向内开，走远再合上
  const doorLeaves: Array<{ pivot: THREE.Group; dir: number }> = [];
  {
    const leafW = DOOR_W / 2;
    const leafH = DOOR_H - 0.1;
    for (const sx of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(sx * (DOOR_W / 2), 0, D / 2);
      const leafGeo = new THREE.BoxGeometry(leafW, leafH, 0.12);
      const leaf = new THREE.Mesh(leafGeo, matWoodDark);
      // 门扇自门框向门洞中央展开；pivot 转动时整扇向内摆
      leaf.position.set(-sx * (leafW / 2), leafH / 2, 0);
      leaf.castShadow = true;
      leaf.receiveShadow = true;
      pivot.add(leaf);
      const ringGeo = new THREE.TorusGeometry(0.16, 0.03, 6, 12);
      const ring = new THREE.Mesh(ringGeo, matGold);
      ring.position.set(-sx * (leafW - 0.45), 2.3, 0.08);
      pivot.add(ring);
      group.add(pivot);
      extraGeometries.push(leafGeo, ringGeo);
      doorLeaves.push({ pivot, dir: sx });
    }
  }

  /* ---------------------------------------------------------------- 东耳房（P4.2） */
  {
    const sideCx = (R.x0 + R.x1) / 2;
    // 耳房门框：与南门同色，朝主厅开
    put(matPillar, box(0.5, R.doorH, 0.34, R.x0, R.doorH / 2, -R.doorW / 2 - 0.1));
    put(matPillar, box(0.5, R.doorH, 0.34, R.x0, R.doorH / 2, R.doorW / 2 + 0.1));
    put(matPillar, box(0.5, 0.4, R.doorW + 0.9, R.x0, R.doorH + 0.1, 0));
    // 台明与金砖地
    put(matStone, box(R.w + 0.8, 1.0, R.d + 0.8, sideCx, -0.9, 0));
    put(matFloor, box(R.w, 0.3, R.d, sideCx, -0.15, 0));
    // 三面墙 + 平顶：比主厅矮，是附属房不是第二座正殿
    put(matWall, box(WALL_T, R.h, R.d, R.x1, R.h / 2, 0));
    for (const sz of [-1, 1]) {
      put(matWall, box(R.w, R.h, WALL_T, sideCx, R.h / 2, (sz * R.d) / 2));
    }
    put(matBeam, box(R.w + 0.4, 0.2, R.d + 0.4, sideCx, R.h + 0.1, 0));
    // 东墙的格扇窗统一在下面的「格扇」一片里建（纸面 + 木条要一起算坐标）
    // 一张小案：耳房是候见 / 小坐之处，案上摊着旧档
    put(matWood, box(1.4, 0.1, 0.8, SIDE_DESK.x, 0.82, SIDE_DESK.z));
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        put(
          matWoodDark,
          box(0.08, 0.78, 0.08, SIDE_DESK.x + sx * 0.55, 0.4, SIDE_DESK.z + sz * 0.25),
        );
      }
    }
  }

  /* ---------------------------------------------------------------- 柱与梁 */
  // 檐柱 8 根：四角 + 每边中点。柱础石鼓另配
  const colX = W / 2 - 1.7;
  const colZ = D / 2 - 1.7;
  const columns: Array<[number, number]> = [];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      columns.push([sx * colX, sz * colZ]);
    }
  }
  // 东侧中点让给耳房门洞，只保留西侧中点柱
  columns.push([-colX, 0]);
  for (const [x, z] of columns) {
    put(matPillar, cyl(0.27, 0.31, H - 0.2, 12, x, (H - 0.2) / 2, z));
    put(matStone, cyl(0.42, 0.46, 0.26, 12, x, 0.13, z));
  }

  // 纵向大梁（沿 x）：两根，架在檐柱上
  for (const sz of [-1, 1]) {
    put(matBeam, box(W - 0.8, 0.5, 0.42, 0, H - 0.5, sz * colZ));
  }
  // 横向次梁（沿 z）：三根
  for (const x of [-colX, 0, colX]) {
    put(matBeam, box(0.36, 0.42, D - 0.8, x, H - 0.95, 0));
  }
  // 额枋（贴着四壁一圈，压住墙顶与梁的接缝）
  put(matBeam, box(W - 0.2, 0.34, 0.3, 0, H - 1.3, -D / 2 + 0.3));
  put(matBeam, box(0.3, 0.34, D - 0.2, -W / 2 + 0.3, H - 1.3, 0));
  put(matBeam, box(0.3, 0.34, D - 0.2, W / 2 - 0.3, H - 1.3, 0));

  /* ---------------------------------------------------------------- 天花与藻井 */
  put(matWood, box(W, 0.3, D, 0, H + 0.15, 0));
  // 藻井：三层递减方框，越往里越金
  for (let i = 0; i < 3; i++) {
    const s = 11 - i * 3.2;
    put(matGold, box(s, 0.14, s * (D / W), 0, H - 0.02 - i * 0.08, 0));
  }
  // 中心明镜（小圆盘）
  put(matGold, cyl(1.5, 1.5, 0.1, 24, 0, H - 0.35, 0));

  /* ---------------------------------------------------------------- 地衣（毯） */
  put(matTextile, box(6.4, 0.05, 9.2, 0, 0.025, -0.6));
  // 毯边描金两道
  put(matGold, box(6.8, 0.03, 0.16, 0, 0.04, -5.25));
  put(matGold, box(6.8, 0.03, 0.16, 0, 0.04, 4.05));

  /* ---------------------------------------------------------------- 公案 */
  /* 公案是"在这里办公"的视觉锚点：案面、围板、四条腿，案上摊着卷宗与笔架。
     屏风立在案后 1.2 米，玩家走到案前按 E，视线正好越过案面看到整块屏风。 */
  put(matWood, box(4.0, 0.16, 1.5, 0, 1.0, deskZ));
  put(matWood, box(3.8, 0.62, 1.2, 0, 0.62, deskZ));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      put(matWood, box(0.18, 0.9, 0.18, sx * 1.75, 0.45, deskZ + sz * 0.55));
    }
  }
  // 案上：摊开的卷宗（浅色薄板）+ 笔架 + 笔 + 印盒
  put(matPaper, box(1.5, 0.03, 0.9, -0.6, 1.1, deskZ + 0.1, 0.06));
  put(matWood, box(0.7, 0.14, 0.28, 0.95, 1.15, deskZ));
  put(matWood, box(0.05, 0.5, 0.05, 0.95, 1.42, deskZ));
  put(matGold, box(0.34, 0.22, 0.34, 1.55, 1.19, deskZ + 0.2));

  // 案后一张圈椅（简化：坐面 + 靠背 + 扶手）
  put(matWood, box(1.0, 0.14, 0.9, 0, 0.52, deskZ - 1.35));
  put(matWood, box(1.0, 1.1, 0.16, 0, 1.1, deskZ - 1.78));
  for (const sx of [-1, 1]) {
    put(matWood, box(0.14, 0.55, 0.9, sx * 0.42, 0.28, deskZ - 1.35));
    put(matWood, box(0.14, 0.22, 0.8, sx * 0.5, 0.78, deskZ - 1.35));
  }
  put(matTextile, box(0.86, 0.08, 0.76, 0, 0.62, deskZ - 1.35));

  /* ---------------------------------------------------------------- 后墙书格 */
  /* 后墙两具立柜由主题陈设统一生成（`interior-props.ts` 的 backCabinet）：
     皇家放卷轴、内城放陶罐货品、外城放书册。这样换殿时柜内东西跟着换，
     但柜体位置不变——室内碰撞盒仍可固定复用。 */

  /* ---------------------------------------------------------------- 屏座 */
  /* 室内不用告示亭（那是街上的东西），改用落地座屏的须弥座：
     一条厚木座 + 两侧抱鼓，屏风插在座中。 */
  put(matWood, box(5.6, 0.3, 0.7, SCREEN.x, 0.15, SCREEN.z));
  put(matStone, box(5.9, 0.12, 0.9, SCREEN.x, 0.05, SCREEN.z));
  for (const sx of [-1, 1]) {
    put(matGold, box(0.3, 0.5, 0.3, SCREEN.x + sx * 2.6, 0.42, SCREEN.z));
  }
  /* 屏壁：屏风之后一块深色木壁。
     屏风纸面是米色的，后墙也是米色的，远看两块糊在一起——刚进殿时玩家
     根本认不出"那里立着一块屏"。加一层深色壁板把纸面衬出来，顺便像是
     屏风本来就嵌在壁龛里。 */
  put(matWood, box(6.6, 4.2, 0.14, 0, 2.2, -D / 2 + 0.36));
  put(matBeam, box(7.0, 0.22, 0.2, 0, 4.38, -D / 2 + 0.36));

  /* ---------------------------------------------------------------- 香炉（炉身） */
  /* 炉火与香烟单独成 mesh（在 interior.ts 里，随 E 添香点亮），炉身随壳合批。 */
  put(matGold, cyl(0.34, 0.42, 0.44, 12, 0, 0.32, -1.9));
  put(matGold, cyl(0.4, 0.36, 0.16, 12, 0, 0.62, -1.9));
  put(matGold, cyl(0.08, 0.08, 0.3, 8, 0, 0.82, -1.9));
  // 三足
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    put(matGold, cyl(0.06, 0.08, 0.24, 6, Math.cos(a) * 0.28, 0.12, -1.9 + Math.sin(a) * 0.28));
  }

  /* ---------------------------------------------------------------- 落地灯架（柱身） */
  /* 灯柱、灯托、底座随壳合批；灯罩与点光在 interior.ts 里，按殿换色。 */
  for (const [lx, lz] of cfg.lamps) {
    put(matWood, cyl(0.11, 0.14, 3.2, 8, lx, 1.6, lz));
    put(matGold, cyl(0.5, 0.42, 0.1, 10, lx, 3.24, lz));
    put(matWood, cyl(0.34, 0.42, 0.2, 10, lx, 0.1, lz));
  }

  /* ---------------------------------------------------------------- 左侧香炉（炉身） */
  /* 左侧灯架靠门一侧再立一只三足香炉：炉身随壳合批，炉火与香烟单独成 mesh，
     按 E 添香时点起。与灯架错开 2.4 米，两个交互点不会完全重叠。 */
  const [incenseX, incenseZ] = cfg.incense;
  put(matWood, cyl(0.32, 0.4, 0.86, 10, incenseX, 0.43, incenseZ));
  put(matGold, cyl(0.44, 0.3, 0.26, 12, incenseX, 0.99, incenseZ));
  put(matGold, cyl(0.16, 0.12, 0.08, 8, incenseX, 1.16, incenseZ));

  /* ---------------------------------------------------------------- 格扇（P5.3 第十八片） */
  /* 三块格扇：两山墙内侧各一块，耳房东墙一扇小窗。
     纸面（自发光暖光）按材质合批，木条进 `matWood` 批次——**木条不做贴图**：
     它是高频线稿，画在贴图里就得为 4.4 米宽的板子存 512 像素才不糊（2MB），
     做成几何则任何观距都锐利，代价只有几百个顶点。 */
  const LATTICE = { cols: 4, rows: 6 };
  const latticePanels: Array<{
    w: number;
    h: number;
    x: number;
    y: number;
    z: number;
    ry: number;
  }> = [
    // 山墙内侧：东侧北移，给耳房门洞让位
    { w: 4.4, h: 4.8, x: -(W / 2 - 0.22), y: 3.0, z: -0.4, ry: Math.PI / 2 },
    { w: 4.4, h: 4.8, x: W / 2 - 0.22, y: 3.0, z: -4.0, ry: -Math.PI / 2 },
    // 耳房东墙：给耳房一点光
    { w: 2.4, h: 1.8, x: R.x1 - 0.22, y: 1.7, z: 0, ry: -Math.PI / 2 },
  ];
  for (const panel of latticePanels) {
    const paper = new THREE.PlaneGeometry(panel.w, panel.h);
    paper.rotateY(panel.ry);
    paper.translate(panel.x, panel.y, panel.z);
    put(matLattice, paper);
    for (const geo of latticeBars(panel.w, panel.h, LATTICE.cols, LATTICE.rows)) {
      geo.rotateY(panel.ry);
      geo.translate(panel.x, panel.y, panel.z);
      /* 木条与纸面同一批静态 mesh（各自按材质合一）：三块格扇共 36 根档条，
         合计 216 个三角形、1 次绘制，比原来那张 2MB 贴图便宜两个数量级 */
      put(matLatticeBar, geo);
    }
  }

  /* ---------------------------------------------------------------- 合批写场景 */
  const staticMeshes: THREE.Mesh[] = [];
  for (const [mat, list] of buckets) {
    if (list.length === 0) {
      continue;
    }
    const geo = list.length === 1 ? list[0] : mergeGeometries(list, false);
    if (!geo) {
      continue;
    }
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    group.add(mesh);
    staticMeshes.push(mesh);
  }

  /* ---------------------------------------------------------------- 室内碰撞 */
  /* 与渲染同一套数字（墙厚、门洞宽、耳房矩形、案与书格的位置），不另写一组坐标：
     "看得见却走不过去"和"撞空气"都是两套数字各改各的结果。 */
  const staticBlockers: Blocker[] = [];
  {
    const push = (lx: number, lz: number, hx: number, hz: number) => {
      const p = localToWorld(origin, lx, lz);
      staticBlockers.push({ x: p.x, z: p.z, hx, hz, kind: 'hall' });
    };
    const halfT = WALL_T / 2 + 0.05;
    // 后墙
    push(0, -D / 2, W / 2, halfT);
    // 西山墙
    push(-W / 2, 0, halfT, D / 2);
    // 东山墙：留耳房门洞，并补耳房三面墙与小案
    {
      const sideD = (D - R.doorW) / 2;
      const sideZ = R.doorW / 2 + sideD / 2;
      push(W / 2, -sideZ, halfT, sideD / 2);
      push(W / 2, sideZ, halfT, sideD / 2);
      push(R.x1, 0, halfT, R.d / 2);
      push((R.x0 + R.x1) / 2, R.z0, R.w / 2, halfT);
      push((R.x0 + R.x1) / 2, R.z1, R.w / 2, halfT);
      push(SIDE_DESK.x, SIDE_DESK.z, 0.8, 0.5);
    }
    // 前墙两段（留门洞）
    {
      const sideW = (W - DOOR_W) / 2;
      const sideX = DOOR_W / 2 + sideW / 2;
      push(-sideX, D / 2, sideW / 2, halfT);
      push(sideX, D / 2, sideW / 2, halfT);
    }
    // 公案（含椅子：玩家不该从案后穿过去）
    push(0, deskZ - 0.6, 2.1, 1.5);
    // 书架
    push(-(W / 2 - 3.4), -D / 2 + 1.2, 1.35, 0.35);
    push(W / 2 - 3.4, -D / 2 + 1.2, 1.35, 0.35);
    // 角柱（细，但不加会从柱子里穿过去）
    for (const [x, z] of columns) {
      push(x, z, 0.36, 0.36);
    }
  }

  /* ---------------------------------------------------------------- 门廊地面 */
  /* 门外一小段砖地：玩家站在门口不至于看到脚下一片虚空。
     这块在合批之后才加，所以单独成 mesh（不要再 put——buckets 已经烧成静态 mesh 了）。 */
  {
    const porchGeo = box(DOOR_W + 3, 0.3, 3.4, 0, -0.15, D / 2 + 1.7);
    const porch = new THREE.Mesh(porchGeo, matStone);
    group.add(porch);
    extraGeometries.push(porchGeo);
  }

  function setDoorOpen(open: number): void {
    const t = Math.max(0, Math.min(1, open));
    for (const leaf of doorLeaves) {
      leaf.pivot.rotation.y = -leaf.dir * t * DOOR_SWING;
    }
  }

  function dispose(): void {
    for (const mesh of staticMeshes) {
      mesh.geometry.dispose();
    }
    for (const geo of extraGeometries) {
      geo.dispose();
    }
    for (const mat of [
      matFloor,
      matStone,
      matWall,
      matPillar,
      matBeam,
      matWood,
      matGold,
      matTextile,
      matLattice,
      matLatticeBar,
      matPaper,
      matWoodDark,
      matMetal,
      matCeramic,
      matGrain,
      matJade,
      matRed,
      matRedDark,
      matEmber,
      matCourtStone,
      matCourtWall,
      matCourtRoof,
      matCourtWood,
    ]) {
      mat.dispose();
    }
    for (const mat of scrollColors) {
      mat.dispose();
    }
    matLattice.map?.dispose();
    scene.remove(group);
  }

  return { group, materials, staticMeshes, setDoorOpen, blockers: staticBlockers, dispose };
}
