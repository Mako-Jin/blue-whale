/**
 * 宫殿放置（Phase 5.2 第十三片，自 city.ts 抽出，纳入类型检查）。
 *
 * <p>一次落位全城殿宇：皇城主殿（数枢殿）→ 皇城八中枢配殿 → 八中枢外立面分级
 * → 内城十二坊 + 外城九处（含外城入口氛围件与外城四区地块），并登记 GLB 换模
 * 批次。几何仍是 `palace.ts` 的程序化兜底形态，本模块只固定「工厂口径 + 落位
 * 顺序 + 换模登记」三件事。</p>
 *
 * <p>两条不能动的口径：</p>
 * <ul>
 *   <li>盒体与材质必须走城里注入的 `box` / `material`，否则砖石纹与相邻建筑对不上；</li>
 *   <li>换模只换皮不换骨——碰撞 / 寻路 / 屏风锚点仍走 `city-layout.json`，
 *       所以这里只 `regSwap` 登记，真正挂载由调用方在最后统一 `mountSwapBatch`。</li>
 * </ul>
 */

import * as THREE from 'three';
import { createSwapBatch, regSwap } from './city-assets';
import { DISTRICTS, MAIN_HALL, PALACES, SIDE_HALLS } from './layout';
import { createOuterDecor } from './outer-decor';
import { createOuterZone } from './outer-zone';
import { createPalace as createPalaceImpl, type PalaceConfigLike } from './palace';
import { createRoyalHallRanks } from './royal-hall-rank';

/** 落位后的宫殿：配置项 + 场景组（传送门 / 小地图 / 数据厅都消费同一份） */
export type PlacedPalace = (typeof PALACES)[number] & { group: THREE.Object3D };

export interface PalaceBuildMaterials {
  /** 台基 / 台阶整石 */
  stone: THREE.Material;
  /** 正脊 / 鸱吻 / 描金 */
  gold: THREE.Material;
  red: THREE.Material;
  redDark: THREE.Material;
  wood: THREE.Material;
  /** 外城入口灯笼（每帧按昼夜亮灭） */
  lamp: THREE.Material;
  /** 外城区界石与栏柱 */
  wallDark: THREE.Material;
  /** 八中枢腰檐绿琉璃 */
  sideRoof: THREE.Material;
  /* 外城四区地面色块：娱乐 / 驿传 / 观象 / 学园 */
  zoneEntertain: THREE.Material;
  zoneCourier: THREE.Material;
  zoneObserve: THREE.Material;
  zoneAcademy: THREE.Material;
}

export interface CityPalacesOptions {
  palaceGroup: THREE.Group;
  outerDecorGroup: THREE.Group;
  /** 与场景同口径的盒体（UV 按米缩放） */
  box: (w: number, h: number, d: number, mat: THREE.Material) => THREE.Mesh;
  /** 与场景同口径的材质工厂 */
  material: (color: number, opts: Record<string, unknown>) => THREE.Material;
  /** 匾额动态贴图（i18n，换模时保留） */
  plaqueTexture: (name: string) => THREE.Texture;
  materials: PalaceBuildMaterials;
  /** false 时跳过细部（low 档软渲染 e2e） */
  detail?: boolean;
}

export interface CityPalacesHandle {
  /** 与 PALACES 同序，带场景组 */
  palaces: PlacedPalace[];
  /** 换模批次：调用方最后交给 mountSwapBatch */
  swapByUrl: ReturnType<typeof createSwapBatch>;
}

/**
 * 建全城殿宇并登记换模。
 *
 * <p>主殿传 `baseTiers: 3`（三层须弥座）；配殿 / 坊殿走默认一层台基。
 * 八中枢的腰檐、月台、踏跺是纯装饰，不进碰撞。</p>
 */
export function createCityPalaces(options: CityPalacesOptions): CityPalacesHandle {
  const { palaceGroup, outerDecorGroup, box, material, plaqueTexture, materials: mats } = options;
  const detail = options.detail !== false;

  /* 殿宇几何见 palace.ts（换模失败与 low 档的兜底形态）；这里只固定工厂口径：
     盒体与材质必须走城里的 box()/material()，否则砖石纹与相邻建筑对不上。 */
  const createPalace = (cfg: PalaceConfigLike & { nodeKey?: string }) =>
    createPalaceImpl(cfg, {
      box,
      material,
      plaqueTexture,
      stone: mats.stone,
      gold: mats.gold,
    });

  // 主殿：数枢殿 → 核心数据（参数来自 city-layout.json）
  const mainHall = createPalace({
    nodeKey: MAIN_HALL.nodeKey,
    x: MAIN_HALL.x,
    z: MAIN_HALL.z,
    w: MAIN_HALL.w,
    d: MAIN_HALL.d,
    name: MAIN_HALL.name,
    roof: MAIN_HALL.roof,
    body: MAIN_HALL.body,
    scale: MAIN_HALL.scale,
    yaw: MAIN_HALL.yaw,
    baseTiers: 3,
  });
  palaceGroup.add(mainHall);

  // S9/P2 资产换模登记：全部殿宇按 nodeKey 查注册表，同文件实例合并成一批
  const swapByUrl = createSwapBatch();
  const swap = (
    nodeKey: string | undefined,
    yaw: number,
    x: number,
    z: number,
    g: THREE.Group,
  ) => regSwap(swapByUrl, nodeKey, yaw, x, z, g);
  swap(MAIN_HALL.nodeKey, MAIN_HALL.yaw, MAIN_HALL.x, MAIN_HALL.z, mainHall);

  // 皇城内配殿
  SIDE_HALLS.forEach((hall) => {
    const g = createPalace({
      nodeKey: hall.nodeKey,
      x: hall.x,
      z: hall.z,
      w: hall.w,
      d: hall.d,
      name: hall.name,
      roof: hall.roof,
      body: hall.body,
      scale: hall.scale,
      yaw: hall.yaw,
    });
    palaceGroup.add(g);
    swap(hall.nodeKey, hall.yaw, hall.x, hall.z, g);
  });

  /* ---- 八中枢殿外立面分级（P1.5）：北四殿补高台基 / 五间前廊 / 腰檐，
     南四殿保持原样；纯装饰不进碰撞，按材质合批约 5 个 draw call。 ---- */
  palaceGroup.add(
    createRoyalHallRanks(
      SIDE_HALLS,
      {
        stone: mats.stone,
        red: mats.red,
        redDark: mats.redDark,
        gold: mats.gold,
        roof: mats.sideRoof,
      },
      { detail },
    ),
  );

  /* ---- 内城十二坊（对应业务子系统，坐标与配色来自 city-layout.json） ---- */
  // 有坊墙的才是内城；其余 PALACES 即外城九处，需要入口氛围件
  const innerKeys = new Set(DISTRICTS.map((d) => d.nodeKey));
  /* 外城四区（P3.1）：同区复用一块区名牌材质，合批后九处只多 4 个网格 */
  const zoneSigns = new Map<string, THREE.Material>();
  const zoneSign = (name: string): THREE.Material => {
    const cached = zoneSigns.get(name);
    if (cached) return cached;
    const mat = new THREE.MeshBasicMaterial({ map: plaqueTexture(name), toneMapped: false });
    zoneSigns.set(name, mat);
    return mat;
  };
  const zoneMats = {
    zone: {
      entertainment: mats.zoneEntertain,
      courier: mats.zoneCourier,
      observatory: mats.zoneObserve,
      academy: mats.zoneAcademy,
    },
    edge: mats.wallDark,
    wood: mats.wood,
    gold: mats.gold,
  };
  const palaces: PlacedPalace[] = [];
  PALACES.forEach((p) => {
    const g = createPalace({
      nodeKey: p.nodeKey,
      x: p.x,
      z: p.z,
      w: p.w,
      d: p.d,
      name: p.name,
      roof: p.roof,
      body: p.body,
      scale: p.scale,
      yaw: p.yaw,
    });
    palaceGroup.add(g);
    palaces.push({ ...p, group: g });
    swap(p.nodeKey, p.yaw, p.x, p.z, g);

    if (!innerKeys.has(p.nodeKey)) {
      // 外城入口氛围件按殿的同一位姿落世界坐标，单独成组等末尾合批
      const decor = new THREE.Group();
      decor.position.set(p.x, 0, p.z);
      decor.rotation.y = p.yaw;
      decor.add(
        createOuterDecor(
          {
            stone: mats.stone,
            stoneDark: mats.wallDark,
            wood: mats.wood,
            red: mats.red,
            gold: mats.gold,
            lamp: mats.lamp,
          },
          { nodeKey: p.nodeKey, w: p.w, d: p.d, scale: p.scale },
        ),
      );
      /* 外城四区（P3.1）：地面色块 + 两侧矮栏 + 区旗，前后留空不切断环路 */
      decor.add(
        createOuterZone(
          zoneMats,
          {
            nodeKey: p.nodeKey,
            halfW: ((p.w + 9) / 2) * p.scale,
            halfD: ((p.d + 9) / 2) * p.scale,
          },
          { sign: zoneSign },
        ),
      );
      outerDecorGroup.add(decor);
    }
  });

  return { palaces, swapByUrl };
}
