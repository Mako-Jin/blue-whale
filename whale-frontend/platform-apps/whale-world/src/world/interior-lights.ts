/**
 * 殿内灯与光（P5.1 第四片）：灯罩、两盏点光、屏风洗墙灯、环境光，以及"拨亮 / 拨暗"。
 *
 * <p>上一片把壳（几何 + 材质 + 碰撞盒）搬去了 `interior-shell.ts`，但光源和灯罩还留在
 * `interior.ts` 里：它们和 `present()` 交替读写 `currentTheme`，又依赖灯架（`interiorLightRig`），
 * 一边是"随殿换色的材质"，一边是"拨亮拨暗的两档强度"，混在装配函数里既不好测也不好看。
 *
 * <p>这一片按**发光的东西**切出来，对外只暴露四件事：灯罩材质（换殿改色）、三组光源、
 * `setLights(on)`（拨亮/拨暗，强度读当前殿的灯架）、`applyLook(look)`（换殿时把灯色与
 * 环境光色落下去再拨亮）。<b>位置来自壳配置</b>（`INTERIOR_SHELL.lamps` / `.screen`），
 * 不再有一份独立的灯位表。</p>
 *
 * <p><b>为什么灯架要用 getter：</b>灯架随殿变（主题里写 `brightness` 就整体变亮变暗），
 * 而光源只建一次。传一个 `rig()` 进去，`setLights` 每次现取，就不必在换殿时把两档数值
 * 复制到光源上——少一处"忘了同步"的可能。</p>
 */

import * as THREE from 'three';
import {
  DEFAULT_LIGHT_RIG,
  type InteriorLook,
  type InteriorShellConfig,
  type LightRig,
} from './interior-schema';

/** 灯罩离地高度（米）：站在案前抬头，灯罩正好压在视线上沿 */
const SHADE_Y = 3.6;
/** 洗墙灯离地高度与"离屏风多远"：从上方偏前打向屏面，照亮的是屏后的墙与座 */
const WASH_Y = 5.2;
const WASH_OFFSET_Z = 1.6;

export interface InteriorLights {
  /** 灯罩材质：换殿时按分区改色（皇城暖黄 / 内城米白 / 外城偏橙） */
  lampMaterial: THREE.MeshStandardMaterial;
  /** 两盏灯架点光（与灯罩同位置） */
  lampLights: THREE.PointLight[];
  /** 屏风洗墙灯 */
  wash: THREE.PointLight;
  /** 环境光：把暗部抬起来（室内没有天光，纯点光会让梁下与墙角全黑） */
  ambient: THREE.AmbientLight;
  /** 拨亮 / 拨暗：强度取**当前殿**的灯架 */
  setLights: (on: boolean) => void;
  /** 换殿：灯色与环境光色落到材质与光源上，然后拨亮（新殿不该摸黑） */
  applyLook: (look: InteriorLook) => void;
  /** 拆自己造的东西：灯罩几何 + 灯罩材质（光源本身不占 GPU 资源） */
  dispose: () => void;
}

/**
 * 建灯。
 *
 * @param options.group 厅堂根节点（光源与灯罩都挂这里，随厅一起显隐）
 * @param options.cfg 壳配置（灯位与屏风位置）
 * @param options.rig 取当前殿的灯架；`setLights` 每次现取
 */
export function buildInteriorLights(options: {
  group: THREE.Object3D;
  cfg: InteriorShellConfig;
  rig: () => LightRig;
}): InteriorLights {
  const { group, cfg, rig } = options;

  /* 灯罩暖色自发光：与点光同色系，灯罩亮着却不照东西会像贴纸，所以二者一起改 */
  const lampMaterial = new THREE.MeshStandardMaterial({
    color: 0xffd9a0,
    emissive: 0xffb45e,
    emissiveIntensity: DEFAULT_LIGHT_RIG.on.shade,
    roughness: 0.6,
  });

  const shadeGeometries: THREE.BufferGeometry[] = [];
  const lampLights: THREE.PointLight[] = [];
  for (const [lx, lz] of cfg.lamps) {
    const shadeGeo = new THREE.CylinderGeometry(0.34, 0.24, 0.52, 12);
    const shade = new THREE.Mesh(shadeGeo, lampMaterial);
    shade.position.set(lx, SHADE_Y, lz);
    group.add(shade);
    shadeGeometries.push(shadeGeo);

    const light = new THREE.PointLight(0xffc07a, DEFAULT_LIGHT_RIG.on.lamp, 20, 1.7);
    light.position.set(lx, SHADE_Y, lz);
    group.add(light);
    lampLights.push(light);
  }

  /* 屏风洗墙灯：不开阴影——室内一盏阴影灯就够贵，而屏面是 CSS3D（不参与光照），
     照亮的是它背后的墙与座。 */
  const wash = new THREE.PointLight(0xffd7a8, DEFAULT_LIGHT_RIG.on.wash, 18, 1.8);
  wash.position.set(0, WASH_Y, cfg.screen.z + WASH_OFFSET_Z);
  group.add(wash);

  const ambient = new THREE.AmbientLight(0xffe7c8, DEFAULT_LIGHT_RIG.on.ambient);
  group.add(ambient);

  function setLights(on: boolean): void {
    const current = rig();
    const level = on ? current.on : current.off;
    for (const light of lampLights) {
      light.intensity = level.lamp;
    }
    wash.intensity = level.wash;
    ambient.intensity = level.ambient;
    lampMaterial.emissiveIntensity = level.shade;
  }

  function applyLook(look: InteriorLook): void {
    ambient.color.setHex(look.ambient);
    lampMaterial.color.setHex(look.lamp);
    lampMaterial.emissive.setHex(look.lamp);
    for (const light of lampLights) {
      light.color.setHex(look.lamp);
    }
    setLights(true);
  }

  return {
    lampMaterial,
    lampLights,
    wash,
    ambient,
    setLights,
    applyLook,
    dispose() {
      for (const geo of shadeGeometries) {
        geo.dispose();
      }
      lampMaterial.dispose();
    },
  };
}
