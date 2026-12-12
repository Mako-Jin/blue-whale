/**
 * 城内道路（Phase 5.2 第十八片，自 city.ts 抽出，纳入类型检查）。
 *
 * <p>四块铺装：环城路（十二坊之间那圈，宽 22 米）、皇城墙外的前广场环路
 * （贴墙起 8 米宽）、南北中轴御道、东西横街。全部贴地、`receiveShadow`，
 * 不进碰撞也不进合批——它们是场景里最大的几片薄面，合批反而多一次全量拷贝。</p>
 *
 * <p><b>为什么御道单独 clone 一份材质：</b>环路是 `RingGeometry`，UV 是圆盘映射，
 * 挂石纹会变成放射状拉花，所以全城共用的 `matRoad` 本体不挂图；御道是
 * `PlaneGeometry`，UV 按米平铺后可以放心挂 Stone 图。clone 而不是直接改，
 * 否则同一份材质会同时作用到环路上。</p>
 *
 * <p>御道长度由外城墙边长推（`(outerWall - 4) * 2`），不再硬编码 176：城墙一扩容，
 * 硬编码的旧值会让御道缩在城里或戳出城外。</p>
 */

import * as THREE from 'three';
import { CITY_GEOMETRY } from './layout';
import { applyStoneMap } from './textures';

/** 环城路的环带半宽（米）：全宽 22，相邻坊巷约 21 米 */
const RING_HALF_BAND = 11;
/** 前广场环路：贴皇城墙起 8 米宽 */
const PLAZA_INSET = 8;
const PLAZA_WIDTH = 8;
/** 御道宽度与贴图平铺尺度（米）：4 米一铺，与砖石贴图的 BRICK_METERS 同口径 */
const ROAD_WIDTH = 13;
const ROAD_TEX_METERS = 4;
/** 几片路面错开 5 毫米，避免共面 z-fighting */
const Y_RING = 0.06;
const Y_AXIS = 0.07;
const Y_CROSS = 0.065;

export interface CityRoadOptions {
  scene: THREE.Scene;
  /** 画质档：low（软渲染 e2e）不给御道挂石纹 */
  quality: 'low' | 'mid' | 'high';
  /** 全城共享的路面材质（本体不挂图） */
  road: THREE.Material;
}

export interface CityRoads {
  /** 环城路（十二坊之间） */
  ring: THREE.Mesh;
  /** 皇城墙外的前广场环路 */
  plazaRing: THREE.Mesh;
  /** 南北中轴御道 */
  axis: THREE.Mesh;
  /** 东西横街 */
  cross: THREE.Mesh;
}

/**
 * 铺完城内四片路面。
 *
 * <p>路面压在坊台基之下，只露出坊间与坊门前的那一截；御道与横街在城心交叉，
 * 用 5 毫米高差错开，免得两条薄面在远处闪成一片。</p>
 */
export function createCityRoads(options: CityRoadOptions): CityRoads {
  const { scene, quality, road } = options;

  // 环城路：12 坊落在 r=76 的环上，环带宽 22
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(
      CITY_GEOMETRY.ringRoadRadius - RING_HALF_BAND,
      CITY_GEOMETRY.ringRoadRadius + RING_HALF_BAND,
      96,
    ),
    road,
  );
  ring.name = 'road-ring';
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = Y_RING;
  ring.receiveShadow = true;
  scene.add(ring);

  // 皇城外的一圈前广场环路（贴皇城墙起 8m 宽）
  const plaza = CITY_GEOMETRY.royalWall;
  const plazaRing = new THREE.Mesh(
    new THREE.RingGeometry(plaza + PLAZA_INSET, plaza + PLAZA_INSET + PLAZA_WIDTH, 72),
    road,
  );
  plazaRing.name = 'road-plaza-ring';
  plazaRing.rotation.x = -Math.PI / 2;
  plazaRing.position.y = Y_RING;
  plazaRing.receiveShadow = true;
  scene.add(plazaRing);

  /* 御道 / 横街共用一份 clone：长度随外城墙数据化，UV 按米平铺（4 米一铺） */
  const roadLength = (CITY_GEOMETRY.outerWall - 4) * 2;
  const roadTex = road.clone();
  if (quality !== 'low') applyStoneMap(roadTex);

  const paveAxis = (name: string, y: number, crosswise: boolean): THREE.Mesh => {
    const geo = new THREE.PlaneGeometry(ROAD_WIDTH, roadLength);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) {
      uv.setXY(
        i,
        (uv.getX(i) * ROAD_WIDTH) / ROAD_TEX_METERS,
        (uv.getY(i) * roadLength) / ROAD_TEX_METERS,
      );
    }
    const mesh = new THREE.Mesh(geo, roadTex);
    mesh.name = name;
    mesh.rotation.x = -Math.PI / 2;
    if (crosswise) mesh.rotation.z = Math.PI / 2;
    mesh.position.set(0, y, crosswise ? 0 : 4);
    mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  };

  const axis = paveAxis('road-axis', Y_AXIS, false);
  const crossMesh = paveAxis('road-cross', Y_CROSS, true);

  return { ring, plazaRing, axis, cross: crossMesh };
}
