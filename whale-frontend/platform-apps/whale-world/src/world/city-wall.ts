/**
 * 城墙几何：合批桶、垛口、带券门的一段墙（自 city.ts 抽出，纳入类型检查）。
 *
 * <p>一段墙有墙体、台基、券门券顶、券脸、压顶、女墙六件，四面墙三层就是上百件；
 * 逐件 add 会白吃上百 draw call（实测 441 → 558，直接顶穿门禁的 498）。所以全部
 * 几何先进桶（`wall` 砖桶 / `ashlar` 整石桶），flush 时各并成 1 个 mesh。</p>
 *
 * <p>文件头的两条踩坑口径必须保留：</p>
 * <ul>
 *   <li>盒体带索引、挤出体（券顶/券脸）不带——混在一起 {@code mergeGeometries}
 *       返回 null，墙体整段消失且只在控制台留一行 warning。</li>
 *   <li>垛口按<b>站立面</b>（压顶石顶面）算高度，不是按墙高：早先按墙高算，
 *       1.6 高的垛口有 1.05 埋在墙里，城墙远看退化成围墙。</li>
 * </ul>
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { archRing, archSpandrel, batter, boxGeo, scaleBoxUV } from './city-geometry';

/** 垛口尺寸（米）：宽 × 高 × 厚。高度同时决定垛口中心相对站立面的偏移。 */
export const MERLON_W = 1.75;
export const MERLON_H = 1.3;
export const MERLON_D = 0.8;

/** 合批用到的两种材质：砖面与整石面。 */
export interface WallMaterials {
  wall: THREE.Material;
  ashlar: THREE.Material;
}

export interface WallBatch {
  /**
   * 收一件几何进桶。
   * @param ry 绕 Y 旋转（弧度），供沿 z 方向延伸的墙复用同一套局部几何
   */
  emit(
    bucket: 'wall' | 'ashlar',
    geo: THREE.BufferGeometry,
    x: number,
    y: number,
    z: number,
    ry?: number,
  ): void;
  /** 把两桶各自并成 1 个 mesh，挂到 group 下。 */
  flush(group: THREE.Object3D): void;
}

/** 建城墙合批桶（每个城墙层级一个：外城/内城/皇城）。 */
export function createWallBatch(mats: WallMaterials): WallBatch {
  const buckets: Record<'wall' | 'ashlar', THREE.BufferGeometry[]> = { wall: [], ashlar: [] };
  return {
    emit(bucket, geo, x, y, z, ry = 0) {
      if (ry) geo.rotateY(ry);
      geo.translate(x, y, z);
      /* 盒体是带索引的、挤出体（券顶/券脸）是不带索引的，混在一起
         mergeGeometries 会直接返回 null——墙体就整段消失，而且只在控制台
         留一行 warning，画面里是「城墙不见了」而不是报错。统一拆成非索引。 */
      const flat = geo.index ? geo.toNonIndexed() : geo;
      if (flat !== geo) geo.dispose();
      buckets[bucket].push(flat);
    },
    flush(group) {
      for (const [key, list] of Object.entries(buckets) as Array<
        ['wall' | 'ashlar', THREE.BufferGeometry[]]
      >) {
        if (!list.length) continue;
        const merged = mergeGeometries(list, false);
        list.forEach((g) => g.dispose());
        if (!merged) continue;
        const mesh = new THREE.Mesh(merged, key === 'wall' ? mats.wall : mats.ashlar);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.name = `wall-${key}`;
        group.add(mesh);
      }
    },
  };
}

const Y_AXIS = new THREE.Vector3(0, 1, 0);
const _q = new THREE.Quaternion();
const _v3 = new THREE.Vector3();
const _s3 = new THREE.Vector3(1, 1, 1);
const _m4 = new THREE.Matrix4();

/**
 * 沿墙顶铺一排垛口。
 *
 * <p>`yTop` 是**垛口站立的面**（压顶石顶面），垛口底边贴着它。这一处必须按
 * 站立面算，否则垛口会被女墙吃掉一半。</p>
 */
export function addMerlons(
  sink: THREE.Matrix4[],
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  yTop: number,
  step = 3.6,
): void {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const len = Math.hypot(dx, dz);
  const n = Math.floor(len / step);
  const yaw = Math.atan2(dx, dz);
  _q.setFromAxisAngle(Y_AXIS, yaw);
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    _v3.set(x0 + dx * t, yTop + MERLON_H / 2, z0 + dz * t);
    _m4.compose(_v3, _q, _s3);
    sink.push(_m4.clone());
  }
}

/**
 * 把攒下来的垛口并成一个 InstancedMesh。
 *
 * <p>必须**按组**flush：外城/内城的垛口进 cityGroup，皇城的进 palaceGroup
 * （皇城整组会被距离裁剪）。原来只在建完外城/内城后 flush 一次，皇城墙在
 * 那之后才建，于是皇城一排垛口全丢——远看皇城墙就是一条平边，这就是
 * 「三重城的档次断层」的真因，不是没做垛口。</p>
 */
export function flushMerlons(
  sink: THREE.Matrix4[],
  group: THREE.Object3D,
  mats: WallMaterials,
): void {
  if (!sink.length) return;
  const geo = new THREE.BoxGeometry(MERLON_W, MERLON_H, MERLON_D);
  scaleBoxUV(geo, MERLON_W, MERLON_H, MERLON_D);
  const mesh = new THREE.InstancedMesh(geo, mats.wall, sink.length);
  sink.forEach((m, i) => mesh.setMatrixAt(i, m));
  mesh.instanceMatrix.needsUpdate = true;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.name = 'wall-merlons';
  group.add(mesh);
}

export interface WallSideOptions {
  /** 半边长 */
  half: number;
  /** 墙高（墙顶实际到 height+1） */
  height: number;
  /** 墙脚厚度 */
  thick: number;
  /** 延伸方向：x 或 z */
  along: 'x' | 'z';
  /** 位置符号（±1） */
  sign: number;
  /** 门洞净宽 */
  gateW: number;
  /** 门洞净高 */
  gateH: number;
  batch: WallBatch;
  /** 是否加门洞抱框（内城门不加） */
  frame?: boolean;
  /** 垛口矩阵收集桶（默认由调用方显式传入） */
  merlonSink: THREE.Matrix4[];
}

/**
 * 建造一段带券门的城墙。
 *
 * <p>断面是**梯形**（城脚最厚、城顶内收 `thick*0.11`），墙脚压一圈整石台基、
 * 墙顶压一道石压顶、垛口站在压顶上。这三件是「城墙」和「一堵墙」的分界：
 * 直上直下的纯砖盒体无论贴多好的砖纹，远看都是一道水泥挡墙。</p>
 *
 * <p>门洞是**券门**（矩形洞口 + 上凸的二次曲线券顶），券脸一圈整石带。
 * 洞口净宽净高一个毫米都不动——collision.ts 的穿门断言依赖它，
 * 券顶只吃洞口上方的墙体，不侵入通行高度。</p>
 */
export function buildWallSide(opts: WallSideOptions): void {
  const { half, height, thick, along, sign, gateW, gateH, batch, frame = true } = opts;
  const merlonSink = opts.merlonSink;
  const len = half * 2;
  const segW = (len - gateW) / 2;
  const yBase = -1;
  const wallTop = height + 1;
  const inset = thick * 0.11;
  const plinthH = 2.4;
  const topThick = thick - 2 * inset;

  /* 墙体：盒体 + 收分。沿墙方向的尺寸不动，只把厚度轴的上沿往里收。 */
  for (const s of [-1, 1]) {
    const c = s * (gateW / 2 + segW / 2);
    const w = along === 'x' ? segW : thick;
    const d = along === 'x' ? thick : segW;
    const geo = boxGeo(w, height + 2, d);
    batter(geo, along === 'x' ? 'z' : 'x', inset, yBase, wallTop);
    const y = (height + 2) / 2 - 1;
    if (along === 'x') batch.emit('wall', geo, c, y, sign * half);
    else batch.emit('wall', geo, sign * half, y, c);

    /* 台基：墙脚一圈整石，比墙脚再厚 0.55，顶面与地面齐平略高。
       只在墙段上铺，绝不跨过门洞——跨过去就把门堵死了。 */
    const bw = along === 'x' ? segW : thick + 0.55;
    const bd = along === 'x' ? thick + 0.55 : segW;
    const by = yBase + plinthH / 2;
    if (along === 'x') batch.emit('ashlar', boxGeo(bw, plinthH, bd), c, by, sign * half);
    else batch.emit('ashlar', boxGeo(bw, plinthH, bd), sign * half, by, c);
  }

  /* 券门上方墙体：矩形挖掉券顶。底边从「券脚」起算，顶到墙顶，
     原来只填到 height，墙顶以上还漏着 1m 的横缝（从内侧看是一条亮线）。
     券顶矢高取洞宽的 0.2（外门 17m 跨 → 3.0m 矢高，皇城门 11m → 2.2m）；
     0.13 那版在 11m 跨上只有 1.4m，券顶几乎是一条直线，读不出「券」。 */
  const rise = Math.min(3, gateW * 0.2);
  const springY = gateH - rise;
  const spanGeo = archSpandrel(gateW / 2, springY, wallTop, rise, thick);
  batter(spanGeo, 'z', inset, yBase, wallTop);
  if (along === 'x') batch.emit('wall', spanGeo, 0, 0, sign * half);
  else batch.emit('wall', spanGeo, sign * half, 0, 0, Math.PI / 2);

  /* 券脸石：券顶一圈整石带，内外两面各一条。它是「券门」最认人的一笔——
     深色洞口外面套一圈浅色整石，远看就是城门；没有它，洞口就是墙上开了个方洞。 */
  const ringBand = Math.min(0.62, gateW * 0.05);
  for (const f of [-1, 1]) {
    /* 深 0.6、嵌进墙里 0.25：墙体有收分，越往高处墙面越往里退，
       券脸若只做 0.34 厚贴在墙面上，到券顶就会浮在墙外 0.19。 */
    const ringGeo = archRing(gateW / 2, springY, rise, ringBand, 0.6);
    const off = f * (thick / 2 + 0.05);
    if (along === 'x') batch.emit('ashlar', ringGeo, 0, 0, sign * half + off);
    else batch.emit('ashlar', ringGeo, sign * half + off, 0, 0, Math.PI / 2);
  }

  /* 压顶石：整条墙顶一道石条，把砖纹的横切断面盖住。
     门洞到不了墙顶，所以这里是整段一条，不必按门洞断开。 */
  const copeY = wallTop + 0.18;
  if (along === 'x')
    batch.emit('ashlar', boxGeo(len, 0.36, topThick + 0.34), 0, copeY, sign * half);
  else batch.emit('ashlar', boxGeo(topThick + 0.34, 0.36, len), sign * half, copeY, 0);

  /* 女墙：压顶石上一道连续的矮墙，垛口从它上面长出来。
     只有一排孤立的方块、底下没有连续墙身时，看着是一排「摆上去的砖头」，
     不是垛口——垛口的读法靠的是「连续女墙 + 等距缺口」这个组合。 */
  const parapetH = 0.75;
  const parapetBase = copeY + 0.18;
  const parapetY = parapetBase + parapetH / 2;
  if (along === 'x') batch.emit('wall', boxGeo(len, parapetH, topThick), 0, parapetY, sign * half);
  else batch.emit('wall', boxGeo(topThick, parapetH, len), sign * half, parapetY, 0);

  /* 门洞抱框（批4）：两侧竖抱框，内外两面各一套。纯装饰——洞口尺寸分毫不动
   * （collision.ts 的穿门断言依赖它）。原来还有一条横门额石带，券门化之后
   * 它和券脸在券顶打架（叠成一块厚灰边），已去掉：券顶的石边交给券脸。 */
  const fz = thick / 2 + 0.2;
  if (frame) {
    for (const f of [-1, 1]) {
      if (along === 'x') {
        const zf = sign * half + f * fz;
        for (const ps of [-1, 1]) {
          batch.emit(
            'ashlar',
            boxGeo(0.55, springY, 0.4),
            ps * (gateW / 2 + 0.28),
            springY / 2,
            zf,
          );
        }
      } else {
        const xf = sign * half + f * fz;
        for (const ps of [-1, 1]) {
          batch.emit(
            'ashlar',
            boxGeo(0.4, springY, 0.55),
            xf,
            springY / 2,
            ps * (gateW / 2 + 0.28),
          );
        }
      }
    }
  }

  // 垛口：站在女墙顶面上（原来按墙高算，1.05 埋在墙里只露 0.55）
  const merlonY = parapetBase + parapetH;
  if (along === 'x') {
    addMerlons(merlonSink, -half, sign * half, -gateW / 2 - 0.5, sign * half, merlonY);
    addMerlons(merlonSink, gateW / 2 + 0.5, sign * half, half, sign * half, merlonY);
  } else {
    addMerlons(merlonSink, sign * half, -half, sign * half, -gateW / 2 - 0.5, merlonY);
    addMerlons(merlonSink, sign * half, gateW / 2 + 0.5, sign * half, half, merlonY);
  }
}
