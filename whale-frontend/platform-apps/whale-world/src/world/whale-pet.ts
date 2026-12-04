/**
 * 小鲸宝（玩家宠物）几何与姿态（自 city.ts 抽出，纳入类型检查）。
 *
 * <p>纯装饰对象：一条身体 + 腹部 + 头隆 + 双眼（含高光）+ 双胸鳍 + 水平尾鳍
 * + 喷气孔 + 一圈加法混合的柔光壳。位置与缩放由场景决定，这里只管"长什么样"
 * 和"怎么摆"——摆尾与浮动是时间的纯函数，便于单测与截图复现。</p>
 */
import * as THREE from 'three';

/** 与 city.ts 的材质工厂同签名（只用到 standard 系的这几个字段）。 */
export type PetMatFactory = (
  color: number,
  opts?: THREE.MeshStandardMaterialParameters,
) => THREE.Material;

export interface WhalePet {
  group: THREE.Group;
  tail: THREE.Group;
  flukes: THREE.Mesh[];
}

/** 小鲸宝的静态几何。 */
export function createWhalePet(makeMat: PetMatFactory): WhalePet {
  const group = new THREE.Group();
  const flukes: THREE.Mesh[] = [];

  const bodyMat = makeMat(0x3f8fce, {
    roughness: 0.42,
    metalness: 0.08,
    emissive: 0x0b2d4a,
    emissiveIntensity: 0.55,
  });
  const bellyMat = makeMat(0xd7ecf9, { roughness: 0.55 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0a0f14 });

  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), bodyMat);
  body.scale.set(1.05, 0.94, 1.85);
  body.castShadow = true;
  group.add(body);

  const belly = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), bellyMat);
  belly.scale.set(0.88, 0.72, 1.62);
  belly.position.set(0, -0.22, 0.05);
  group.add(belly);

  // 头部隆起
  const headBump = new THREE.Mesh(new THREE.SphereGeometry(0.62, 20, 14), bodyMat);
  headBump.scale.set(1, 0.9, 1.1);
  headBump.position.set(0, 0.32, -1.05);
  group.add(headBump);

  // 眼睛（眼白 + 一点高光）
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), eyeMat);
    eye.position.set(s * 0.72, 0.12, -0.98);
    group.add(eye);
    const shine = new THREE.Mesh(
      new THREE.SphereGeometry(0.045, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
    );
    shine.position.set(s * 0.76, 0.18, -1.05);
    group.add(shine);
  }

  // 胸鳍
  for (const s of [-1, 1]) {
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.36, 1.15, 4), bodyMat);
    fin.position.set(s * 1.02, -0.16, -0.35);
    fin.rotation.z = s * 1.2;
    fin.rotation.x = 0.35;
    fin.scale.set(1, 1, 0.42);
    group.add(fin);
  }

  // 尾鳍（水平，两片；摆尾只转这一组）
  const tail = new THREE.Group();
  tail.position.set(0, 0.05, 1.7);
  for (const s of [-1, 1]) {
    const fluke = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.35, 4), bodyMat);
    fluke.rotation.z = s * Math.PI * 0.5;
    fluke.rotation.y = s * 0.35;
    fluke.position.set(s * 0.62, 0, 0.42);
    fluke.scale.set(1, 1, 0.3);
    tail.add(fluke);
    flukes.push(fluke);
  }
  group.add(tail);

  // 喷气孔
  const blowhole = new THREE.Mesh(
    new THREE.SphereGeometry(0.1, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0x2a5f85 }),
  );
  blowhole.position.set(0, 0.92, -0.65);
  group.add(blowhole);

  // 环绕光点（加法混合、不写深度：只是"看着有灵气"）
  const aura = new THREE.Mesh(
    new THREE.SphereGeometry(1.9, 16, 12),
    new THREE.MeshBasicMaterial({
      color: 0x7fd8ff,
      transparent: true,
      opacity: 0.07,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  aura.scale.set(1.1, 0.9, 1.9);
  group.add(aura);

  return { group, tail, flukes };
}

export interface WhaleIdlePose {
  /** 悬浮起伏（米），加到目标高度上 */
  bob: number;
  /** 绕 Y 的侧倾（弧度） */
  roll: number;
  /** 绕 X 的俯仰（弧度） */
  pitch: number;
  /** 尾组绕 X 的摆动（弧度） */
  tail: number;
}

/** 静止/跟随时的小幅摆动：全部是时间的纯函数，便于单测与截图复现。 */
export function whaleIdlePose(t: number): WhaleIdlePose {
  return {
    bob: Math.sin(t * 1.4) * 0.42,
    roll: Math.sin(t * 1.6) * 0.09,
    pitch: Math.sin(t * 1.1) * 0.05,
    tail: Math.sin(t * 2.2) * 0.42,
  };
}
