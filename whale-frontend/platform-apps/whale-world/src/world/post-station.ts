/**
 * 驿馆（P3.5）：邮驿侧翼的驿亭、信匣与驿马。
 *
 * <p>邮驿与传信司分守外城北侧两端，殿内已有邮件与即时传信的屏风页，
 * 但殿外空地只有一块区旗。这里在邮驿右前方 22 米处补一座开敞驿亭：
 * 四柱深顶、背墙柜台、一只立柱信匣与一匹上鞍的驿马，再接两根拴马桩。
 * 玩家从环路走来，先见驿马与信匣，走到信匣前按 E 即可寄一封游戏内信。</p>
 *
 * <p>坐标口径与 {@code observatory.ts} 一致：以邮驿殿心为锚，沿右法线切向
 * 偏移，局部 +z 朝城心；静态件随外城装饰组合批。信匣交互点在信匣正面
 * 1.6 米处，避开环路（r≈76）与两座殿的地块。</p>
 */

import * as THREE from 'three';
import { PALACES } from './layout';

export interface PostStationMaterials {
  /** 铺地、驿马身 */
  stone: THREE.Material;
  /** 铺地压边、信匣石座、马蹄 */
  stoneDark: THREE.Material;
  /** 亭柱、柜台、拴马桩 */
  wood: THREE.Material;
  /** 亭顶、背墙、马颈与马头 */
  woodDark: THREE.Material;
  /** 信匣投信口与顶盖 */
  gold: THREE.Material;
  /** 信匣、鞍毯 */
  red: THREE.Material;
}

export interface MailboxSpot {
  x: number;
  z: number;
  radius: number;
}

export interface PostStation {
  /** 驿亭、信匣、驿马与拴马桩：交给外城装饰组合批 */
  statics: THREE.Group;
  /** 信匣前的交互点（世界坐标） */
  mail: MailboxSpot;
}

/** 驿馆相对邮驿的布局（米） */
export const POST_STATION_LAYOUT = {
  /** 切向取负：落在邮驿右前方空地，避开南门御道与殿身 */
  tangential: -22,
  halfW: 6,
  halfD: 4.2,
  /** 信匣在局部坐标里的位置（正面朝城心） */
  mailboxX: 3.4,
  mailboxZ: 2.2,
  /** 交互点在信匣正面再前移 1.6 米 */
  mailSpotZ: 3.8,
  mailRadius: 3,
} as const;

/** 驿馆世界位姿：邮驿殿心沿右法线切向偏移，朝向与邮驿一致。 */
export function postStationPose(): { x: number; z: number; yaw: number } {
  const palace = PALACES.find((item) => item.nodeKey === 'youyi-stage');
  if (!palace) {
    // 布局缺项时不建驿馆，交给调用方按零尺寸处理
    return { x: 0, z: 0, yaw: 0 };
  }
  const lateralX = Math.cos(palace.yaw);
  const lateralZ = -Math.sin(palace.yaw);
  return {
    x: palace.x + lateralX * POST_STATION_LAYOUT.tangential,
    z: palace.z + lateralZ * POST_STATION_LAYOUT.tangential,
    yaw: palace.yaw,
  };
}

/** 信匣前的交互点：把驿馆局部坐标按位姿转到世界坐标。 */
export function mailboxSpot(): MailboxSpot {
  const pose = postStationPose();
  const cos = Math.cos(pose.yaw);
  const sin = Math.sin(pose.yaw);
  const { mailboxX, mailSpotZ } = POST_STATION_LAYOUT;
  return {
    x: pose.x + mailboxX * cos + mailSpotZ * sin,
    z: pose.z - mailboxX * sin + mailSpotZ * cos,
    radius: POST_STATION_LAYOUT.mailRadius,
  };
}

/**
 * 建一座驿馆。
 *
 * @param mats 由城市注入的材质
 * @returns 静态组与信匣交互点
 */
export function createPostStation(mats: PostStationMaterials): PostStation {
  const pose = postStationPose();
  const statics = new THREE.Group();
  statics.name = 'post-station';
  statics.position.set(pose.x, 0, pose.z);
  statics.rotation.y = pose.yaw;

  const box = (
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    castShadow = true,
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    statics.add(mesh);
    return mesh;
  };

  /* ---------------------------------------------------------------- 铺地 */
  const { halfW, halfD } = POST_STATION_LAYOUT;
  box(halfW * 2, 0.03, halfD * 2, mats.stoneDark, 0, 0.015, 0, false);
  box(halfW * 2, 0.06, 0.18, mats.stone, 0, 0.045, -(halfD - 0.09), false);
  for (const sx of [-1, 1]) {
    box(0.18, 0.06, halfD * 2, mats.stone, sx * (halfW - 0.09), 0.045, 0, false);
  }

  /* ---------------------------------------------------------------- 驿亭 */
  /* 亭身略偏左：右侧留给信匣，正面留给从环路走来的玩家。 */
  const pavilionX = -0.8;
  for (const px of [pavilionX - 2.0, pavilionX + 2.0]) {
    for (const pz of [-2.0, 0.8]) {
      box(0.22, 2.8, 0.22, mats.wood, px, 1.4, pz);
    }
  }
  box(5.2, 0.3, 4.0, mats.woodDark, pavilionX, 2.95, -0.6);
  box(5.4, 0.08, 0.3, mats.gold, pavilionX, 3.14, -0.6, false);
  // 背墙与柜台：背墙挡在亭后，柜台从亭内朝正面伸出一截
  box(4.2, 1.9, 0.16, mats.woodDark, pavilionX, 0.95, -2.0);
  box(3.0, 0.95, 0.55, mats.wood, pavilionX, 0.475, 0.4);
  box(3.2, 0.08, 0.7, mats.woodDark, pavilionX, 0.99, 0.4, false);
  box(0.5, 0.08, 0.03, mats.gold, pavilionX, 0.7, 0.69, false);

  /* ---------------------------------------------------------------- 信匣 */
  const { mailboxX, mailboxZ } = POST_STATION_LAYOUT;
  box(0.7, 0.24, 0.6, mats.stoneDark, mailboxX, 0.12, mailboxZ);
  box(0.16, 1.2, 0.16, mats.wood, mailboxX, 0.72, mailboxZ);
  box(0.8, 0.55, 0.5, mats.red, mailboxX, 1.42, mailboxZ);
  box(0.5, 0.06, 0.03, mats.gold, mailboxX, 1.5, mailboxZ + 0.26, false);
  box(0.92, 0.08, 0.6, mats.gold, mailboxX, 1.73, mailboxZ);

  /* ---------------------------------------------------------------- 驿马 */
  /* 低模马：身、颈、头、四腿、尾，配一条红鞍毯；站在亭子右侧。 */
  const horseX = -3.7;
  const horseZ = 2.2;
  box(0.62, 0.72, 1.5, mats.stone, horseX, 1.05, horseZ);
  const neck = box(0.3, 0.8, 0.36, mats.woodDark, horseX, 1.45, horseZ - 0.62);
  neck.rotation.x = -0.5;
  box(0.3, 0.28, 0.62, mats.woodDark, horseX, 1.86, horseZ - 0.98);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      box(0.16, 0.75, 0.18, mats.stoneDark, horseX + sx * 0.22, 0.38, horseZ + sz * 0.52);
    }
  }
  box(0.12, 0.5, 0.12, mats.woodDark, horseX, 1.05, horseZ + 0.78, false);
  box(0.7, 0.08, 0.6, mats.red, horseX, 1.45, horseZ, false);

  /* ---------------------------------------------------------------- 拴马桩 */
  box(1.0, 0.12, 0.12, mats.wood, -5.2, 1.0, 2.6);
  for (const px of [-5.6, -4.8]) {
    box(0.12, 1.1, 0.12, mats.wood, px, 0.55, 2.6);
  }

  return { statics, mail: mailboxSpot() };
}
