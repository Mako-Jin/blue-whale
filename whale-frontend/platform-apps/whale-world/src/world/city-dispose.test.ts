/**
 * 拆除台账（P5.2 第四十九片）。
 *
 * <p>这段代码出错不报错，只会让显存与定时器漏在页面上，症状是「来回切几次越来越卡」。
 * 用例钉三件事：**顺序**（外部资源 → 场景图 → 后处理 → 渲染器）、**每样只拆一次**
 * （合批后一份材质被几十个 Mesh 共用）、以及 `cleanups` 跑完必须清空。</p>
 */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { disposeCity, sweepScene, type CityTeardown } from './city-dispose';

/** 记录调用顺序的替身：`dispose` / `destroy` 都往里推自己的名字。 */
function ledgerHarness() {
  const order: string[] = [];
  const mod = (name: string) => ({ dispose: () => order.push(name) });
  const panel = (name: string) => ({ destroy: () => order.push(name) });

  const texture = {
    isTexture: true,
    dispose: () => order.push('texture'),
  } as unknown as THREE.Texture;
  const material = new THREE.MeshStandardMaterial();
  material.map = texture;
  vi.spyOn(material, 'dispose').mockImplementation(() => {
    order.push('material');
  });
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  vi.spyOn(geometry, 'dispose').mockImplementation(() => {
    order.push('geometry');
  });

  // 两个 Mesh 共用同一份材质：模拟合批后的真实场景
  const scene = new THREE.Scene();
  scene.add(new THREE.Mesh(geometry, material));
  scene.add(new THREE.Mesh(geometry, material));

  const domElement = {
    remove: () => order.push('domElement.remove'),
  } as unknown as HTMLCanvasElement;
  const renderer = {
    dispose: () => order.push('renderer'),
    domElement,
  } as unknown as THREE.WebGLRenderer;

  const cleanups: Array<() => void> = [
    () => order.push('cleanup-1'),
    () => order.push('cleanup-2'),
  ];

  const teardown: CityTeardown = {
    halls: mod('halls'),
    interior: mod('interior'),
    cleanups,
    npcTalk: mod('npcTalk'),
    destroyCharPanel: () => order.push('charPanel'),
    npcChat: panel('npcChat'),
    brain: mod('brain'),
    sayPanel: panel('sayPanel'),
    speech: mod('speech'),
    audio: mod('audio'),
    cityScreens: mod('cityScreens'),
    playerRig: mod('playerRig'),
    npcs: mod('npcs'),
    channel: mod('channel'),
    peerActors: mod('peerActors'),
    minimap: mod('minimap'),
    cityHud: mod('cityHud'),
    portalLabels: mod('portalLabels'),
    npcLabels: mod('npcLabels'),
    screens: mod('screens'),
    weatherFx: mod('weatherFx'),
    scene,
    postfx: mod('postfx'),
    env: mod('env'),
    renderer,
  };

  return { order, teardown, cleanups, scene, material, geometry, texture };
}

describe('disposeCity', () => {
  it('按台账顺序拆：业务模块 → cleanups → 场景 sweep → 后处理/env → 渲染器', () => {
    const { order, teardown } = ledgerHarness();
    disposeCity(teardown);
    expect(order).toEqual([
      // ① 业务模块（外部资源先收）
      'halls',
      'interior',
      'cleanup-1',
      'cleanup-2',
      'npcTalk',
      'charPanel',
      'npcChat',
      'brain',
      'sayPanel',
      'speech',
      'audio',
      'cityScreens',
      'playerRig',
      'npcs',
      'channel',
      'peerActors',
      'minimap',
      'cityHud',
      'portalLabels',
      'npcLabels',
      'screens',
      'weatherFx',
      // ② 场景图 sweep
      'texture',
      'material',
      'geometry',
      // ③ 后处理 / env / 渲染器，最后摘掉 canvas
      'postfx',
      'env',
      'renderer',
      'domElement.remove',
    ]);
  });

  it('cleanups 跑完就清空（二次调用不会重跑已解绑的东西）', () => {
    const { teardown, cleanups } = ledgerHarness();
    disposeCity(teardown);
    expect(cleanups).toHaveLength(0);
  });

  it('共享材质只拆一次（合批后几十个 Mesh 共用一份材质）', () => {
    const { teardown, material, geometry } = ledgerHarness();
    disposeCity(teardown);
    expect(vi.mocked(material.dispose).mock.calls).toHaveLength(1);
    expect(vi.mocked(geometry.dispose).mock.calls).toHaveLength(1);
  });

  it('可选项为 null 时不抛（未登录 / 无喊话面板 / 无 env 的路径）', () => {
    const { teardown } = ledgerHarness();
    teardown.npcChat = null;
    teardown.sayPanel = null;
    teardown.speech = null;
    teardown.env = null;
    expect(() => disposeCity(teardown)).not.toThrow();
  });
});

describe('sweepScene', () => {
  it('清空场景子节点，并释放材质上挂的贴图', () => {
    const order: string[] = [];
    const tex = { isTexture: true, dispose: () => order.push('tex') } as unknown as THREE.Texture;
    const mat = new THREE.MeshStandardMaterial();
    mat.map = tex;
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const scene = new THREE.Scene();
    scene.add(new THREE.Mesh(geo, mat));
    expect(scene.children).toHaveLength(1);

    sweepScene(scene);
    expect(order).toEqual(['tex']);
    expect(scene.children).toHaveLength(0);
  });

  it('数组材质的每个都算进去', () => {
    const a = new THREE.MeshBasicMaterial();
    const b = new THREE.MeshBasicMaterial();
    const spyA = vi.spyOn(a, 'dispose');
    const spyB = vi.spyOn(b, 'dispose');
    const scene = new THREE.Scene();
    scene.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), [a, b]));

    sweepScene(scene);
    expect(spyA).toHaveBeenCalledTimes(1);
    expect(spyB).toHaveBeenCalledTimes(1);
  });

  it('空场景不抛（殿内模式没建城市侧节点时）', () => {
    expect(() => sweepScene(new THREE.Scene())).not.toThrow();
  });
});
