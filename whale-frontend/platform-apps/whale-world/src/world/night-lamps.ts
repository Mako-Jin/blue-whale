/**
 * 夜间路灯：落位表 + 地面光池（Phase「夜景补光」）。
 *
 * <p>原先只有中轴御道两侧有灯柱（16m 一根），而且灯本身不发光——灯笼是
 * MeshBasicMaterial 自亮 + 一个半透明溢光球，bloom 之后只有一颗红球，地面
 * 还是黑的。夜里在环城路/东西向街道走，实测画面平均亮度 3.7/255，基本全黑。</p>
 *
 * <p>这里回答两件事：</p>
 * <ol>
 *   <li>{@link collectLampSlots}：灯柱摆哪儿——必填的是「路」，不是「建筑」。
 *       中轴 + 东西御道 + 环城路 12 坊巷 + 皇城广场外圈；跨城墙/坊台基的位置一律跳过。</li>
 *   <li>{@link createLampPools}：灯脚下的暖色光池。真点光源一盏一 DC、集显扛不住
 *       四十多盏，所以用一层加法混合的径向渐变片「染色」，1 个 draw call 全包。</li>
 * </ol>
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** 同一条街上灯柱间距（米）。16 米是实机调的：再密就成链子，再疏两灯之间仍是黑的 */
export const LAMP_GAP = 16;

/** 灯柱离道路中线的距离（米）：御道路面半宽 6.5，再让出 1 米给灯座 */
export const LAMP_OFFSET = 7.4;

/** 灯笼中心高度（米），与 lamp.glb 的建模口径一致 */
export const LAMP_HEIGHT = 4.85;

/** 光池半径（米）：直径 8 与 16m 灯距相配，相邻两盏的光晕能在中点接上 */
export const POOL_RADIUS = 4.0;

/** 只读的城池尺度（避免这里 import 整个 layout 把测试拖进 JSON） */
export interface LampGeometry {
  outerWall: number;
  innerWall: number;
  ringRoadRadius: number;
  royalWall: number;
}

/** 一个灯位：世界坐标 + 朝向（灯柱当前是回转体，朝向留给以后的挑臂） */
export interface LampSlot {
  x: number;
  z: number;
  yaw: number;
}

/** 路面外沿留白：城墙内侧 6 米内不放，免得灯柱插进城墙/门楼 */
const WALL_CLEAR = 6;

/** 城墙带半宽：灯柱不得插进城墙里（墙厚 + 一点余量） */
const WALL_BAND = 10;

/** 皇城广场外圈半径：皇城墙 30 + 一圈环路，灯落在环路中线附近 */
const PLAZA_RING = 10;

/**
 * 算灯位表（纯函数，有单测）。
 *
 * <p>跳过规则与城建布局绑死：御道要避开皇城墙内（ROYAL_CLEAR）与内城墙带，
 * 否则灯柱会插在墙里、或站在皇城广场中央挡视线。</p>
 */
export function collectLampSlots(g: LampGeometry): LampSlot[] {
  const slots: LampSlot[] = [];
  const seen = new Set<string>();
  const push = (x: number, z: number, yaw: number): void => {
    // 两位小数去重：环城与御道在路口会给出同一个点
    const key = `${x.toFixed(1)},${z.toFixed(1)}`;
    if (seen.has(key)) return;
    seen.add(key);
    slots.push({ x, z, yaw });
  };

  const edge = g.outerWall - WALL_CLEAR;
  const royalClear = g.royalWall + 4;
  const innerLo = g.innerWall - WALL_BAND;
  const innerHi = g.innerWall + WALL_BAND;

  /** 同一条轴线上的灯：沿 dir 走，横坐标固定 */
  const alongAxis = (horizontal: boolean): void => {
    const count = Math.floor((edge * 2) / LAMP_GAP) + 1;
    for (let i = 0; i < count; i += 1) {
      const t = edge - i * LAMP_GAP;
      if (Math.abs(t) < royalClear) continue; // 皇城内不放（广场另有外圈灯）
      if (Math.abs(t) > innerLo && Math.abs(t) < innerHi) continue; // 内城墙带
      for (const s of [-1, 1]) {
        const x = horizontal ? t : s * LAMP_OFFSET;
        const z = horizontal ? s * LAMP_OFFSET : t;
        push(x, z, horizontal ? Math.PI / 2 : 0);
      }
    }
  };

  alongAxis(false); // 南北中轴
  alongAxis(true); // 东西御道

  /* 环城路：十二坊按 30° 一格落在 r=76，坊与坊之间约 21 米空档。
     灯摆在「坊间中点」——30° 的整数倍正好是空档中心，也不会插进坊台基。
     正方位（0/90/180/270）跳过：那里是四条御道与环路的交叉口，御道灯已经在
     两侧了；而且出生点正后方 10 米就是 (0,76)，第三人称机位一进场就贴在灯球上。 */
  for (let k = 0; k < 12; k += 1) {
    /* 每个坊间空档放两盏（±8°）：只放中心那一盏的话环路上 60 米才有一盏，
       两盏之间仍是黑的；±8° 距坊墙还有 4° 余量（坊占 ±3.6°）。 */
    for (const off of [-8, 8]) {
      const a = ((k * 30 + off) * Math.PI) / 180;
      push(
        Math.cos(a) * g.ringRoadRadius,
        Math.sin(a) * g.ringRoadRadius,
        a + Math.PI / 2, // 灯身朝切线，视觉上顺着环路排开
      );
    }
  }

  /* 皇城广场外圈：四个对角，正方位留给御道与城门楼 */
  for (let k = 0; k < 4; k += 1) {
    const a = Math.PI / 4 + (k * Math.PI) / 2;
    const r = g.royalWall + PLAZA_RING;
    push(Math.cos(a) * r, Math.sin(a) * r, a + Math.PI / 2);
  }

  return slots;
}

export interface LampPools {
  /** 挂到场景里的根节点 */
  readonly root: THREE.Object3D;
  /** 亮度 0..1（跟 lanternOn 同步：白天完全熄灭） */
  setStrength(value: number): void;
  dispose(): void;
}

const POOL_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  /* InstancedMesh 的位移在 instanceMatrix 里，自定义顶点着色器必须自己乘：
     不乘的话 48 个实例全叠在原点，画面上"一个光池都没有"（实机踩过）。 */
  vec4 mv = vec4(position, 1.0);
  #ifdef USE_INSTANCING
    mv = instanceMatrix * mv;
  #endif
  gl_Position = projectionMatrix * modelViewMatrix * mv;
}
`;

/**
 * 光池着色：中心亮、边缘归零，平方衰减做出「灯光落在石板上」的柔和边界。
 *
 * <p>加法混合 + 低 alpha：加法对浅色地面容易过曝，所以 alpha 上限压在 0.62，
 * 靠平方衰减把外圈交给地面本色，只在灯脚下明显提亮。</p>
 */
const POOL_FRAG = /* glsl */ `
uniform float uStrength;
uniform vec3 uColor;
varying vec2 vUv;

void main() {
  float r = length(vUv * 2.0 - 1.0);
  if (r > 1.0) discard;
  float k = 1.0 - r;
  float a = k * k * uStrength * 0.62;
  gl_FragColor = vec4(uColor, a);
}
`;

/* 灯晕：面向相机的公告板。
   原先用一颗半径 1.15 的实心溢光球，近距离看就是一张硬边红圆片（贴脸截图里
   最明显的就是屏幕边上那半张橙盘），远处则是一排悬空的圆圈。改成公告板 +
   三次方衰减：圆心在视空间铺开，任何角度都是柔边光晕。 */
const HALO_VERT = /* glsl */ `
uniform float uSize;
varying vec2 vUv;
void main() {
  vUv = uv;
  /* 实例的位移只取 translated 部分（灯笼中心已写进实例矩阵），
     在模型空间先落到圆心，再进视空间铺开——否则公告板会被拉成斜的。 */
  vec4 center = vec4(0.0, 0.0, 0.0, 1.0);
  #ifdef USE_INSTANCING
    center = instanceMatrix * center;
  #endif
  vec4 mv = modelViewMatrix * center;
  mv.xy += position.xy * uSize;
  /* 往镜头方向前移 0.35m：光晕是空气里的散射，本该压在柱身/托板前面。
     照原位画会被自己的柱子切出一道黑缝（实测就是这样）。 */
  mv.z += 0.35;
  gl_Position = projectionMatrix * mv;
}
`;

const HALO_FRAG = /* glsl */ `
uniform float uStrength;
uniform vec3 uColor;
varying vec2 vUv;
void main() {
  float r = length(vUv * 2.0 - 1.0);
  if (r > 1.0) discard;
  float k = 1.0 - r;
  gl_FragColor = vec4(uColor, k * k * k * uStrength * 0.55);
}
`;

/** 灯晕直径（米）：灯笼纸罩宽 0.6，光晕铺到 2.2 才有「纸后面透着光」的味道 */
const HALO_SIZE = 2.2;

/**
 * 造一片地面光池（一个 InstancedMesh、一次 draw call）。
 *
 * <p>抬 10cm 并挂 polygon offset：路面在 y=0.06~0.07，贴地画会与路面 z-fighting
 * （同一课在右键水波纹上踩过）。</p>
 */
export function createLampPools(slots: readonly LampSlot[], radius = POOL_RADIUS): LampPools {
  const root = new THREE.Group();
  const geo = new THREE.PlaneGeometry(radius * 2, radius * 2);
  geo.rotateX(-Math.PI / 2);

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uStrength: { value: 0 },
      uColor: { value: new THREE.Color(0xffb070) },
    },
    vertexShader: POOL_VERT,
    fragmentShader: POOL_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -4,
  });

  const mesh = new THREE.InstancedMesh(geo, material, Math.max(1, slots.length));
  mesh.name = 'prop-lamp-pools';
  mesh.count = slots.length;
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;

  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s3 = new THREE.Vector3(1, 1, 1);
  const v3 = new THREE.Vector3();
  slots.forEach((slot, i) => {
    q.identity();
    v3.set(slot.x, 0.1, slot.z);
    m4.compose(v3, q, s3);
    mesh.setMatrixAt(i, m4);
  });
  mesh.instanceMatrix.needsUpdate = true;
  root.add(mesh);

  return {
    root,
    setStrength(value: number) {
      material.uniforms.uStrength.value = Math.max(0, Math.min(1, value));
      root.visible = value > 0.01;
    },
    dispose() {
      geo.dispose();
      material.dispose();
      mesh.dispose();
    },
  };
}

/** 灯场构建参数（材质与资产基址由场景侧给，模块不 import 材质工厂） */
export interface LampFieldDeps {
  geo: LampGeometry;
  /** 石座材质（matStone） */
  stone: THREE.Material;
  /** 木件材质（matWood）：柱身/柱箍/托板/帽/流苏 */
  wood: THREE.Material;
  /** 灯笼纸罩材质（matLantern）：昼夜变色就改这一份 */
  paper: THREE.Material;
  /** low 档不换 GLB，用程序化兜底几何 */
  useModel: boolean;
  /** 模型基址（MODEL_BASE）：真实路径是 `${modelBase}/lamp.glb` */
  modelBase: string;
}

export interface LampField {
  /** 挂到场景里的根节点（灯柱四件 + 光池） */
  readonly root: THREE.Group;
  /** 光池亮度：跟 lanternOn 同步 */
  setNight(amount: number): void;
  dispose(): void;
}

/**
 * 造整片灯场：落位 → 四个 InstancedMesh（石座/木件/纸罩/溢光）→ 地面光池 →
 * 异步把 GLB 几何换进前三件。
 *
 * <p>全部固定在「柱底原点」这一套矩阵上：lamp.glb 的建模原点就在柱底，
 * 灯笼中心在 {@link LAMP_HEIGHT}，所以三个材质可以共用同一批实例矩阵。</p>
 */
export function createLampField(deps: LampFieldDeps): LampField {
  const slots = collectLampSlots(deps.geo);
  const root = new THREE.Group();
  root.name = 'bww-lamps';
  const pools = createLampPools(slots);
  root.add(pools.root);

  const count = Math.max(1, slots.length);
  /* 兜底几何：GLB 没下来（low 档 / 404）时至少还是「一根杆 + 一颗灯」 */
  const stoneGeo = new THREE.CylinderGeometry(0.36, 0.38, 0.34, 8);
  stoneGeo.translate(0, 0.17, 0);
  const woodGeo = new THREE.CylinderGeometry(0.1, 0.15, 4.05, 8);
  woodGeo.translate(0, 0.34 + 2.025, 0);
  const paperGeo = new THREE.SphereGeometry(0.38, 12, 10);
  paperGeo.scale(1, 1.28, 1);
  paperGeo.translate(0, LAMP_HEIGHT, 0);
  const glowGeo = new THREE.PlaneGeometry(1, 1);
  const glowMat = new THREE.ShaderMaterial({
    uniforms: {
      uStrength: { value: 0 },
      uSize: { value: HALO_SIZE },
      uColor: { value: new THREE.Color(0xffb070) },
    },
    vertexShader: HALO_VERT,
    fragmentShader: HALO_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const stones = new THREE.InstancedMesh(stoneGeo, deps.stone, count);
  const woods = new THREE.InstancedMesh(woodGeo, deps.wood, count);
  const papers = new THREE.InstancedMesh(paperGeo, deps.paper, count);
  const glows = new THREE.InstancedMesh(glowGeo, glowMat, count);
  stones.name = 'prop-lamp-stone';
  woods.name = 'prop-lamp-wood';
  papers.name = 'prop-lamp-paper';
  glows.name = 'lamp-halos';
  const meshes = [stones, woods, papers];
  for (const m of [...meshes, glows]) {
    m.count = slots.length;
    /* 实例散布全城：单实例包围球算不准，直接关剔除（四个 mesh，省不了 DC） */
    m.frustumCulled = false;
  }
  glows.renderOrder = 3;
  woods.castShadow = true;
  stones.receiveShadow = true;

  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s3 = new THREE.Vector3(1, 1, 1);
  const v3 = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  slots.forEach((slot, i) => {
    q.setFromAxisAngle(up, slot.yaw);
    v3.set(slot.x, 0, slot.z);
    m4.compose(v3, q, s3);
    for (const m of meshes) m.setMatrixAt(i, m4);
    /* 灯晕的圆心在灯笼中心：公告板顶点着色器只取实例的位移这一块 */
    v3.set(slot.x, LAMP_HEIGHT, slot.z);
    m4.compose(v3, q, s3);
    glows.setMatrixAt(i, m4);
  });
  for (const m of [...meshes, glows]) m.instanceMatrix.needsUpdate = true;
  root.add(...meshes, glows);

  /* GLB 换装：按材质名把几何拆成石座/木件/纸罩三份，分别换进对应的 InstancedMesh。
     材质仍是共享的那三份，昼夜变色、季候染色这些「按材质改」的逻辑自动生效。 */
  if (deps.useModel) {
    new GLTFLoader().load(
      `${deps.modelBase}/lamp.glb`,
      (gltf) => {
        const byName = new Map<string, THREE.BufferGeometry[]>();
        /* 导出用的是 export_apply=False：每个零件的高度/缩放还挂在节点变换上，
           mesh.geometry 仍是「以自身为原点」的局部坐标。直接拿来实例化，整根灯柱
           会摊在柱底（实机表现：脚下一颗大红球、柱子本身不出现）。先把节点矩阵
           烘进几何再按材质合并，合并后的坐标才是「柱底原点」这一套。 */
        gltf.scene.updateMatrixWorld(true);
        const toRoot = new THREE.Matrix4().copy(gltf.scene.matrixWorld).invert();
        gltf.scene.traverse((o) => {
          const mesh = o as THREE.Mesh;
          if (!mesh.isMesh) return;
          // GLTF 可能给重名材质加 .001 后缀
          const key = String((mesh.material as THREE.MeshStandardMaterial).name || '').split(
            '.',
          )[0];
          const baked = mesh.geometry.clone();
          baked.applyMatrix4(new THREE.Matrix4().multiplyMatrices(toRoot, mesh.matrixWorld));
          const list = byName.get(key);
          if (list) list.push(baked);
          else byName.set(key, [baked]);
        });
        const swap = (target: THREE.InstancedMesh, key: string): void => {
          const parts = byName.get(key);
          if (!parts?.length) return;
          const merged = mergeGeometries(parts, false);
          if (!merged) return;
          target.geometry.dispose();
          target.geometry = merged;
        };
        swap(stones, 'stone');
        swap(woods, 'wood');
        swap(papers, 'paper');
      },
      undefined,
      () => {
        /* 加载失败静默：程序化兜底几何 */
      },
    );
  }

  return {
    root,
    setNight(amount: number) {
      pools.setStrength(amount);
      const a = Math.max(0, Math.min(1, amount));
      glowMat.uniforms.uStrength.value = a;
      glows.visible = a > 0.01;
    },
    dispose() {
      pools.dispose();
      for (const m of [...meshes, glows]) m.geometry.dispose();
      glowMat.dispose();
    },
  };
}

/** 灯柱木件的夜间自发光（暖棕）：只点亮灯柱，不能动全城共享的木构材质 */
export const LAMP_WOOD_EMISSIVE = 0x4a2a12;

/** 灯柱石座的夜间自发光（冷灰）：石作夜里只剩一点轮廓，别做得跟灯笼一样亮 */
export const LAMP_STONE_EMISSIVE = 0x2a2620;

/** 城市场景侧入参：共享材质由场景给，克隆与自发光只在灯柱自己身上生效 */
export interface CityLampFieldDeps {
  /** 灯场根节点挂哪儿（直接 `scene`）：光池是加法混合实例，不参与静态合批 */
  host: THREE.Object3D;
  geo: LampGeometry;
  /** 石座共享材质（matStone）：内部克隆，不动原件 */
  stone: THREE.Material;
  /** 木件共享材质（matWood）：内部克隆，不动原件 */
  wood: THREE.Material;
  /** 灯笼纸罩材质（matLantern）：昼夜变色改的就是这一份，必须共享 */
  paper: THREE.Material;
  useModel: boolean;
  modelBase: string;
}

/**
 * 造城市夜景灯场：克隆灯柱专用材质（带自发光）→ {@link createLampField} → 挂场景。
 *
 * <p>木件/石座必须是「灯的专用副本」：用全城共享的 matWood 会把所有木构一起点亮；
 * 完全不给自发光，实机上夜里只剩一颗悬空的灯笼，柱子看不见。纸罩则相反，
 * 必须共享 matLantern——昼夜变色只改那一份。克隆件随灯场一起回收，共享件不动。</p>
 */
export function createCityLampField(deps: CityLampFieldDeps): LampField {
  const wood = deps.wood.clone() as THREE.MeshStandardMaterial;
  wood.emissive = new THREE.Color(LAMP_WOOD_EMISSIVE);
  const stone = deps.stone.clone() as THREE.MeshStandardMaterial;
  stone.emissive = new THREE.Color(LAMP_STONE_EMISSIVE);

  const field = createLampField({
    geo: deps.geo,
    stone,
    wood,
    paper: deps.paper,
    useModel: deps.useModel,
    modelBase: deps.modelBase,
  });
  deps.host.add(field.root);

  return {
    root: field.root,
    setNight(amount: number) {
      field.setNight(amount);
      /* 灯柱本体跟着亮：只给自发光颜色不调强度，白天柱身也还是亮的 */
      const a = Math.max(0, Math.min(1, amount));
      wood.emissiveIntensity = 0.15 + a * 0.85;
      stone.emissiveIntensity = 0.1 + a * 0.45;
    },
    dispose() {
      field.dispose();
      /* 只回收克隆件；matStone / matWood 是全城共享的，不能在这里 dispose */
      wood.dispose();
      stone.dispose();
    },
  };
}
