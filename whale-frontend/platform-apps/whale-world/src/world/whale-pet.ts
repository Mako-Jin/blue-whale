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
  /* 归因表里这 13 个球/锥原本是一行 `(anon)`——3456 面、13 次绘制，认不出来是谁 */
  group.name = 'bww-whale-pet';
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

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** 跟随时相对玩家的偏移（右后上方），随玩家朝向一起转 */
export const WHALE_FOLLOW_OFFSET = { x: 3.0, y: 3.1, z: 2.6 };
/** 导览领路时鲸鱼悬浮的高度（离地） */
export const WHALE_GUIDE_HEIGHT = 3.2;
/** 位置缓动与转身速率；转身比玩家慢，才有"鲸鱼笨重"的观感 */
export const WHALE_FOLLOW_RATE = 2.6;
export const WHALE_TURN_RATE = 2.4;

/**
 * 这一帧鲸鱼该在的位置（尚未缓动）。
 *
 * @param guideTarget 导览领路的目标（y 已含离地高度）；为 null 时跟随玩家
 * @param bob `whaleIdlePose().bob`：起伏叠在高度上，不参与水平跟随
 */
export function whaleFollowTarget(
  playerPos: Vec3,
  playerYaw: number,
  guideTarget: Vec3 | null,
  bob: number,
): Vec3 {
  if (guideTarget) {
    return { x: guideTarget.x, y: guideTarget.y + bob, z: guideTarget.z };
  }
  /* 偏移按玩家朝向绕 Y 旋转——与 THREE 的 applyAxisAngle(Y, yaw) 同向：
     (x, z) → (x cos + z sin, -x sin + z cos)。方向写反的话鲸鱼会跑到主公
     身前挡镜头。 */
  const s = Math.sin(playerYaw);
  const c = Math.cos(playerYaw);
  return {
    x: playerPos.x + WHALE_FOLLOW_OFFSET.x * c + WHALE_FOLLOW_OFFSET.z * s,
    y: playerPos.y + WHALE_FOLLOW_OFFSET.y + bob,
    z: playerPos.z - WHALE_FOLLOW_OFFSET.x * s + WHALE_FOLLOW_OFFSET.z * c,
  };
}

/** 位置缓动（指数逼近，与帧率无关）。 */
export function whaleStepToward(
  current: Vec3,
  target: Vec3,
  dt: number,
  rate = WHALE_FOLLOW_RATE,
): Vec3 {
  const k = 1 - Math.exp(-dt * rate);
  return {
    x: current.x + (target.x - current.x) * k,
    y: current.y + (target.y - current.y) * k,
    z: current.z + (target.z - current.z) * k,
  };
}

/** 朝 `lookAt` 转身（角差折到最短弧，避免 179°→-179° 时原地打旋）。 */
export function whaleFacingYaw(currentYaw: number, pos: Vec3, lookAt: Vec3, dt: number): number {
  const desired = Math.atan2(lookAt.x - pos.x, lookAt.z - pos.z);
  let diff = desired - currentYaw;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return currentYaw + diff * Math.min(1, dt * WHALE_TURN_RATE);
}

/**
 * 下一次闲聊的间隔（秒）。
 *
 * @param rand [0,1) 的随机数
 */
export function whaleChatDelay(rand: number): number {
  return 16 + rand * 12;
}
