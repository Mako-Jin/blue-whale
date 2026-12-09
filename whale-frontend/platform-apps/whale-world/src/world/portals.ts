/**
 * 传送门合批装配（自 city.ts 抽出，纳入类型检查）。
 *
 * <p>P7 的账：12 座门 × 4 个 mesh = 48 个 draw call。这里把石台与地面辉光按
 * 世界矩阵烘进各自一个 mesh（辉光颜色转顶点色），光环与旋转纹盘用实例化
 * ——每帧只写实例矩阵（脉动）与一个 uTime uniform，全城合计 4 个 DC。</p>
 *
 * <p>几何只跟「门在哪、朝哪、什么色」有关，与玩法无关，因此可以脱离场景文件
 * 单测：{@link buildPortals} 返回的实例矩阵就是脉动动画的基准。</p>
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** 一座传送门的位置/朝向/光色（其余字段由调用方自己带）。 */
export interface PortalSpec {
  x: number;
  z: number;
  /** 光色（sRGB hex） */
  color: number;
  /** 朝向（弧度），缺省 0 */
  yaw?: number;
}

export interface PortalMeshes {
  /** 光环实例（每帧写脉动矩阵） */
  ringMesh: THREE.InstancedMesh;
  /** 纹盘着色器的 uTime（每帧推进） */
  discUTime: { value: number };
  /** 每座门光环的基准矩阵（世界位置 + 抬到 3.2m） */
  ringBase: THREE.Matrix4[];
}

/** 给几何刷上统一的顶点色（地面辉光用顶点色区分每座门的色）。 */
function paint(geo: THREE.BufferGeometry, color: THREE.Color): THREE.BufferGeometry {
  const cnt = geo.getAttribute('position').count;
  const arr = new Float32Array(cnt * 3);
  for (let i = 0; i < cnt; i++) {
    arr[i * 3] = color.r;
    arr[i * 3 + 1] = color.g;
    arr[i * 3 + 2] = color.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}

/**
 * 装配全部传送门 mesh 并挂到场景。
 *
 * @param stoneMat 石台材质（与城墙石材共享，夜间不点亮）
 */
export function buildPortals(
  scene: THREE.Scene,
  portals: PortalSpec[],
  stoneMat: THREE.Material,
): PortalMeshes {
  const n = portals.length;
  const stoneGeos: THREE.BufferGeometry[] = [];
  const glowGeos: THREE.BufferGeometry[] = [];
  const ringBase: THREE.Matrix4[] = [];
  const phases = new Float32Array(n);
  const ringMesh = new THREE.InstancedMesh(
    new THREE.TorusGeometry(2.9, 0.22, 12, 48),
    new THREE.MeshBasicMaterial({ toneMapped: false }),
    n,
  );
  ringMesh.frustumCulled = false; // 实例铺满全城，包围球会错误剔除

  portals.forEach((p, i) => {
    const yaw = p.yaw ?? 0;
    const world = new THREE.Matrix4().makeRotationY(yaw).setPosition(p.x, 0, p.z);
    const c = new THREE.Color(p.color);

    stoneGeos.push(
      new THREE.CylinderGeometry(3.2, 3.6, 0.6, 24).translate(0, 0.3, 0).applyMatrix4(world),
    );
    glowGeos.push(
      paint(
        new THREE.CircleGeometry(4.2, 32)
          .rotateX(-Math.PI / 2)
          .translate(0, 0.65, 0)
          .applyMatrix4(world),
        c,
      ),
    );
    ringMesh.setColorAt(i, c);
    phases[i] = Math.random() * 10;
    ringBase.push(
      new THREE.Matrix4().copy(world).multiply(new THREE.Matrix4().makeTranslation(0, 3.2, 0)),
    );
  });

  const stoneMesh = new THREE.Mesh(mergeGeometries(stoneGeos, false)!, stoneMat);
  stoneMesh.receiveShadow = true;
  const glowMesh = new THREE.Mesh(
    mergeGeometries(glowGeos, false)!,
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.12,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );

  const discGeo = new THREE.CircleGeometry(2.72, 48);
  discGeo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phases, 1));
  const discUTime = { value: 0 };
  const discMesh = new THREE.InstancedMesh(
    discGeo,
    new THREE.ShaderMaterial({
      uniforms: { uTime: discUTime },
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vColor;
        varying float vPhase;
        attribute float aPhase;
        void main() {
          vUv = uv;
          vPhase = aPhase;
          vColor = vec3(1.0);
          #ifdef USE_INSTANCING_COLOR
          vColor = instanceColor;
          #endif
          vec4 lp = vec4(position, 1.0);
          #ifdef USE_INSTANCING
          lp = instanceMatrix * lp;
          #endif
          gl_Position = projectionMatrix * modelViewMatrix * lp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        varying vec2 vUv;
        varying vec3 vColor;
        varying float vPhase;
        void main() {
          vec2 p = vUv - 0.5;
          float r = length(p) * 2.0;
          float a = atan(p.y, p.x);
          float swirl = sin(a * 5.0 + r * 14.0 - (uTime + vPhase) * 2.4) * 0.5 + 0.5;
          float core = smoothstep(1.0, 0.15, r);
          float edge = smoothstep(0.75, 1.0, r);
          float alpha = core * (0.32 + swirl * 0.42) * (1.0 - edge * 0.85);
          vec3 col = vColor * (0.7 + swirl * 0.9);
          gl_FragColor = vec4(col, alpha * 0.85);
        }
      `,
    }),
    n,
  );
  discMesh.frustumCulled = false;
  const m = new THREE.Matrix4();
  portals.forEach((p, i) => {
    discMesh.setColorAt(i, new THREE.Color(p.color));
    m.copy(ringBase[i]);
    discMesh.setMatrixAt(i, m);
  });

  /* 四件挂进一个**有名**的组：归因表按顶层容器分行，散着挂就是四行 `(anon)`——
     石台 26k 面（22 座 × 148 顶点）谁也认不出来。组名带 `bww-` 前缀，与
     `bww-lamps` / `bww-npcs` 一套口径。 */
  const group = new THREE.Group();
  group.name = 'bww-portals';
  group.add(stoneMesh, glowMesh, ringMesh, discMesh);
  scene.add(group);
  return { ringMesh, discUTime, ringBase };
}
