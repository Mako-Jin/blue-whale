/**
 * 外城生活氛围件（Phase 5.2 第十六片，自 city.ts 抽出，纳入类型检查）。
 *
 * <p>这一组是外城「有人在过日子」的三件：学园前庭的讲席与阅读案、邮驿侧翼的
 * 驿亭与信匣、入夜才亮的南御道灯会。三者都靠入口石 / 殿心定位，静态件随外城
 * 装饰组合批；灯会的灯罩是共享材质的实例化动态件，必须单独挂场景。</p>
 *
 * <p><b>为什么面板不在这里：</b>阅读案与信匣各挂一个 DOM 面板（`classic-panel.ts` /
 * `mail-panel.ts`），面板要 `host` 与本地存档、还要回弹 toast。挂 DOM 之后本模块
 * 就无法在 node 环境里验组结构了，所以本模块只交出「几何 + 交互点」，面板由
 * `city.ts` 拿到 {@code academy.reading} / {@code postStation.mail} 后自己挂——
 * 与 `city-palaces.ts` 只交句柄、不碰 DOM 的口径一致。</p>
 */

import * as THREE from 'three';
import { createAcademy, type Academy } from './academy';
import { createLanternFair, type LanternFair } from './lantern-fair';
import { createPostStation, type PostStation } from './post-station';

/** 外城生活件用到的共享材质（全部由 city.ts 建好传入） */
export interface OuterLifeMaterials {
  /** 铺地 / 台基 / 碑身 / 驿马身 */
  stone: THREE.Material;
  /** 压边 / 踏跺 / 案身 / 信匣石座 / 灯杆石座 */
  stoneDark: THREE.Material;
  /** 讲台 / 书格 / 亭柱 / 柜台 / 灯杆 */
  wood: THREE.Material;
  /** 屏板 / 案面 / 蒲团压边 / 亭顶 / 灯罩骨架 */
  woodDark: THREE.Material;
  /** 碑顶 / 书脊 / 信匣投信口 */
  gold: THREE.Material;
  /** 信匣与鞍毯 */
  red: THREE.Material;
}

export interface OuterLifeOptions {
  scene: THREE.Scene;
  /** 外城装饰组：静态件挂这里，末尾统一合批 */
  outerDecorGroup: THREE.Group;
  materials: OuterLifeMaterials;
}

export interface OuterLifeHandle {
  /** 学园前庭：讲席 / 书库 / 阅读案 */
  academy: Academy;
  /** 驿馆：驿亭 / 信匣 / 驿马 */
  postStation: PostStation;
  /** 南御道灯会：灯杆静态 + 灯罩动态 */
  lanternFair: LanternFair;
}

/**
 * 装配外城这三处生活氛围件。
 *
 * <p>返回值里的 `academy.reading` 与 `postStation.mail` 是面板与「按 E 交互」
 * 共用的世界坐标锚点，必须原样交回调用方；`lanternFair.dispose` 也要进
 * world 的 cleanup 列表（它持有逐帧改色的共享材质）。</p>
 */
export function createOuterLife(options: OuterLifeOptions): OuterLifeHandle {
  const { scene, outerDecorGroup, materials: mats } = options;

  /* ---- 学园（P3.7）：智囊院与文库之间的讲席、书库与阅读案 ---- */
  const academy = createAcademy({
    stone: mats.stone,
    stoneDark: mats.stoneDark,
    wood: mats.wood,
    woodDark: mats.woodDark,
    gold: mats.gold,
  });
  outerDecorGroup.add(academy.statics);

  /* ---- 驿馆信匣（P3.5）：邮驿侧翼的驿亭、信匣与驿马 ---- */
  const postStation = createPostStation({
    stone: mats.stone,
    stoneDark: mats.stoneDark,
    wood: mats.wood,
    woodDark: mats.woodDark,
    gold: mats.gold,
    red: mats.red,
  });
  outerDecorGroup.add(postStation.statics);

  /* ---- 南御道灯会（P4.5）：入夜后道路两侧的灯笼次第亮起 ---- */
  const lanternFair = createLanternFair({
    stoneDark: mats.stoneDark,
    wood: mats.woodDark,
  });
  outerDecorGroup.add(lanternFair.statics);
  // 灯罩是共享材质的动态件，不能进静态合批
  scene.add(lanternFair.glow);

  return { academy, postStation, lanternFair };
}
