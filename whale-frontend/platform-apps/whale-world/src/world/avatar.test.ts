/**
 * 人物几何共享池 + 合批（P5.3 第十一片 / 第十六片）。
 *
 * <p>钉住五句话，每一句都对应一个"不这么写就静默出错"的点：</p>
 * <ol>
 *   <li><b>同参同形共用</b>：两个人物的头骨合并件必须是**同一个**几何对象——
 *       这是 3.10MB 能被收下来的全部理由，也是合批之后几何没有翻倍的理由；</li>
 *   <li><b>参数不同仍要对</b>：体型 B 改裙摆/腰带/上身半径、脸宽 F 改眼距，
 *       不能因为"参数挂到 mesh.scale"就把瘦子画成胖子的裙摆；</li>
 *   <li><b>同料同组并成一份</b>：每人身上的可绘网格从 29 降到 22（`__bwwDrawCalls`
 *       里人物三类占一半，这条是那一刀的账）；并的时候不许丢件；</li>
 *   <li><b>单个角色不许释放共享几何</b>：`dispose()` 只放材质。放错的话
 *       "换一次装"就会让全城 NPC 只剩一层壳，而单测/类型检查都看不出；</li>
 *   <li><b>整池释放后重建拿到新对象</b>：退出再进不能拿到已释放的球。</li>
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

function collectMeshes(root: THREE.Object3D): THREE.Mesh[] {
  const out: THREE.Mesh[] = [];
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) out.push(obj as THREE.Mesh);
  });
  return out;
}

function countMeshes(root: THREE.Object3D): number {
  return collectMeshes(root).length;
}

/** 三角数：合并是否"丢件"只能靠这个对账（顶点数会因索引复用而不直观） */
function tris(geo: THREE.BufferGeometry): number {
  return (geo.index ? geo.index.count : (geo.attributes.position?.count ?? 0)) / 3;
}

function params(over: Partial<AvatarParams> = {}): AvatarParams {
  return { ...DEFAULT_AVATAR, ...over };
}

describe('人物几何共享池', () => {
  it('同参两个人物共用同一颗"头 + 鼻"合并件（3.10MB 的全部理由）', () => {
    const a = createAvatar(params({ name: '甲' }));
    const b = createAvatar(params({ name: '乙' }));
    const headA = collectGeometries(a.group).get('avatar/head-skin')!;
    const headB = collectGeometries(b.group).get('avatar/head-skin')!;
    expect(headA).toBeDefined();
    expect(headA).toBe(headB);
    expect(isPooledAvatarGeometry(headA)).toBe(true);
    a.dispose();
    b.dispose();
  });

  it('体型不同：头仍共用，裙摆与腰带按 B 分档（胶囊体不能横向缩）', () => {
    const thin = createAvatar(params({ build: 0.9 }));
    const stout = createAvatar(params({ build: 1.15 }));
    const thinGeos = collectGeometries(thin.group);
    const stoutGeos = collectGeometries(stout.group);

    expect(thinGeos.get('avatar/head-skin')).toBe(stoutGeos.get('avatar/head-skin'));
    // 裙摆/腰带随体型分档：键里带 B，瘦子不能拿到胖子的裙摆
    const thinSkirt = thinGeos.get('avatar/skirt:0.900')!;
    const stoutSkirt = stoutGeos.get('avatar/skirt:1.150')!;
    expect(thinSkirt).toBeDefined();
    expect(stoutSkirt).toBeDefined();
    expect(thinSkirt).not.toBe(stoutSkirt);
    thinSkirt.computeBoundingBox();
    stoutSkirt.computeBoundingBox();
    expect(stoutSkirt.boundingBox!.max.x).toBeGreaterThan(thinSkirt.boundingBox!.max.x);

    // 腰带合并件同样按 B 分档，且纵向位置逐位一致（腰带在下摆之上）
    const thinTrim = thinGeos.get('avatar/gold-trim:0.900')!;
    const stoutTrim = stoutGeos.get('avatar/gold-trim:1.150')!;
    expect(thinTrim).not.toBe(stoutTrim);
    thinTrim.computeBoundingBox();
    stoutTrim.computeBoundingBox();
    expect(thinTrim.boundingBox!.max.y).toBeCloseTo(stoutTrim.boundingBox!.max.y, 6);
    expect(stoutTrim.boundingBox!.max.x).toBeGreaterThan(thinTrim.boundingBox!.max.x);
    thin.dispose();
    stout.dispose();
  });

  it('脸宽不同：眼距与头宽跟着 F 走（F 不烘进顶点，挂在 mesh.scale.x）', () => {
    const narrow = createAvatar(params({ faceWidth: 0.9 }));
    const wide = createAvatar(params({ faceWidth: 1.12 }));
    const wideHead = collectMeshes(wide.group).find(
      (m) => m.geometry?.name === 'avatar/head-skin',
    )!;
    const wideEyes = collectMeshes(wide.group).find((m) => m.geometry?.name === 'avatar/eyes')!;
    expect(wideHead.scale.x).toBeCloseTo(1.12, 5);
    expect(wideEyes.scale.x).toBeCloseTo(1.12, 5);
    // 两份人物的眼距几何是同一份（合并在 F=1 上做）
    expect(collectGeometries(narrow.group).get('avatar/eyes')).toBe(
      collectGeometries(wide.group).get('avatar/eyes'),
    );
    narrow.dispose();
    wide.dispose();
  });

  it('发式与胡须决定头发合并件的档位（同档共用一份）', () => {
    const bun = createAvatar(params({ hairStyle: 0 }));
    const bun2 = createAvatar(params({ hairStyle: 0, name: '乙' }));
    const crown = createAvatar(params({ hairStyle: 2 }));
    const long = createAvatar(params({ hairStyle: 1 }));
    const bunGeos = collectGeometries(bun.group);
    // 同档共用：两个人物的头发是同一份几何
    expect(bunGeos.get('avatar/hair:0')).toBe(collectGeometries(bun2.group).get('avatar/hair:0'));
    // 三种发式各自的束发/披肩/冠件不同，不能串用
    expect(bunGeos.get('avatar/hair:0')).toBeDefined();
    expect(collectGeometries(long.group).get('avatar/hair:1')).toBeDefined();
    expect(collectGeometries(crown.group).get('avatar/hair:2')).toBeDefined();
    // 胡须是另一档：有胡子的头发不能复用没胡子的那份
    const bearded = createAvatar(params({ hairStyle: 0, beard: true }));
    const bare = bunGeos.get('avatar/hair:0')!;
    const beardedGeo = collectGeometries(bearded.group).get('avatar/hair:0:beard')!;
    expect(beardedGeo).toBeDefined();
    expect(beardedGeo).not.toBe(bare);
    expect(tris(beardedGeo)).toBeGreaterThan(tris(bare));
    bun.dispose();
    bun2.dispose();
    crown.dispose();
    long.dispose();
    bearded.dispose();
  });

  it('合并不丢件：头 + 鼻的三角数等于两张几何之和', () => {
    const a = createAvatar(params());
    const merged = collectGeometries(a.group).get('avatar/head-skin')!;
    /* 期望值现算：合并件就是把这两张几何烘进一个缓冲，少一件就少一片三角 */
    const skull = new THREE.SphereGeometry(0.28, 24, 18);
    const nose = new THREE.ConeGeometry(0.032, 0.09, 8);
    expect(tris(merged)).toBe(tris(skull) + tris(nose));
    // 合并件不该留 geometry groups：多组会被渲染器按组重复绘制，等于没合
    expect(merged.groups.length).toBe(0);
    skull.dispose();
    nose.dispose();
    a.dispose();
  });

  it('合并把局部变换烘对了：腰带在下摆之上、鼻尖探出脸面', () => {
    const a = createAvatar(params());
    const geos = collectGeometries(a.group);
    /* 烘错变换是这一片最典型的翻车方式（腰带跑到膝盖、鼻子长到额头），
       而截图对比会被走路的头部摆动搅成噪声，所以这里直接钉几何包围盒 */
    const trim = geos.get('avatar/gold-trim:1.000')!;
    trim.computeBoundingBox();
    const trimBox = trim.boundingBox!;
    // 腰带顶 1.44 + 半高 0.07；下摆压边 0.56 - 管径 0.04（六段管，圆周采样略高一点）
    expect(trimBox.max.y).toBeGreaterThan(1.5);
    expect(trimBox.max.y).toBeLessThan(1.52);
    expect(trimBox.min.y).toBeGreaterThan(0.5);
    expect(trimBox.min.y).toBeLessThan(0.54);

    const head = geos.get('avatar/head-skin')!;
    head.computeBoundingBox();
    // 头骨横半径 0.28、纵 0.28×1.06；鼻尖在 z = 0.262 + 0.045
    expect(head.boundingBox!.max.y).toBeCloseTo(0.2968, 2);
    expect(head.boundingBox!.max.z).toBeCloseTo(0.307, 2);
    expect(head.boundingBox!.min.z).toBeCloseTo(-0.2688, 2);
    a.dispose();
  });

  it('每人可绘网格 29 → 22（同料同组并成一份的账）', () => {
    const a = createAvatar(params());
    expect(countMeshes(a.group)).toBe(22);
    // 三种配饰各占几件：佩玉 2 / 背剑 3；冠比束发多一颗顶珠 —— 上限 24
    const sword = createAvatar(params({ accessory: 2, hairStyle: 2 }));
    expect(countMeshes(sword.group)).toBe(24);
    a.dispose();
    sword.dispose();
  });

  it('全城 25 个 NPC：网格 600 上下，几何收敛到几十份', () => {
    const npcs = createNpcs();
    const meshes = countMeshes(npcs.group);
    expect(meshes).toBeGreaterThan(400);
    expect(meshes).toBeLessThan(700);

    const unique = new Set<THREE.BufferGeometry>();
    npcs.group.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh && mesh.geometry) unique.add(mesh.geometry);
    });
    /* 共享 + 合批后实测 56 份：三大按体型分档的件（裙摆 / 上身 / 腰带压边，各 8 档）
       就占 24 份；不共享时这里是 650 上下、3.10MB。涨到 60 以上说明合并键退化了 */
    expect(unique.size).toBeLessThan(60);
    npcs.dispose();
  });

  it('单个角色 dispose 不释放共享几何（否则换装后全城 NPC 只剩空壳）', () => {
    const a = createAvatar(params({ name: '甲' }));
    const b = createAvatar(params({ name: '乙' }));
    const head = collectGeometries(a.group).get('avatar/head-skin')!;
    let disposed = false;
    head.addEventListener('dispose', () => {
      disposed = true;
    });
    a.dispose();
    expect(disposed).toBe(false);
    // 乙还在用，头必须仍是同一份
    expect(collectGeometries(b.group).get('avatar/head-skin')).toBe(head);
    b.dispose();
  });

  it('整池释放后再建人物拿到的是新几何（退出再进不能拿到已释放的球）', () => {
    const a = createAvatar(params());
    const before = collectGeometries(a.group).get('avatar/head-skin')!;
    a.dispose();
    releaseAvatarGeometryPool();
    const b = createAvatar(params());
    const after = collectGeometries(b.group).get('avatar/head-skin')!;
    expect(after).not.toBe(before);
    expect(isPooledAvatarGeometry(after)).toBe(true);
    b.dispose();
  });
});
