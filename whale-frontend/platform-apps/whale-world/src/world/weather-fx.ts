/**
 * 天气粒子：雨丝 / 雪花 / 落地水花（自 city.ts 抽出，纳入类型检查）。
 *
 * <p>天空色的数学在 climate.ts，这里只管「雨雪真的落下来」的视觉部分：
 * 粒子池的推进、落点水花的扩散。抽出后 {@link stepPrecipitation} 是纯函数
 * （只动 Float32Array，随机源可注入），可以用单测锁住落点回收与边界规则。</p>
 *
 * <p>贴图走 canvas 现画（雨丝用竖向渐变、雪用径向渐变、水花用径向渐变 + 细外环），
 * 全部只生成一次，由 {@link createWeatherFx} 内部持有并在 dispose 时释放。</p>
 */
import * as THREE from 'three';
import { terrainHeight } from './terrain';

/** 降水粒子池（纯数据，便于单测）。 */
export interface PrecipitationState {
  /** 顶点位置：每粒子 3 个分量 */
  pos: Float32Array;
  /** 每粒子的下落速度系数（0.6~1.4，让雨脚不齐） */
  vel: Float32Array;
  /** 水平撒布范围（米）与生成高度（米） */
  area: number;
  height: number;
  kind: 'rain' | 'snow';
}

/** 雨：快落 + 固定横向风；雪：慢落 + 正弦飘。 */
const RAIN = { fall: 62, drift: 2.5 };
const SNOW = { fall: 5.2, drift: 4.5 };

/** 落到相机高度以下 6 米即回收重撒（相机贴地时也不会看到"雨停在半空"）。 */
const FLOOR = -6;

/**
 * 推进一帧降水：下落、横飘、触底回收、右侧越界回卷。
 *
 * <p>只回卷 +x 一侧（与原始实现一致）：粒子池跟着相机平移，另一侧本来就在
 * 视野外，多一次判断没有收益。</p>
 *
 * @param elapsed 模拟时钟（秒），雪的飘动用它做相位
 * @param rand 随机源（单测注入定值）
 */
export function stepPrecipitation(
  state: PrecipitationState,
  dt: number,
  elapsed: number,
  rand: () => number = Math.random,
): void {
  const { pos, vel, area, height, kind } = state;
  const isRain = kind === 'rain';
  const fall = isRain ? RAIN.fall : SNOW.fall;
  const drift = isRain ? RAIN.drift : SNOW.drift;
  for (let i = 0; i < pos.length / 3; i++) {
    pos[i * 3 + 1] -= fall * vel[i] * dt;
    if (isRain) {
      pos[i * 3] += drift * dt;
    } else {
      pos[i * 3] += Math.sin(elapsed * 0.8 + i) * drift * dt;
      pos[i * 3 + 2] += Math.cos(elapsed * 0.6 + i * 0.7) * drift * dt;
    }
    if (pos[i * 3 + 1] < FLOOR) {
      pos[i * 3 + 1] = height;
      pos[i * 3] = (rand() - 0.5) * area;
      pos[i * 3 + 2] = (rand() - 0.5) * area;
    }
    if (pos[i * 3] > area / 2) pos[i * 3] -= area;
  }
}

/** 雨丝（竖条渐变）/ 雪花（柔边圆点）贴图。 */
function makeSprite(kind: 'rain' | 'snow'): THREE.Texture | null {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  if (kind === 'rain') {
    const grd = ctx.createLinearGradient(0, 0, 0, 64);
    grd.addColorStop(0, 'rgba(200,225,255,0)');
    grd.addColorStop(0.5, 'rgba(200,225,255,0.85)');
    grd.addColorStop(1, 'rgba(200,225,255,0.1)');
    ctx.fillStyle = grd;
    ctx.fillRect(13, 0, 6, 64);
  } else {
    const grd = ctx.createRadialGradient(16, 32, 0, 16, 32, 16);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.6, 'rgba(255,255,255,0.75)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.arc(16, 32, 16, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * 水花贴图：径向渐变 + 一圈细外环，一次生成所有水花共用。
 *
 * <p>为什么不用 RingGeometry：纯几何细环在浅色石板上既不「水」也不明显
 * （实机连改三版仍然像地面上的划痕）。渐变贴图自带柔边，中心亮、边缘散，
 * 才像雨点砸出来的那一圈；外环留给「扩散」一个可读的方向。</p>
 */
function makeSplashTexture(): THREE.Texture | null {
  const size = 96;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const c = size / 2;
  const grad = ctx.createRadialGradient(c, c, 2, c, c, c);
  grad.addColorStop(0, 'rgba(255,255,255,0.78)');
  grad.addColorStop(0.34, 'rgba(216,240,255,0.32)');
  grad.addColorStop(0.62, 'rgba(200,230,255,0.07)');
  grad.addColorStop(1, 'rgba(200,230,255,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(c, c, c, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.84)';
  ctx.lineWidth = size * 0.045;
  ctx.beginPath();
  ctx.arc(c, c, c * 0.76, 0, Math.PI * 2);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface Precipitation {
  state: PrecipitationState;
  pts: THREE.Points;
  mat: THREE.PointsMaterial;
  tex: THREE.Texture | null;
}

interface Splash {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  dur: number;
  fade: number;
}

/** 天气视觉探针（e2e 读它分辨「没画」还是「太淡」）。 */
export interface WeatherFxProbe {
  /** 活跃水花数 */
  active: number;
  /** 水花整组是否可见 */
  visible: boolean;
  /** 第一个活跃水花的落点/透明度/缩放 */
  sample: {
    x: number;
    y: number;
    z: number;
    op: number;
    scale: number;
    vis: boolean;
  } | null;
}

export interface WeatherFx {
  /**
   * 推进一帧：
   * @param wet 雨强 0..1
   * @param snowAmount 雪强 0..1
   */
  update(dt: number, wet: number, snowAmount: number, camera: THREE.Camera, elapsed: number): void;
  probe(): WeatherFxProbe;
  dispose(): void;
}

/** 雨点落地水花池大小：4200 颗粒子不可能每颗都真打在地面再算水花。 */
const SPLASH_COUNT = 24;

/**
 * 建天气视觉：两套粒子池（雨 4200 / 雪 3200）+ 24 个水花片。
 *
 * <p>水花用「玩家脚边随机落点」近似真实落点：人只会注意到近处溅起的那几圈，
 * 远处的雨丝本来在视野里就糊成一片。</p>
 */
export function createWeatherFx(scene: THREE.Scene): WeatherFx {
  const precipitation: Precipitation[] = [
    createPrecipitation(scene, 4200, 'rain', 130, 70),
    createPrecipitation(scene, 3200, 'snow', 170, 80),
  ];

  const splashTex = makeSplashTexture();
  // 1×1 的方片贴图，靠 scale 控制水花直径（0.5 → 1.9 米）
  const splashGeom = new THREE.PlaneGeometry(1, 1);
  const splashRoot = new THREE.Group();
  splashRoot.name = 'bww-weather-splash';
  splashRoot.visible = false;
  const splashes: Splash[] = [];
  for (let i = 0; i < SPLASH_COUNT; i += 1) {
    const mat = new THREE.MeshBasicMaterial({
      map: splashTex,
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      // 必须用普通混合：地面是浅色石板/草地，additive 叠上去几乎没有变化，
      // 实机看就是「雨下得挺大，地上什么都不溅」
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(splashGeom, mat);
    // 方片是竖着的，绕 x 转 90° 才平铺在地面
    mesh.rotation.x = -Math.PI / 2;
    mesh.visible = false;
    splashRoot.add(mesh);
    splashes.push({ mesh, mat, life: 0, dur: 1, fade: 0 });
  }
  scene.add(splashRoot);

  let splashTimer = 0;
  /** 取相机朝向用的临时向量（每帧只算一次，不新建对象） */
  const splashDir = new THREE.Vector3();

  function updateParticles(
    p: Precipitation,
    dt: number,
    camera: THREE.Camera,
    strength: number,
    elapsed: number,
  ) {
    p.mat.opacity = strength;
    if (strength < 0.01) {
      p.pts.visible = false;
      return;
    }
    p.pts.visible = true;
    p.pts.position.set(Math.round(camera.position.x), 0, Math.round(camera.position.z));
    stepPrecipitation(p.state, dt, elapsed);
    p.pts.geometry.getAttribute('position').needsUpdate = true;
  }

  /**
   * 水花推进与生成。
   *
   * @param amount 雨强 0..1；0 时整组隐藏（不隐藏的话每帧仍会遍历 24 个空对象）
   */
  function updateSplashes(dt: number, amount: number, camera: THREE.Camera): void {
    for (const s of splashes) {
      if (s.life <= 0) {
        continue;
      }
      s.life -= dt;
      const t = 1 - Math.max(0, s.life) / s.dur;
      // 从贴着地面的一小圈扩到近一米，同时淡出——像水花开的那一下
      const scale = 0.5 + t * 1.4;
      s.mesh.scale.set(scale, scale, 1);
      s.mat.opacity = (1 - t) * s.fade;
      if (s.life <= 0) {
        s.mesh.visible = false;
      }
    }
    if (amount < 0.05) {
      splashRoot.visible = false;
      return;
    }
    splashRoot.visible = true;
    splashTimer -= dt;
    if (splashTimer > 0) {
      return;
    }
    splashTimer = 0.05;
    const free = splashes.find((s) => s.life <= 0);
    if (!free) {
      return;
    }
    // 必须落在**相机前方**：早先按「相机周围一圈」生成，结果一半水花溅在背后，
    // 屏幕上看着像什么都没发生（探针里 11 个活跃水花，画面里一个都找不到）。
    camera.getWorldDirection(splashDir);
    const ahead = 5 + Math.random() * 18;
    const side = (Math.random() - 0.5) * 18;
    const x = camera.position.x + splashDir.x * ahead - splashDir.z * side;
    const z = camera.position.z + splashDir.z * ahead + splashDir.x * side;
    // 必须抬到路面之上：环形路 y=0.06、御道 y=0.07，早先放在 +0.03 会被石板整片盖住
    // （实机表现是「雨下得挺大，地上什么都不溅」，探针里却一直有十几个活跃水花）。
    free.mesh.position.set(x, terrainHeight(x, z) + 0.12, z);
    free.life = 0.5 + Math.random() * 0.4;
    free.dur = free.life;
    free.fade = amount;
    free.mesh.visible = true;
  }

  return {
    update(dt, wet, snowAmount, camera, elapsed) {
      updateParticles(precipitation[0], dt, camera, wet * 0.9, elapsed);
      updateParticles(precipitation[1], dt, camera, snowAmount * 0.95, elapsed);
      updateSplashes(dt, wet, camera);
    },
    probe() {
      const active = splashes.filter((s) => s.life > 0);
      const s = active[0];
      return {
        active: active.length,
        visible: splashRoot.visible,
        sample: s
          ? {
              x: Number(s.mesh.position.x.toFixed(1)),
              y: Number(s.mesh.position.y.toFixed(2)),
              z: Number(s.mesh.position.z.toFixed(1)),
              op: Number(s.mat.opacity.toFixed(2)),
              scale: Number(s.mesh.scale.x.toFixed(2)),
              vis: s.mesh.visible,
            }
          : null,
      };
    },
    dispose() {
      for (const p of precipitation) {
        scene.remove(p.pts);
        p.pts.geometry.dispose();
        p.mat.dispose();
        p.tex?.dispose();
      }
      splashRoot.removeFromParent();
      for (const s of splashes) {
        s.mat.dispose();
      }
      splashGeom.dispose();
      splashTex?.dispose();
    },
  };
}

/** 建一套粒子池（几何 + 材质 + 初始撒点），并挂到场景。 */
function createPrecipitation(
  scene: THREE.Scene,
  count: number,
  kind: 'rain' | 'snow',
  area: number,
  height: number,
): Precipitation {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  const vel = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * area;
    pos[i * 3 + 1] = Math.random() * height;
    pos[i * 3 + 2] = (Math.random() - 0.5) * area;
    vel[i] = 0.6 + Math.random() * 0.8;
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const tex = makeSprite(kind);
  const mat = new THREE.PointsMaterial({
    size: kind === 'rain' ? 1.1 : 0.55,
    map: tex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    sizeAttenuation: true,
    color: kind === 'rain' ? 0xbdd8f0 : 0xffffff,
  });
  const pts = new THREE.Points(geo, mat);
  pts.name = `bww-weather-particles-${kind}`;
  pts.frustumCulled = false;
  scene.add(pts);
  return { state: { pos, vel, area, height, kind }, pts, mat, tex };
}
