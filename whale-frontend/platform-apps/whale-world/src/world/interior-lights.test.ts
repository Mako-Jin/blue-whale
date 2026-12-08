/**
 * 殿内灯与光（P5.1 第四片）。
 *
 * <p>这片代码的症状都是"看不见"：灯不亮、拨不暗、换殿以后灯还是上一殿的颜色。
 * 所以用例钉三件事：**两档强度的每一项**、**换殿落色后自动拨亮**、以及
 * **灯架是每次现取的**（主题写了 `brightness` 就整体变亮变暗，不必重新建光源）。</p>
 */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { buildInteriorLights } from './interior-lights';
import {
  DEFAULT_LIGHT_RIG,
  interiorLightRig,
  interiorLook,
  INTERIOR_SHELL,
  type LightRig,
} from './interior-schema';
import { INTERIOR_THEMES, interiorTheme } from './interior-themes';

/** 取一条真实主题做"合法样本"，避免用编造字段测（那样测的是替身不是真表） */
function realTheme() {
  const theme = INTERIOR_THEMES['shushu-hall'];
  if (!theme) throw new Error('主题表缺少 shushu-hall');
  return theme;
}

/** 默认建灯（灯架取某殿；不传则用兜底殿 = 默认灯架） */
function makeLights(rig?: () => LightRig) {
  const group = new THREE.Group();
  const lights = buildInteriorLights({
    group,
    cfg: INTERIOR_SHELL,
    rig: rig ?? (() => interiorLightRig(interiorTheme(''))),
  });
  return { group, lights };
}

describe('buildInteriorLights 装配', () => {
  it('两盏灯架点光 + 一盏洗墙 + 一盏环境光，灯罩与点光同位置', () => {
    const { group, lights } = makeLights();
    expect(lights.lampLights).toHaveLength(INTERIOR_SHELL.lamps.length);
    expect(lights.lampLights).toHaveLength(2);

    const shades = group.children.filter((c) => (c as THREE.Mesh).isMesh);
    expect(shades).toHaveLength(2);
    for (const [i, shade] of shades.entries()) {
      const [lx, lz] = INTERIOR_SHELL.lamps[i];
      expect(shade.position.x).toBeCloseTo(lx, 6);
      expect(shade.position.z).toBeCloseTo(lz, 6);
      expect(shade.position.y).toBeCloseTo(3.6, 6);
      // 点光与灯罩同位置：否则光从灯罩外面透出来，看着像浮在空中的一团亮
      expect(lights.lampLights[i].position.x).toBeCloseTo(lx, 6);
      expect(lights.lampLights[i].position.y).toBeCloseTo(3.6, 6);
      expect(lights.lampLights[i].position.z).toBeCloseTo(lz, 6);
    }
  });

  it('洗墙灯从上方偏前打向屏面（屏风前 1.6 米）', () => {
    const { lights } = makeLights();
    expect(lights.wash.position.y).toBeCloseTo(5.2, 6);
    expect(lights.wash.position.z).toBeCloseTo(INTERIOR_SHELL.screen.z + 1.6, 6);
    expect(lights.wash.position.x).toBe(0);
  });

  it('初始强度就是拨亮档（灯罩自发光也在内）', () => {
    const { lights } = makeLights();
    for (const light of lights.lampLights) {
      expect(light.intensity).toBe(DEFAULT_LIGHT_RIG.on.lamp);
    }
    expect(lights.wash.intensity).toBe(DEFAULT_LIGHT_RIG.on.wash);
    expect(lights.ambient.intensity).toBe(DEFAULT_LIGHT_RIG.on.ambient);
    expect(lights.lampMaterial.emissiveIntensity).toBe(DEFAULT_LIGHT_RIG.on.shade);
  });
});

describe('拨亮 / 拨暗', () => {
  it('拨暗：点光与洗墙归零、环境光留 0.3、灯罩几乎不亮（不是全黑，仍看得见路）', () => {
    const { lights } = makeLights();
    lights.setLights(false);
    for (const light of lights.lampLights) {
      expect(light.intensity).toBe(DEFAULT_LIGHT_RIG.off.lamp);
    }
    expect(lights.wash.intensity).toBe(DEFAULT_LIGHT_RIG.off.wash);
    expect(lights.ambient.intensity).toBe(DEFAULT_LIGHT_RIG.off.ambient);
    expect(lights.lampMaterial.emissiveIntensity).toBe(DEFAULT_LIGHT_RIG.off.shade);
  });

  it('拨回去是复原（来回拨不出偏差）', () => {
    const { lights } = makeLights();
    lights.setLights(false);
    lights.setLights(true);
    expect(lights.lampLights[0].intensity).toBe(DEFAULT_LIGHT_RIG.on.lamp);
    expect(lights.ambient.intensity).toBe(DEFAULT_LIGHT_RIG.on.ambient);
  });

  it('灯架每次现取：换成 brightness 0.5 的殿，拨亮档一起减半、拨暗档不动', () => {
    let rig: LightRig = interiorLightRig(interiorTheme(''));
    const { lights } = makeLights(() => rig);
    rig = interiorLightRig({ ...realTheme(), brightness: 0.5 });

    lights.setLights(true);
    expect(lights.lampLights[0].intensity).toBeCloseTo(DEFAULT_LIGHT_RIG.on.lamp * 0.5, 6);
    expect(lights.wash.intensity).toBeCloseTo(DEFAULT_LIGHT_RIG.on.wash * 0.5, 6);
    expect(lights.lampMaterial.emissiveIntensity).toBeCloseTo(DEFAULT_LIGHT_RIG.on.shade * 0.5, 6);

    // 拨暗不缩放：那是我暂时不要光，不该因为某殿更亮就跟着变亮
    lights.setLights(false);
    expect(lights.ambient.intensity).toBe(DEFAULT_LIGHT_RIG.off.ambient);
  });
});

describe('换殿落色', () => {
  it('灯色与环境光色落到材质与每盏点光上，并顺手拨亮', () => {
    const { lights } = makeLights();
    lights.setLights(false);

    const look = interiorLook(realTheme());
    lights.applyLook(look);

    expect(lights.lampMaterial.color.getHex()).toBe(look.lamp);
    expect(lights.lampMaterial.emissive.getHex()).toBe(look.lamp);
    for (const light of lights.lampLights) {
      expect(light.color.getHex()).toBe(look.lamp);
    }
    expect(lights.ambient.color.getHex()).toBe(look.ambient);
    // 上一次可能被玩家拨暗了，新殿不该摸黑
    expect(lights.lampLights[0].intensity).toBe(DEFAULT_LIGHT_RIG.on.lamp);
  });

  it('灯色跟主题走：32 殿不止一种灯色，换殿时灯罩与点光一起变', () => {
    // 先钉住"表里确实不止一种灯色"——否则下面那条换殿断言会因为全表同色而永远绿
    const lamps = new Set(Object.values(INTERIOR_THEMES).map((t) => interiorLook(t).lamp));
    expect(lamps.size).toBeGreaterThan(1);

    const entries = Object.values(INTERIOR_THEMES);
    const first = entries[0];
    const second = entries.find((t) => interiorLook(t).lamp !== interiorLook(first).lamp);
    expect(second).toBeDefined();

    const { lights } = makeLights();
    lights.applyLook(interiorLook(first));
    const before = lights.lampMaterial.color.getHex();
    lights.applyLook(interiorLook(second!));
    expect(lights.lampMaterial.color.getHex()).not.toBe(before);
    expect(lights.lampMaterial.emissive.getHex()).toBe(interiorLook(second!).lamp);
    for (const light of lights.lampLights) {
      expect(light.color.getHex()).toBe(interiorLook(second!).lamp);
    }
  });
});

describe('拆除', () => {
  it('灯罩几何与灯罩材质都拆（光源本身不占 GPU 资源，但材质要拆）', () => {
    const { group, lights } = makeLights();
    const shadeGeos = group.children
      .filter((c) => (c as THREE.Mesh).isMesh)
      .map((c) => (c as THREE.Mesh).geometry);
    const spies = shadeGeos.map((g) => vi.spyOn(g, 'dispose'));
    const matSpy = vi.spyOn(lights.lampMaterial, 'dispose');

    lights.dispose();

    for (const spy of spies) {
      expect(spy).toHaveBeenCalledTimes(1);
    }
    expect(matSpy).toHaveBeenCalledTimes(1);
  });
});
