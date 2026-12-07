/**
 * 城墙与门楼（Phase 5.2 第十二片，自 city.ts 抽出，纳入类型检查）。
 *
 * <p>一次性搭完「外城 / 内城」两层城防：四面墙（券门 / 券脸 / 压顶 / 女墙）、
 * 六座门楼、角楼与马面、护城河，以及门楼的换模与合批收口。皇城墙仍留在
 * `city.ts`（它挂在 palaceGroup 上，与皇城中轴同组收口），复用它返回的
 * {@link CityFortificationHandle.wallMats}。</p>
 *
 * <p>本模块的收益全在 draw call：三套几何都先进桶再 merge——城墙两桶
 * （砖 / 整石）、门楼十桶、垛口一桶，最后每桶 1 个 mesh。逐件 add 会白吃
 * 上百 DC（实测 441 → 558，直接顶穿门禁的 498）。</p>
 *
 * <p>门洞宽度取 {@code GATE_HALF × 2}：视觉门洞与 collision.ts 的门洞分段
 * 必须同宽，否则会出现「看得见门、走不过去」的静默缺陷。</p>
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { loadModelBatch } from './city-assets';
import { TEX_METERS } from './city-geometry';
import { buildGateTower as buildGateTowerImpl, createGateBuckets } from './city-gate';
import { buildWallSide, createWallBatch, flushMerlons, type WallMaterials } from './city-wall';
import { CITY_GEOMETRY, GATE_HALF } from './layout';
import { createMoat } from './moat';
import { createWallDecor } from './wall-corner';

/** 材质工厂的参数子集：本模块只用到这两项 */
export interface MaterialSpec {
  roughness?: number;
  metalness?: number;
}

export type MaterialFactory = (color: number, spec?: MaterialSpec) => THREE.Material;

/** 城防用到的共享材质（全部由 city.ts 建好传入，保证全城同一张砖纹） */
export interface FortificationMaterials {
  wall: THREE.Material;
  ashlar: THREE.Material;
  wallDark: THREE.Material;
  stone: THREE.Material;
  red: THREE.Material;
  redDark: THREE.Material;
  wood: THREE.Material;
  gold: THREE.Material;
  /** 黄琉璃瓦（角楼 / 桥顶） */
  royalRoof: THREE.Material;
  /** 护城河水面（半透明，单独挂场景） */
  water: THREE.Material;
  /** 桥头灯笼（每帧按昼夜改色） */
  lantern: THREE.Material;
  lanternGlow: THREE.Material;
}

export interface CityFortificationOptions {
  scene: THREE.Scene;
  /** 画质档：low（软渲染 e2e）不换门楼 GLB */
  quality: 'low' | 'mid' | 'high';
  /** 资产根路径（BASE_URL 去掉尾斜杠），门楼 GLB 由它拼出 */
  modelBase: string;
  materials: FortificationMaterials;
  /** 门楼板 / 两层瓦顶这类只在本模块用的材质，交给城里的材质工厂建 */
  material: MaterialFactory;
}

export interface CityFortificationHandle {
  /** 全城静态装饰组（城墙 / 门楼 / 角楼 / 护城河附属） */
  cityGroup: THREE.Group;
  /** 砖面 + 整石面，皇城墙 flush 垛口时复用 */
  wallMats: WallMaterials;
  /** 最近门楼那盏点光（逐帧就位，见 city.ts 的灯影段） */
  gateLight: THREE.PointLight;
  /** 有门名的门楼锚点（x/z + 门外朝向） */
  gateAnchors: { x: number; z: number; yaw: number }[];
}

/**
 * 一次搭完外城 / 内城城防：四面墙 → 四座外城门楼 → 内城墙与两座门楼 →
 * 角楼马面 → 护城河 → 门楼换模与合批收口。
 */
export function createCityFortifications(
  options: CityFortificationOptions,
): CityFortificationHandle {
  const { scene, quality, materials: mats, material } = options;

  const merlonMatrices: THREE.Matrix4[] = [];

  /* 六个门楼 × 数十个构件，逐个 mesh add 会白吃上百 draw call；构件几何乘上
     门楼世界矩阵后按材质入桶，末尾每桶 mergeGeometries 成 1 个 mesh。 */
  const gateGeo = createGateBuckets();
  /** 匾额面片（每面一张独立贴图，合不了批）与檐灯世界坐标 */
  const gateSigns: THREE.Mesh[] = [];
  const gateLanternPos: THREE.Vector3[] = [];
  /** 有门名的门楼锚点（x/z + 门外朝向），供"最近门楼"那盏点光逐帧就位 */
  const gateAnchors: { x: number; z: number; yaw: number }[] = [];
  /**
   * 门楼檐灯的实际照明（只此一盏，逐帧移到最近的门楼）。
   *
   * <p>檐灯本身是 MeshBasicMaterial + 溢光壳，只"看着亮"不照别人；四个门外各挂
   * 一盏点光会让所有材质的灯数常量翻倍（实测吃 3~4fps），而四门外相距 180m，
   * 同一时刻只可能靠近一座——一盏跟着最近门楼走，视觉等价、开销一份。</p>
   */
  const gateLight = new THREE.PointLight(0xffa060, 0, 34, 2);
  gateLight.name = 'gate-light';
  scene.add(gateLight);

  /* ---- S9/P1 门楼资产：四座外城门楼用 Blender 模型（城台→两坡顶→鸱吻整塔）。
   * 匾额（i18n 金字）与檐下灯笼仍走程序化合批。low 档不换模，结构照建。 ---- */
  const gateModelAssets: Record<string, { url: string }> = {
    南薰門: { url: `${options.modelBase}/assets/models/gate-tower.glb` },
    望江門: { url: `${options.modelBase}/assets/models/gate-tower.glb` },
    朝陽門: { url: `${options.modelBase}/assets/models/gate-tower.glb` },
    鯨津門: { url: `${options.modelBase}/assets/models/gate-tower.glb` },
  };
  const gateModelEntries: { matrix: THREE.Matrix4 }[] = [];
  /* 门楼装配的产出全部落到同一个 sink 上（几何桶 / 匾额 / 檐灯 / 锚点 / 换模待办），
     实现在 city-gate.ts，末尾统一合批。 */
  const gateSink = {
    buckets: gateGeo,
    signs: gateSigns,
    lanternPos: gateLanternPos,
    anchors: gateAnchors,
    modelEntries: gateModelEntries,
  };
  const buildGateTower = (
    x: number,
    z: number,
    yaw: number,
    scale: number,
    roofBucket: 'roofOuter' | 'roofInner',
    name: string | null,
  ) =>
    buildGateTowerImpl(
      gateSink,
      { quality, modelAssets: gateModelAssets },
      x,
      z,
      yaw,
      scale,
      roofBucket,
      name,
    );

  const cityGroup = new THREE.Group();
  cityGroup.name = 'static-city';
  scene.add(cityGroup);

  // 外城（尺度来自 city-layout.json）
  const OUTER = CITY_GEOMETRY.outerWall;
  /* 城墙合批的两种材质：砖面与整石面（外城 / 内城 / 皇城共用） */
  const wallMats: WallMaterials = { wall: mats.wall, ashlar: mats.ashlar };
  const cityWallBatch = createWallBatch(wallMats);
  /* 城墙三段（外城 / 内城 / 皇城）共用同一条装配口径：位置参数顺序固定在
     city-wall.ts 的 WallSideOptions，这里只补材质桶与垛口桶的默认值。 */
  const buildWall = (
    half: number,
    height: number,
    thick: number,
    along: 'x' | 'z',
    sign: number,
    gateW: number,
    gateH: number,
    batch: ReturnType<typeof createWallBatch>,
    frame = true,
    sink: THREE.Matrix4[] = merlonMatrices,
  ) =>
    buildWallSide({
      half,
      height,
      thick,
      along,
      sign,
      gateW,
      gateH,
      batch,
      frame,
      merlonSink: sink,
    });
  buildWall(OUTER, 10, 3.2, 'x', -1, GATE_HALF.outer * 2, 9.2, cityWallBatch);
  buildWall(OUTER, 10, 3.2, 'x', 1, GATE_HALF.outer * 2, 9.2, cityWallBatch);
  buildWall(OUTER, 10, 3.2, 'z', -1, GATE_HALF.outer * 2, 9.2, cityWallBatch);
  buildWall(OUTER, 10, 3.2, 'z', 1, GATE_HALF.outer * 2, 9.2, cityWallBatch);
  /* 四座外城门：指北针以 -Z 为北（小地图口径），故南 +Z、北 -Z、东 +X、西 -X。
   * yaw 必须把门楼局部 +Z 转到"门外"，匾额与檐灯才朝向城外。
   *
   * 匾额题字**刻意不随界面语言变**：繁体门名是建筑本体的一部分，就像故宫的匾额
   * 不会因为导览语言换成英文而改写；英文名走提示条、传送门面板与城图（见
   * city-terms 的『南薰門 → Nanxun Gate』）。四字竖排改横向英文会撑破匾面。 */
  buildGateTower(0, OUTER, 0, 1.0, 'roofOuter', '南薰門');
  buildGateTower(0, -OUTER, Math.PI, 1.0, 'roofOuter', '望江門');
  buildGateTower(OUTER, 0, Math.PI / 2, 1.0, 'roofOuter', '朝陽門');
  buildGateTower(-OUTER, 0, -Math.PI / 2, 1.0, 'roofOuter', '鯨津門');

  // 内城
  const INNER = CITY_GEOMETRY.innerWall;
  buildWall(INNER, 8, 2.4, 'x', -1, GATE_HALF.inner * 2, 7.2, cityWallBatch);
  buildWall(INNER, 8, 2.4, 'x', 1, GATE_HALF.inner * 2, 7.2, cityWallBatch);
  buildWall(INNER, 8, 2.4, 'z', -1, GATE_HALF.inner * 2, 7.2, cityWallBatch);
  buildWall(INNER, 8, 2.4, 'z', 1, GATE_HALF.inner * 2, 7.2, cityWallBatch);
  cityWallBatch.flush(cityGroup);
  buildGateTower(0, INNER, 0, 0.78, 'roofInner', null);
  buildGateTower(0, -INNER, Math.PI, 0.78, 'roofInner', null);

  /* ---- 外墙角楼与马面（纯装饰，贴住护城河内岸，随 cityGroup 合批） ---- */
  cityGroup.add(
    createWallDecor({
      ashlar: mats.ashlar,
      wallDark: mats.wallDark,
      red: mats.red,
      gold: mats.gold,
      roof: mats.royalRoof,
    }),
  );

  /* ---- 护城河：外墙外方形水濠 + 四座门桥（纯装饰，玩家被限制在墙内） ---- */
  {
    const moat = createMoat({
      water: mats.water,
      ashlar: mats.ashlar,
      stone: mats.stone,
      stoneDark: mats.wallDark,
      gold: mats.gold,
      lamp: mats.lantern,
    });
    // 水面是半透明材质，不进静态合批（排序会乱），单独挂场景
    scene.add(moat.water);
    cityGroup.add(moat.statics);
  }

  // 四座外城门楼批量换模：GLB 到达后按材质并成 ~7 个大 mesh（4 塔 × 7 材质只占 7 DC）
  if (gateModelEntries.length) {
    /* 材质换名：GLB 里的 wall/ashlar/red… 直接换成城里的共享材质。
       城台墙身因此和两侧城墙共用 matWall（同一张砖纹、同一个颜色），
       不再是一块浅灰纯色板；压顶、台明换 matAshlar。
       UV 按世界坐标重铺（每 4 米一循环），砖缝才和两侧墙接得上。 */
    const gateModelMats = {
      wall: mats.wall,
      ashlar: mats.ashlar,
      red: mats.red,
      red_dark: mats.redDark,
      wood: mats.wood,
      gold: mats.gold,
      roof: material(0x2f6b5f, { roughness: 0.55, metalness: 0.18 }),
    };
    loadModelBatch(
      gateModelAssets['南薰門'].url,
      gateModelEntries,
      cityGroup,
      gateModelMats,
      TEX_METERS,
    );
  }

  /* ---- 门楼合批收口（批4）：每材质桶并成 1 个 mesh ---- */
  {
    const gateMats = {
      wall: mats.wall,
      ashlar: mats.ashlar,
      stone: mats.stone,
      red: mats.red,
      redDark: mats.redDark,
      wood: mats.wood,
      gold: mats.gold,
      board: material(0x2b1f19, { roughness: 0.52, metalness: 0.05 }),
      roofOuter: material(0x2f6b5f, { roughness: 0.55, metalness: 0.18 }),
      roofInner: material(0x3f5f78, { roughness: 0.55, metalness: 0.18 }),
    };
    for (const [key, list] of Object.entries(gateGeo)) {
      if (!list.length) continue;
      const merged = mergeGeometries(list, false);
      list.forEach((geo) => geo.dispose());
      const mesh = new THREE.Mesh(merged, gateMats[key as keyof typeof gateMats]);
      mesh.name = `gate-${key}`;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      cityGroup.add(mesh);
    }
    gateSigns.forEach((sign) => cityGroup.add(sign));

    /* 檐下灯笼：24 盏两个 InstancedMesh（灯体 + 溢光壳）。材质复用御道灯笼的
     * matLantern/matLanternGlow——它们每帧按昼夜改色与不透明度，门楼灯自动跟着亮。 */
    if (gateLanternPos.length) {
      const bodyGeo = new THREE.SphereGeometry(0.44, 10, 8);
      bodyGeo.scale(1, 1.18, 1);
      const glowGeo = new THREE.SphereGeometry(1.35, 8, 6);
      const bodies = new THREE.InstancedMesh(bodyGeo, mats.lantern, gateLanternPos.length);
      const glows = new THREE.InstancedMesh(glowGeo, mats.lanternGlow, gateLanternPos.length);
      const lanternMat = new THREE.Matrix4();
      gateLanternPos.forEach((p, i) => {
        lanternMat.makeTranslation(p.x, p.y, p.z);
        bodies.setMatrixAt(i, lanternMat);
        glows.setMatrixAt(i, lanternMat);
      });
      bodies.instanceMatrix.needsUpdate = true;
      glows.instanceMatrix.needsUpdate = true;
      bodies.name = 'gate-lanterns';
      glows.name = 'gate-lantern-glows';
      cityGroup.add(bodies, glows);
    }
  }

  // 垛口合批（外城 + 内城；皇城的在皇城墙建完后单独 flush，见 city.ts §5）
  flushMerlons(merlonMatrices, cityGroup, wallMats);

  return { cityGroup, wallMats, gateLight, gateAnchors };
}
