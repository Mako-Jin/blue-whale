/**
 * 城池几何工具（自 city.ts 抽出，纳入类型检查）。
 *
 * <p>城墙/券门/合批都依赖同一套 UV 与断面规则：
 * 盒体六面 UV 按米缩放，挤出体（券顶/券脸）的米制 UV 按 {@link TEX_METERS} 归一。
 * 这些规则散落在场景文件里时无法单测，抽出来后可用纯几何断言守住。</p>
 */
import * as THREE from 'three';

/** 一张砖纹贴图覆盖的米数（盒体按面缩放、挤出体按米制 UV 归一）。 */
export const TEX_METERS = 4.0;

/**
 * BoxGeometry 六面 UV 按米缩放。
 *
 * <p>默认每面 UV 是 0..1，一张 4m 砖纹贴到 40m 墙会被拉伸成「墙纸」。
 * 面序为 +x,-x,+y,-y,+z,-z，每面 4 顶点；顶点数不是 24 时直接跳过
 * （调用方可能传入已处理过的几何）。</p>
 */
export function scaleBoxUV(
  geo: THREE.BufferGeometry,
  w: number,
  h: number,
  d: number,
  meters = TEX_METERS,
): void {
  const uv = geo.getAttribute('uv') as THREE.BufferAttribute | undefined;
  if (!uv || uv.count !== 24) return;
  const faceScale: Array<[number, number]> = [
    [d / meters, h / meters],
    [d / meters, h / meters],
    [w / meters, d / meters],
    [w / meters, d / meters],
    [w / meters, h / meters],
    [w / meters, h / meters],
  ];
  for (let f = 0; f < 6; f++) {
    const [su, sv] = faceScale[f];
    for (let i = 0; i < 4; i++) {
      const k = f * 4 + i;
      uv.setXY(k, uv.getX(k) * su, uv.getY(k) * sv);
    }
  }
  uv.needsUpdate = true;
}

/** 带米制 UV 的盒体几何（不建 mesh，交给合批）。 */
export function boxGeo(w: number, h: number, d: number): THREE.BoxGeometry {
  const geo = new THREE.BoxGeometry(w, h, d);
  scaleBoxUV(geo, w, h, d);
  return geo;
}

/**
 * 城墙收分：按高度把墙面沿**厚度轴**内收，形成下宽上窄的墙体。
 *
 * <p>实城墙是梯形断面（城脚最厚、城顶最薄），直上直下的盒体看着就是一道水泥
 * 挡墙。这里只动厚度方向：`t=0` 在墙脚不内收、`t=1` 在墙顶内收 `inset`，
 * 中间按高度线性过渡——所以它也能直接套在券门上方那块挤出体上，
 * 让券顶那段墙和两侧的收分接得上（否则券门处会鼓出一块）。</p>
 */
export function batter(
  geo: THREE.BufferGeometry,
  axis: 'x' | 'z',
  inset: number,
  yBase: number,
  yTop: number,
): void {
  if (inset <= 0) return;
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const span = Math.max(0.001, yTop - yBase);
  for (let i = 0; i < pos.count; i++) {
    const t = Math.min(1, Math.max(0, (pos.getY(i) - yBase) / span));
    if (t <= 0) continue;
    const v = axis === 'x' ? pos.getX(i) : pos.getZ(i);
    const d = Math.sign(v) * inset * t;
    if (axis === 'x') pos.setX(i, v - d);
    else pos.setZ(i, v - d);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
}

/**
 * 券门上方墙体：矩形挖掉一条上凸的二次曲线（券顶），沿墙厚挤出。
 *
 * <p>局部坐标：x = 沿墙方向、y = 高度、z = 墙厚（挤出方向，居中）。
 * 底部从 `yBottom` 起算、顶到 `yTop`；券顶在 `yBottom + rise`。
 * ExtrudeGeometry 的 UV 是米制世界坐标，必须按 TEX_METERS 归一，
 * 否则砖纹在券脸上会缩成一小块（和两侧墙接不上）。</p>
 */
export function archSpandrel(
  halfW: number,
  yBottom: number,
  yTop: number,
  rise: number,
  depth: number,
): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-halfW, yBottom);
  s.quadraticCurveTo(0, yBottom + 2 * rise, halfW, yBottom);
  s.lineTo(halfW, yTop);
  s.lineTo(-halfW, yTop);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: false,
    curveSegments: 12,
  });
  geo.translate(0, 0, -depth / 2);
  const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) / TEX_METERS, uv.getY(i) / TEX_METERS);
  }
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/** 券脸石：沿券顶一圈的整石带（内缘走券线、外缘同形外扩 `band`）。 */
export function archRing(
  halfW: number,
  yBottom: number,
  rise: number,
  band: number,
  depth: number,
): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-halfW, yBottom);
  s.quadraticCurveTo(0, yBottom + 2 * rise, halfW, yBottom);
  s.lineTo(halfW + band, yBottom);
  s.quadraticCurveTo(0, yBottom + 2 * (rise + band), -halfW - band, yBottom);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: false,
    curveSegments: 12,
  });
  geo.translate(0, 0, -depth / 2);
  const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) / TEX_METERS, uv.getY(i) / TEX_METERS);
  }
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}
