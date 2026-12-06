/**
 * 南御道灯会（P4.5 节庆首批）：入夜后外城南御道两侧的灯笼次第亮起。
 *
 * <p>白天只是一排木灯杆；到戌时（18 时）灯罩自发光与两盏路灯同时点亮，
 * 亥时末（23 时）收灯。灯杆与横臂是静态件，随外城装饰合批；灯罩用一张
 * 共享材质的 InstancedMesh，一盏灯也不多一条 draw call。</p>
 *
 * <p>灯会只做氛围，不占道路：灯杆立在南御道两侧 6.4 米处，灯笼与横臂
 * 悬在 3.5 米以上，玩家从下面走过不会撞到。</p>
 */

import * as THREE from 'three';

export interface LanternFairMaterials {
  /** 灯杆石座 */
  stoneDark: THREE.Material;
  /** 灯杆与横臂 */
  wood: THREE.Material;
}

export const LANTERN_FAIR_LAYOUT = {
  /** 灯杆离御道中线的距离（米） */
  x: 6.4,
  /** 第一对灯与最后一对灯的世界 z（只落在内城墙之外的外城段） */
  zStart: -100,
  zEnd: -62,
  /** 每侧灯数（含首尾） */
  count: 5,
  /** 灯杆高度与灯笼悬挂高度 */
  poleHeight: 4.4,
  armY: 4.2,
  lanternY: 3.55,
  /** 起灯 / 收灯的小时（24 时制） */
  from: 18,
  to: 23,
} as const;

/** 这一天时刻（0–24 时）灯会是否亮着 */
export function lanternGlow(hour: number): number {
  const h = ((hour % 24) + 24) % 24;
  return h >= LANTERN_FAIR_LAYOUT.from && h < LANTERN_FAIR_LAYOUT.to ? 1 : 0;
}

export interface LanternFair {
  /** 灯杆、横臂与石座：交给外城装饰组合批 */
  statics: THREE.Group;
  /** 灯罩、灯顶与路灯：单独加入场景，按时间调自发光 */
  glow: THREE.Group;
  /** 每帧喂 0..1 的一天时刻，返回灯会是否亮着 */
  setTime(time: number): boolean;
  dispose(): void;
}

/** 南御道两侧的灯杆坐标（世界坐标），供测试与调试 */
export function lanternFairSpots(): Array<{ x: number; z: number }> {
  const spots: Array<{ x: number; z: number }> = [];
  const { x, zStart, zEnd, count } = LANTERN_FAIR_LAYOUT;
  for (let i = 0; i < count; i += 1) {
    const z = zStart + ((zEnd - zStart) * i) / (count - 1);
    spots.push({ x: -x, z }, { x, z });
  }
  return spots;
}

export function createLanternFair(mats: LanternFairMaterials): LanternFair {
  const statics = new THREE.Group();
  statics.name = 'lantern-fair-static';
  const glow = new THREE.Group();
  glow.name = 'lantern-fair-glow';

  const { poleHeight, armY, lanternY } = LANTERN_FAIR_LAYOUT;
  const spots = lanternFairSpots();

  for (const spot of spots) {
    const side = Math.sign(spot.x);
    // 灯杆 + 石座
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, poleHeight, 0.14), mats.wood);
    post.position.set(spot.x, poleHeight / 2, spot.z);
    post.castShadow = true;
    statics.add(post);

    const base = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.42), mats.stoneDark);
    base.position.set(spot.x, 0.11, spot.z);
    base.receiveShadow = true;
    statics.add(base);

    // 横臂朝御道中线伸出，灯笼挂在臂端
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.12, 0.12), mats.wood);
    arm.position.set(spot.x - side * 0.45, armY, spot.z);
    arm.castShadow = true;
    statics.add(arm);
  }

  // 灯罩：一张共享材质的 InstancedMesh，10 盏灯只有一条 draw call
  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0x8a2f2a,
    roughness: 0.6,
    metalness: 0.05,
    emissive: 0xff7a3c,
    emissiveIntensity: 0,
  });
  const bodyGeo = new THREE.SphereGeometry(0.32, 10, 8);
  bodyGeo.scale(1, 1.25, 1);
  const bodies = new THREE.InstancedMesh(bodyGeo, lanternMat, spots.length);
  bodies.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const dummy = new THREE.Object3D();
  spots.forEach((spot, index) => {
    dummy.position.set(spot.x - Math.sign(spot.x) * 0.9, lanternY, spot.z);
    dummy.updateMatrix();
    bodies.setMatrixAt(index, dummy.matrix);
  });
  bodies.instanceMatrix.needsUpdate = true;
  glow.add(bodies);

  // 灯顶金盖：同样合批，收灯时压暗
  const capMat = new THREE.MeshStandardMaterial({
    color: 0xc9a13a,
    roughness: 0.35,
    metalness: 0.55,
    emissive: 0xc9a13a,
    emissiveIntensity: 0,
  });
  const capGeo = new THREE.CylinderGeometry(0.16, 0.2, 0.08, 8);
  const caps = new THREE.InstancedMesh(capGeo, capMat, spots.length);
  spots.forEach((spot, index) => {
    dummy.position.set(spot.x - Math.sign(spot.x) * 0.9, lanternY + 0.44, spot.z);
    dummy.updateMatrix();
    caps.setMatrixAt(index, dummy.matrix);
  });
  caps.instanceMatrix.needsUpdate = true;
  glow.add(caps);

  // 两盏路灯：不逐灯点光，避免 10 个光源拖垮低画质
  const lights: THREE.PointLight[] = [];
  for (const z of [-74, -54]) {
    const light = new THREE.PointLight(0xffb066, 0, 28, 2);
    light.position.set(0, 4.6, z);
    glow.add(light);
    lights.push(light);
  }

  return {
    statics,
    glow,
    setTime(time) {
      const on = lanternGlow((((time % 1) + 1) % 1) * 24) > 0;
      lanternMat.emissiveIntensity = on ? 1.7 : 0.05;
      capMat.emissiveIntensity = on ? 0.8 : 0;
      for (const light of lights) light.intensity = on ? 22 : 0;
      return on;
    },
    dispose() {
      bodyGeo.dispose();
      capGeo.dispose();
      lanternMat.dispose();
      capMat.dispose();
    },
  };
}
