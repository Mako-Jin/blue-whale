/**
 * 外城装饰装配（Phase 5.2 第十五片，自 city.ts 抽出，纳入类型检查）。
 *
 * <p>一次性装配外城这批「非殿宇」的氛围件：九处入口的接驳石板路（含指路牌）、
 * 入口门灯、影戏院影戏台、观星台星象台、外城茶楼。它们的共同点是**都要跟着
 * 入口石定位**，且都拆成「静态件 + 动态件」两半——静态件进外城装饰组合批，
 * 动态件（灯头 / 幕布与剪影 / 星点）必须单独挂场景，因为已合批的几何改不动颜色。</p>
 *
 * <p>四个句柄原样交回调用方，下游有各自的消费方，缺一不可：</p>
 * <ul>
 *   <li>{@code gateLamps.update} / {@code shadowPlay.update} / {@code observatory.update}
 *       在主循环里按昼夜与玩家距离逐帧推进；</li>
 *   <li>{@code teaHouse.blockers} 进碰撞集合，{@code tea-house.ts} 的 {@code heightAt}
 *       负责让玩家真的能走上二层露台。</li>
 * </ul>
 *
 * <p>带交互面板的三件（学园典籍 / 驿馆信匣 / 南御道灯会）不在这里：它们要挂 DOM
 * 面板，与纯几何分开更便于单测（本模块在 node 环境即可验组结构）。</p>
 */

import * as THREE from 'three';
import { createGateLamps, type GateLamps } from './gate-lamps';
import { createObservatory, type Observatory } from './observatory';
import { createOuterPaths } from './outer-paths';
import { createShadowPlay, type ShadowPlay } from './shadow-play';
import { createTeaHouse, type TeaHouse } from './tea-house';

/** 外城装饰件用到的共享材质（全部由 city.ts 建好传入，保证与相邻建筑同一张纹理） */
export interface CityBuildMaterials {
  /** 台基 / 铺地 / 石座 */
  stone: THREE.Material;
  /** 压边 / 深色石 / 栏杆柱 */
  stoneDark: THREE.Material;
  /** 木作 */
  wood: THREE.Material;
  /** 深色木作：长凳腿 / 楼身 / 亭顶 */
  woodDark: THREE.Material;
  /** 描金 */
  gold: THREE.Material;
  /** 茶席与幌子 */
  red: THREE.Material;
  /** 茶楼二层小屋顶 */
  roof: THREE.Material;
  /** 檐下灯笼（每帧按昼夜亮灭） */
  lamp: THREE.Material;
}

export interface CityBuildOptions {
  scene: THREE.Scene;
  /** 外城装饰组：静态件按世界位姿挂这里，末尾统一合批 */
  outerDecorGroup: THREE.Group;
  /** 画质档：low（软渲染 e2e）减半星点 */
  quality: 'low' | 'mid' | 'high';
  materials: CityBuildMaterials;
  /** 指路牌牌面动态贴图（i18n，要 DOM canvas，由调用方注入） */
  plaqueTexture: (name: string) => THREE.Texture;
}

export interface CityBuildHandle {
  /** 九处门灯：走近亮、走远灭 */
  gateLamps: GateLamps;
  /** 影戏台：幕布与剪影 */
  shadowPlay: ShadowPlay;
  /** 观星台：夜间星点 */
  observatory: Observatory;
  /** 茶楼：静态件 + 碰撞带（可上二层） */
  teaHouse: TeaHouse;
}

/**
 * 装配外城静态氛围件。
 *
 * <p>静态件一律 {@code outerDecorGroup.add(...)}，动态件 {@code scene.add(...)}：
 * 合批只处理静态几何，把动态件混进去颜色就再也改不了了。</p>
 */
export function createOuterBuild(options: CityBuildOptions): CityBuildHandle {
  const { scene, outerDecorGroup, quality, materials: mats, plaqueTexture } = options;

  /* ---- 外城接驳路：入口石 → 殿前台基，靠城心一侧立指路牌 ---- */
  outerDecorGroup.add(
    createOuterPaths(
      {
        stone: mats.stone,
        stoneDark: mats.stoneDark,
        wood: mats.wood,
        gold: mats.gold,
      },
      {
        // 牌面写字要 DOM canvas，由这里生成；单测走注入的纯色材质
        plaque: (name) =>
          new THREE.MeshBasicMaterial({ map: plaqueTexture(name), toneMapped: false }),
      },
    ),
  );

  /* ---- 外城门灯：九处入口各一对，走近亮、走远灭 ---- */
  const gateLamps = createGateLamps({
    stone: mats.stone,
    wood: mats.wood,
    gold: mats.gold,
    dimColor: 0x2a2118,
    litColor: 0xffb45a,
  });
  outerDecorGroup.add(gateLamps.statics);
  // 灯头是动态材质，不能进静态合批
  scene.add(gateLamps.glow);

  /* ---- 影戏院影戏台：木框白幕 + 两个剪影 + 三排长凳，走近亮、走远灭 ---- */
  const shadowPlay = createShadowPlay({
    wood: mats.wood,
    woodDark: mats.woodDark,
    screenDim: 0x4a453c,
    screenLit: 0xfff2cf,
    // 影戏剪影：不参与光照，始终是纸人般的深色
    silhouette: new THREE.MeshBasicMaterial({ color: 0x14100c }),
  });
  outerDecorGroup.add(shadowPlay.statics);
  scene.add(shadowPlay.dynamic);

  /* ---- 观星台露天星象台（P3.6）：殿侧石台 + 星图石案 + 夜间星点 ----
   * 浑天仪（S7/T7.7）演的是孪生场景星标，这里补的是天空本身。 */
  const observatory = createObservatory(
    {
      stone: mats.stone,
      stoneDark: mats.stoneDark,
      wood: mats.wood,
      gold: mats.gold,
    },
    { starCount: quality === 'low' ? 48 : 96 },
  );
  outerDecorGroup.add(observatory.statics);
  // 星点是动态材质，不能进静态合批
  scene.add(observatory.dynamic);

  /* ---- 外城茶楼（P3.4 / P4.2 首批）：两层茶楼，外楼梯可上二层露台 ----
   * 楼身与柜台只在地面层挡人，露台栏杆只在二层生效；heightAt 让玩家能真的上楼。 */
  const teaHouse = createTeaHouse({
    stone: mats.stone,
    stoneDark: mats.stoneDark,
    wood: mats.wood,
    woodDark: mats.woodDark,
    red: mats.red,
    gold: mats.gold,
    roof: mats.roof,
    lamp: mats.lamp,
  });
  outerDecorGroup.add(teaHouse.statics);

  return { gateLamps, shadowPlay, observatory, teaHouse };
}
