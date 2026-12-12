/**
 * 水系（Phase 5.2 第十片之一，自 city.ts 抽出，纳入类型检查）。
 *
 * <p>城池的水是「沿河道中线铺出来的条带」，不是一块水平面：北江有江湾，三条
 * 支流走向各异，整块水面会在河道外留下大片看得见的干河床。所以这里只提供
 * {@link riverRibbonGeometry}——把中线按切向法线左右各展开半个河宽，逐段连成
 * 三角带；水面高度恒定，河槽由地形切出来盖住条带边缘。</p>
 *
 * <p>两个片元档共用一个顶点着色器：low（SwiftShader 软渲染 e2e）走简化版，
 * 只做菲涅尔 + 两道正弦波纹；mid/high 走富版，值噪声三层波场 → 解析法线 →
 * 太阳碎金 + 三处涟漪环带。批2 的教训：软渲染下任何 GPU 加法都要单独验。</p>
 */

import * as THREE from 'three';
import { NORTH_RIVER, TRIBS } from './terrain';

/** 主河半宽（米）：与河谷切槽口 smooth(d, 8, 34) 对齐，水面边缘被地形盖住 */
const RIVER_HALF_WIDTH = 34;
/** 支流半宽（米）：与支流槽口 smooth(d, 4, 14) 对齐，同上防干滩 */
const TRIB_HALF_WIDTH = 14;
/** 水面高度（米）：主河与支流同高，汇口才没有台阶 */
const WATER_Y = -4.4;

const SEGMENTS_MAIN = 90;
const SEGMENTS_TRIB = 60;

export type WaterQuality = 'low' | 'mid' | 'high';

export interface WaterBox {
  /** 当前播放时间（秒）：波纹相位由它推进 */
  uTime: { value: number };
  uDeep: { value: THREE.Color };
  uShallow: { value: THREE.Color };
  uSky: { value: THREE.Color };
  uSunDir: { value: THREE.Vector3 };
  uSunColor: { value: THREE.Color };
  uSunIntensity: { value: number };
}

export interface CityWaterOptions {
  scene: THREE.Scene;
  /** low 档用简化片元（软渲染 e2e 跑不动富版） */
  quality: WaterQuality;
}

export interface CityWaterHandle {
  /** 每帧推进相位 */
  tick: (time: number) => void;
  /** 水面反射天光：与天空地平线同源，否则水面和天永远差一档色 */
  setHorizon: (color: THREE.Color) => void;
  /** 太阳碎金 / 月路：方向、颜色、强度都取自 envState，与天空同源 */
  setSun: (dir: THREE.Vector3, color: THREE.Color, intensity: number) => void;
  /** 探针 / 单测用 */
  uniforms: WaterBox;
}

/**
 * 沿河道中线生成水面条带。
 *
 * <p>{@code centerAt(t)} 给中线点；法线取相邻两点的切向旋转 90°，左右各展开
 * {@code halfWidth}。两端各取 {@code max/min} 夹住采样点，端点法线不会退化成 0
 * （除以长度为 0 会让整条带崩成 NaN，水面直接消失且不报错）。</p>
 */
export function riverRibbonGeometry(
  centerAt: (t: number) => { x: number; z: number },
  t0: number,
  t1: number,
  halfWidth: number,
  y: number,
  steps = SEGMENTS_MAIN,
): THREE.BufferGeometry {
  const posArr: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = t0 + ((t1 - t0) * i) / steps;
    const c = centerAt(t);
    const a = centerAt(Math.max(t0, t - 1));
    const b = centerAt(Math.min(t1, t + 1));
    let nx = -(b.z - a.z);
    let nz = b.x - a.x;
    const len = Math.hypot(nx, nz) || 1;
    nx /= len;
    nz /= len;
    posArr.push(c.x - nx * halfWidth, y, c.z - nz * halfWidth);
    posArr.push(c.x + nx * halfWidth, y, c.z + nz * halfWidth);
    if (i < steps) {
      const k = i * 2;
      idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

const WATER_VERT = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vW;
  void main() {
    vUv = uv;
    vec3 p = position;
    float w = sin(p.x * 0.12 + uTime * 1.1) * 0.32
            + sin(p.y * 0.17 - uTime * 0.8) * 0.26
            + sin((p.x + p.y) * 0.06 + uTime * 0.5) * 0.4;
    p.z += w;
    vN = normalize(normalMatrix * vec3(0.0, 0.0, 1.0));
    vec4 wp = modelMatrix * vec4(p, 1.0);
    vW = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

/* low 档简化片元 = 移植前原样。批2 教训：SwiftShader 软渲染下一切 GPU 加法
 * 都要单独验——噪声法线（4 次采样×3 层）+ 涟漪循环是数倍 ALU，e2e 跑不动。 */
const WATER_FRAG_SIMPLE = /* glsl */ `
  uniform float uTime;
  uniform vec3 uDeep;
  uniform vec3 uShallow;
  uniform vec3 uSky;
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vW;
  void main() {
    vec3 viewDir = normalize(cameraPosition - vW);
    float fres = pow(1.0 - clamp(dot(vec3(0.0, 1.0, 0.0), viewDir), 0.0, 1.0), 2.5);
    float ripple = sin(vW.x * 1.7 + uTime * 2.0) * 0.5 + 0.5;
    ripple *= sin(vW.z * 2.1 - uTime * 1.6) * 0.5 + 0.5;
    vec3 col = mix(uDeep, uShallow, fres * 0.85);
    col = mix(col, uSky, fres * 0.45);
    col += vec3(0.85, 0.93, 1.0) * pow(ripple, 8.0) * 0.35;
    float alpha = mix(0.72, 0.94, fres);
    gl_FragColor = vec4(col, alpha);
  }
`;

/* rich 片元（mid/high）：自 showcase water.ts 移植裁剪——保留「值噪声三层波场
 * → 解析法线 + 太阳碎金 + 涟漪环带」三件套；env 探针/灯影/河床剖面不搬
 * （蓝鲸城水面是半透明条带、无码头灯组、无探针预算）。
 * 值噪声而不是正弦叠加：三条相近频率的正弦必然拍出周期编织纹（像木地板）。 */
const WATER_FRAG_RICH = /* glsl */ `
  uniform float uTime;
  uniform vec3 uDeep;
  uniform vec3 uShallow;
  uniform vec3 uSky;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform float uSunIntensity;
  uniform vec3 uRipples[3];
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vW;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  /* 值噪声（双线性 + 三次平滑） */
  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  /* 波纹高度场：x 压缩、z 拉长——反射高光是顺河向的碎金，不是满屏方格 */
  float surface(vec2 p, float t) {
    vec2 q = vec2(p.x * 1.10, p.y * 0.30);
    float n = vnoise(q * 1.20 + vec2(t * 0.10, t * 0.34));
    n += vnoise(q * 2.70 - vec2(t * 0.16, -t * 0.52)) * 0.52;
    n += vnoise(q * 6.10 + vec2(-t * 0.28, t * 0.74)) * 0.26;
    return n / 1.78;
  }

  void main() {
    vec3 viewDir = normalize(cameraPosition - vW);
    vec2 p = vW.xz;
    float dist = length(cameraPosition - vW);

    /* 远处必须衰减法线扰动：不衰减则 150m 外每个像素都在噪声格子间跳，
     * 远水面变成一片闪烁白噪点（showcase 实测的"碎冰"）。 */
    float atten = 1.0 / (1.0 + dist * 0.09 + dist * dist * 0.0008);

    float e = 0.42;
    float dhdx = (surface(p + vec2(e, 0.0), uTime) - surface(p - vec2(e, 0.0), uTime)) / (2.0 * e);
    float dhdz = (surface(p + vec2(0.0, e), uTime) - surface(p - vec2(0.0, e), uTime)) / (2.0 * e);

    /* 涟漪扩散：三处固定源各自生一个向外跑的高斯环带。叠加进法线扰动
     * 而不是单独打亮——环带改反射/碎金的方向，才像"水在动"而不是
     * "屏幕上画了个圈"。幅度出生最强、随半径二次衰减（能量摊薄）。 */
    for (int i = 0; i < 3; i++) {
      vec2 rc = uRipples[i].xy;
      vec2 dv = p - rc;
      float d = length(dv);
      if (d > 3.6 || d < 1e-3) continue;
      float life = fract(uTime / 7.5 + uRipples[i].z);
      float r = 0.35 + life * 2.9;
      float sig = 0.30;
      float band = exp(-pow((d - r) / sig, 2.0));
      float amp = (1.0 - life) * (1.0 - life) * 0.24;
      float g = band * (-2.0 * (d - r) / (sig * sig)) * amp;
      dhdx += (dv.x / d) * g;
      dhdz += (dv.y / d) * g;
    }

    float fres = pow(1.0 - clamp(dot(vec3(0.0, 1.0, 0.0), viewDir), 0.0, 1.0), 2.5);
    vec3 col = mix(uDeep, uShallow, fres * 0.85);
    col = mix(col, uSky, fres * 0.45);

    /* 太阳碎金：宽反光打底 + 高次碎金。全强度法线管碎金，夜里 uSunIntensity
     * 0.15 + 月色（与天空 moonK 同判据），白天日路自动变淡蓝月路。 */
    vec3 N = normalize(vec3(-dhdx * 1.55 * atten, 1.0, -dhdz * 1.55 * atten));
    vec3 L = normalize(uSunDir);
    vec3 H = normalize(viewDir + L);
    float nh = max(dot(N, H), 0.0);
    /* 仰角补偿：月路亮度随掠射角变化，低仰角按比例收（showcase S32） */
    float elevK = mix(0.55, 1.0, smoothstep(0.08, 0.45, uSunDir.y));
    col += uSunColor * pow(nh, 26.0) * 0.045 * uSunIntensity;
    col += uSunColor * pow(nh, 420.0) * 3.2 * uSunIntensity * atten * elevK;

    float alpha = mix(0.72, 0.94, fres);
    gl_FragColor = vec4(col, alpha);
  }
`;

/**
 * 建整套水系：北江主河 + 三条北向支流，全部共用一份 ShaderMaterial。
 *
 * @returns 相位推进与天光/日照同步句柄（stone/沙岸等仍由调用方建）
 */
export function createCityWater(options: CityWaterOptions): CityWaterHandle {
  const uniforms: WaterBox = {
    uTime: { value: 0 },
    uDeep: { value: new THREE.Color(0x123a4a) },
    uShallow: { value: new THREE.Color(0x3f7c8c) },
    uSky: { value: new THREE.Color(0x9fd6f0) },
    /* 批3：太阳碎金与涟漪源（rich 档用；simple 档不采这些 uniform，无开销） */
    uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uSunColor: { value: new THREE.Color(0xfff2d0) },
    uSunIntensity: { value: 1 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms: {
      ...uniforms,
      /** 涟漪源（showcase S32 同款）：北江江湾顶点 / 清溪汇口 / 玉溪中游，
       *  z = 周期相位（0~1 错开，三处不同时起环）。 */
      uRipples: {
        value: [
          new THREE.Vector3(130, -151, 0.0),
          new THREE.Vector3(150, -155, 0.37),
          new THREE.Vector3(-178, -100, 0.71),
        ],
      },
    },
    transparent: true,
    vertexShader: WATER_VERT,
    fragmentShader: options.quality === 'low' ? WATER_FRAG_SIMPLE : WATER_FRAG_RICH,
  });
  material.side = THREE.DoubleSide; // 条带按河道走向生成，面朝向不固定

  const ribbon = (
    centerAt: (t: number) => { x: number; z: number },
    t0: number,
    t1: number,
    halfWidth: number,
    steps: number,
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(
      riverRibbonGeometry(centerAt, t0, t1, halfWidth, WATER_Y, steps),
      material,
    );
    /* 命名是殿内剔除的契约（city-render-scope.ts）：主河与支流都是城市侧水面 */
    mesh.name = 'city-water';
    mesh.renderOrder = 1;
    return mesh;
  };

  // 主河·北江（东西向，含江湾段；槽深 13，水面 -4.4 与原河一致）。
  // 半宽 34 与河谷切槽口对齐：水沿延伸到槽口外被地形盖住，水线自然落在槽深 =
  // 水面处；半宽 24 时 d∈[24,34] 有一条宽达 10m 的干河床滩地（批3 评审发现）。
  options.scene.add(
    ribbon((t) => ({ x: t, z: NORTH_RIVER(t) }), -380, 380, RIVER_HALF_WIDTH, SEGMENTS_MAIN),
  );
  // 支流（南 → 北汇入北江；水面与主河同高避免汇口台阶，上游没入南岭山体；
  // 半宽 14 与支流槽口对齐，同上防干滩）
  for (const t of TRIBS) {
    options.scene.add(
      ribbon((s) => ({ x: t.x(s), z: s }), t.joinZ - 22, 300, TRIB_HALF_WIDTH, SEGMENTS_TRIB),
    );
  }

  return {
    uniforms,
    tick: (time) => {
      uniforms.uTime.value = time;
    },
    setHorizon: (color) => {
      uniforms.uSky.value.copy(color);
    },
    setSun: (dir, color, intensity) => {
      uniforms.uSunDir.value.copy(dir);
      uniforms.uSunColor.value.copy(color);
      uniforms.uSunIntensity.value = intensity;
    },
  };
}
