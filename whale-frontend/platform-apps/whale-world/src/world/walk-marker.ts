/**
 * 右键落点的「水波纹」标记（自 city.ts 抽出）。
 *
 * <p>早先是「厚环 + 一道淡光柱」：光柱在草地上像根柱子戳在那儿，俯视时又把
 * 落点盖住，夜里尤其扎眼。现在整块换成一汪水：中心一块亮斑告诉眼睛"就这儿"，
 * 贴着中心一圈驻水缓慢呼吸，外面三层涟漪按 1/3 相位错开往外扩，越远越薄越淡。</p>
 *
 * <p>全部在一个片元着色器里算（一个平面、一次 draw call）：环的粗细随半径变化，
 * 用几层 RingGeometry 缩放是做不出来的——缩放会让环宽跟着比例一起变。
 * 尺寸 4.6 米是实机截图调的：太小在草地上认不出，太大盖住半个院子。</p>
 */
import * as THREE from 'three';

/** 波纹盘直径（米）。uv 半径归一到 1，shader 里的所有阈值都按这个比例写 */
export const MARKER_DIAMETER = 4.6;

/**
 * 三层涟漪：扩散速度略有差异（0.42 / 0.36 / 0.30）。
 *
 * <p>三层同速、只错相位的话，环距永远等宽，看着像靶盘；速度差一点点，
 * 环距就会慢慢拉开、追上，才像水面上几道互不相干的波。</p>
 */
const RIPPLE_SPEEDS = [0.42, 0.36, 0.3];

/** 相位错开，起点均匀铺开，与速度表写在一起，改层数不用两头对 */
const RIPPLE_BANDS = RIPPLE_SPEEDS.map(
  (speed, i) =>
    `  ripples += rippleBand(r, fract(uTime * ${speed.toFixed(2)} + ${(i / RIPPLE_SPEEDS.length).toFixed(4)}));`,
).join('\n');

const VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

/**
 * 水面着色。
 *
 * <p>r 是归一化半径（0 中心 / 1 边缘）。三层涟漪的波前由 `fract(uTime * speed + 起点)`
 * 给出，波宽从 0.075 收到 0.020、透明度按 (1-phase)^1.6 掉——这正是水面涟漪
 * "越扩越平"的样子，纯线性淡出会显得像一圈圈硬描边。</p>
 *
 * <p>用普通 alpha 混合而不是加法光：城里的地面是浅色石板与雪，加法光加上去就
 * 只剩一片白，远看等于没有。参考的水面是"把地面染青再压一层高光"，所以
 * 主体是 normal blending 的水膜，靠颜色与 alpha 覆盖地面。</p>
 */
const FRAG = /* glsl */ `
uniform float uTime;
uniform float uFade;
uniform vec3 uShallow;
uniform vec3 uDeep;
varying vec2 vUv;

float rippleBand(float r, float phase) {
  float rad = mix(0.16, 1.02, phase);
  // 高斯环而不是两段 smoothstep：水波的波峰是软的，硬边界会变成一圈圈描边。
  // 但也不能太宽——宽到 0.15 时三层糊成一团，看不出"几道波"。
  float wid = mix(0.075, 0.020, phase);
  float d = (r - rad) / wid;
  return exp(-d * d) * pow(1.0 - phase, 1.6);
}

void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  if (r > 1.0) discard;

  // 水膜：整盘一层薄薄的水色，从中心一路淡到边。只靠环线在浅色地面上压不住
  float film = 1.0 - smoothstep(0.15, 1.0, r);

  // 中心亮斑：只有落点那一小块，不能大——大了就成白饼，把下面的砖盖死
  float core = smoothstep(0.11, 0.0, r);

  // 驻水圈：贴着中心的一圈亮环，缓慢呼吸，给"水面刚被点了一下"的稳定锚点
  float breathe = 0.5 + 0.5 * sin(uTime * 2.1);
  float ringR = 0.27 + breathe * 0.014;
  float ringW = 0.035;
  float seat = smoothstep(ringR - ringW, ringR, r) * (1.0 - smoothstep(ringR, ringR + ringW, r));

  // 三层外扩涟漪
  float ripples = 0.0;
${RIPPLE_BANDS}

  // 细密同心水纹：只铺在中段，给水面一点流动感；用两段 smoothstep 夹出带状区域
  float grain = 0.5 + 0.5 * sin(r * 30.0 - uTime * 1.7);
  grain *= smoothstep(0.10, 0.30, r) * (1.0 - smoothstep(0.62, 0.98, r)) * 0.06;

  // 水边：涟漪扩到边缘会撞上圆盘裁切圈，给一道细亮边收口（r→1 处归零，不留硬切边）
  float rim = smoothstep(0.90, 0.955, r) * (1.0 - smoothstep(0.955, 1.0, r));

  float aBase = film * 0.10 + core * 0.45 + seat * 0.80 + ripples * 0.60 + grain;
  float a = clamp(aBase + rim * 0.34, 0.0, 0.80) * uFade;

  // 波峰所在处更白，波谷处只剩青绿——参考的水面正是"青绿水膜 + 白亮波峰"，
  // 若整盘都用同一支青绿，外圈就只是一团雾，看不出环
  float crest = clamp(seat + ripples + rim, 0.0, 1.0);
  vec3 col = mix(uDeep, uShallow, crest * 0.85);
  col = mix(col, uShallow, core);
  gl_FragColor = vec4(col, a);
}
`;

export interface WalkMarkerState {
  visible: boolean;
  x: number;
  z: number;
  fade: number;
  /** 实际推给着色器的透明度（与 fade 同值，保留旧字段名给已有断言） */
  opacity: number;
}

export interface WalkMarker {
  /** 挂到场景里的根节点（位置由 show 决定） */
  readonly root: THREE.Group;
  /** 落点定位：y 由调用方按地形给，这里只管摆 */
  show(x: number, y: number, z: number): void;
  /**
   * 每帧推进：`active` = 现在有目的地（自动行走中），否则淡出。
   *
   * <p>淡入淡出放在这里而不是调用方：`city.ts` 带 @ts-nocheck，状态机留在那儿
   * 改坏了类型检查也看不出来；这里的 fade 曲线有单测。</p>
   */
  update(dt: number, time: number, active: boolean): void;
  /** 调试/截图：把波纹钉在场上不随抵达淡出（`__bwwMarkerShow` 用） */
  hold(on: boolean): void;
  /** 探针快照（e2e 断言"点了有回执、到了就消失"） */
  state(): WalkMarkerState;
}

/**
 * 造一片水波纹标记。
 *
 * <p>平面贴地、普通 alpha 混合、不写深度：水膜是半透明的，写深度会把后面的
 * 草和砖"挖空"；但 depthTest 保持开着，墙后看不见才正常。</p>
 */
export function createWalkMarker(): WalkMarker {
  const root = new THREE.Group();
  /* 归因表要认得出「这一片水波纹是寻路落点」，不是某个漏了名字的匿名组 */
  root.name = 'bww-walk-marker';
  root.visible = false;

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uFade: { value: 0 },
      uShallow: { value: new THREE.Color(0xe6fff7) },
      uDeep: { value: new THREE.Color(0x35d9c2) },
    },
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: true,
    depthWrite: false,
    /* 水膜跟路面几乎共面（御道 / 环路都在 y≈0.06~0.07），只靠抬高几厘米在远机位
       一定会 z-fighting：深度精度按 1/z 分布，20 米外两厘米就是同一层。
       polygon offset 把这片水膜的深度值整体往相机拉一点，配合外面的抬升才稳。 */
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -4,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
  });

  const plane = new THREE.Mesh(new THREE.PlaneGeometry(MARKER_DIAMETER, MARKER_DIAMETER), material);
  plane.rotation.x = -Math.PI / 2;
  plane.frustumCulled = false;
  plane.renderOrder = 3;
  root.add(plane);

  /** 透明度：出发淡入，抵达/取消淡出 */
  let fade = 0;
  let pinned = false;

  return {
    root,
    show(x: number, y: number, z: number) {
      root.position.set(x, y, z);
      root.visible = true;
      fade = 0.001;
      // 首帧就把 uniform 推下去，否则会先闪一帧上一轮留下的透明度
      material.uniforms.uFade.value = fade;
    },
    update(dt: number, time: number, active: boolean) {
      if (!root.visible) {
        return;
      }
      const target = active || pinned ? 1 : 0;
      fade += (target - fade) * Math.min(1, dt * 6);
      if (target === 0 && fade < 0.02) {
        root.visible = false;
        return;
      }
      material.uniforms.uTime.value = time;
      material.uniforms.uFade.value = fade;
    },
    hold(on: boolean) {
      pinned = on;
    },
    state() {
      return {
        visible: root.visible,
        x: Number(root.position.x.toFixed(2)),
        z: Number(root.position.z.toFixed(2)),
        fade: Number(fade.toFixed(2)),
        opacity: Number((material.uniforms.uFade.value as number).toFixed(2)),
      };
    },
  };
}
