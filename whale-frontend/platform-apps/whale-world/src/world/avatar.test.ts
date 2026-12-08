/**
 * 人物几何共享池（P5.3 第十一片）。
 *
 * <p>钉住四句话，每一句都对应一个"不这么写就静默出错"的点：</p>
 * <ol>
 *   <li><b>同参同形共用</b>：两个人物的头骨球必须是**同一个**几何对象——
 *       这是 3.10MB 能被收下来的全部理由；</li>
 *   <li><b>参数不同仍要对</b>：体型 B 改裙摆/腰带/上身半径，不能因为共享就把
 *       瘦子画成胖子的裙摆（键必须带 B）；</li>
 *   <li><b>全城收敛到几十份</b>：25 个 NPC 建的网格仍有 600 多个，但几何对象
 *       只有几十份——共享失效时这条会立刻红；</li>
 *   <li><b>单个角色不许释放共享几何</b>：`dispose()` 只放材质。放错的话
 *       "换一次装"就会让全城 NPC 只剩一层壳，而单测/类型检查都看不出。</li>
 * </ol>
 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  DEFAULT_AVATAR,
  createAvatar,
  isPooledAvatarGeometry,
  releaseAvatarGeometryPool,
} from './avatar';
import type { AvatarParams } from './avatar';
import { createNpcs } from './npc';

/** 把一个人物身上的几何按名字收成表（同名共用时只留一份） */
function collectGeometries(root: THREE.Object3D): Map<string, THREE.BufferGeometry> {
  const out = new Map<string, THREE.BufferGeometry>();
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    out.set(mesh.geometry.name || mesh.geometry.type, mesh.geometry);
  });
  return out;
}

function countMeshes(root: THREE.Object3D): number {
  let n = 0;
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) n += 1;
  });
  return n;
}

function params(over: Partial<AvatarParams> = {}): AvatarParams {
  return { ...DEFAULT_AVATAR, ...over };
}

describe('人物几何共享池', () => {
  it('同参两个人物共用同一颗头骨球（3.10MB 的全部理由）', () => {
    const a = createAvatar(params({ name: '甲' }));
    const b = createAvatar(params({ name: '乙' }));
    const skullA = collectGeometries(a.group).get('avatar/skull')!;
    const skullB = collectGeometries(b.group).get('avatar/skull')!;
    expect(skullA).toBe(skullB);
    expect(isPooledAvatarGeometry(skullA)).toBe(true);
    a.dispose();
    b.dispose();
  });

  it('体型不同：头骨仍共用，裙摆各自一份（键里带了 B）', () => {
    const thin = createAvatar(params({ build: 0.9 }));
    const stout = createAvatar(params({ build: 1.15 }));
    const thinGeos = collectGeometries(thin.group);
    const stoutGeos = collectGeometries(stout.group);

    expect(thinGeos.get('avatar/skull')).toBe(stoutGeos.get('avatar/skull'));
    const thinSkirt = thinGeos.get('avatar/skirt:0.900')!;
    const stoutSkirt = stoutGeos.get('avatar/skirt:1.150')!;
    expect(thinSkirt).toBeDefined();
    expect(stoutSkirt).toBeDefined();
    expect(thinSkirt).not.toBe(stoutSkirt);
    // 半径真跟着体型走：裙摆下端开口必须更宽
    thinSkirt.computeBoundingBox();
    stoutSkirt.computeBoundingBox();
    const thinR = thinSkirt.boundingBox!.max.x;
    const stoutR = stoutSkirt.boundingBox!.max.x;
    expect(stoutR).toBeGreaterThan(thinR);
    thin.dispose();
    stout.dispose();
  });

  it('发式不同共用一个发帽（球冠角只有两档，键带的是角度）', () => {
    const bun = createAvatar(params({ hairStyle: 0 }));
    const crown = createAvatar(params({ hairStyle: 2 }));
    expect(collectGeometries(bun.group).get('avatar/hair-cap:0.33')).toBe(
      collectGeometries(crown.group).get('avatar/hair-cap:0.33'),
    );
    // 长发那档球冠角不同，不能串用
    const long = createAvatar(params({ hairStyle: 1 }));
    expect(collectGeometries(long.group).has('avatar/hair-cap:0.29')).toBe(true);
    bun.dispose();
    crown.dispose();
    long.dispose();
  });

  it('全城 25 个 NPC：网格 600+，几何收敛到几十份', () => {
    const npcs = createNpcs();
    const meshes = countMeshes(npcs.group);
    expect(meshes).toBeGreaterThan(600);

    const unique = new Set<THREE.BufferGeometry>();
    npcs.group.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh && mesh.geometry) unique.add(mesh.geometry);
    });
    // 未共享时约 650 份；共享后 = 24 张常量形状 + 体型/发式几档 + 伞面伞杆 2 份
    expect(unique.size).toBeLessThan(70);
    npcs.dispose();
  });

  it('单个角色 dispose 不释放共享几何（否则换装后全城 NPC 只剩空壳）', () => {
    const a = createAvatar(params({ name: '甲' }));
    const b = createAvatar(params({ name: '乙' }));
    const skull = collectGeometries(a.group).get('avatar/skull')!;
    let disposed = false;
    skull.addEventListener('dispose', () => {
      disposed = true;
    });
    a.dispose();
    expect(disposed).toBe(false);
    // 乙还在用，头骨必须仍是同一份
    expect(collectGeometries(b.group).get('avatar/skull')).toBe(skull);
    b.dispose();
  });

  it('整池释放后再建人物拿到的是新几何（退出再进不能拿到已释放的球）', () => {
    const a = createAvatar(params());
    const before = collectGeometries(a.group).get('avatar/skull')!;
    a.dispose();
    releaseAvatarGeometryPool();
    const b = createAvatar(params());
    const after = collectGeometries(b.group).get('avatar/skull')!;
    expect(after).not.toBe(before);
    expect(isPooledAvatarGeometry(after)).toBe(true);
    b.dispose();
  });
});
