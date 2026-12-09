/**
 * draw call 归因（P5.3 第十四片）。
 *
 * <p>把城中 585 个 draw call 拆到「谁出的」之前，先解决一件事：<b>怎么量才可信</b>。
 * 上一版用的是「隐藏一个顶层容器 → 读 `renderer.info.render.calls` 的差值」，实测
 * 完全不能用：隐藏 `bww-npcs` 只少 7（应该上百）、隐藏 `bww-peer` 反而多 151。
 * 原因是 `renderer.info` 只反映**最后一次 render**，而这一帧里 render 不止一次
 * （后处理、屏幕页纹理），叠加城民走位引起视锥进出，差值噪声比信号还大。</p>
 *
 * <p>所以这里不读渲染器，<b>自己按 three 的剔除逻辑数</b>：可见链（含祖先）、
 * `layers`、相机视锥、多重材质按 geometry group 数分次——这正是 `projectObject`
 * 决定"这一帧画不画这个对象"的四条依据。数出来是确定量：同一帧同一相机，
 * 连读两次逐位相同，也不受城民走位干扰（走位是通过视锥体现的，同一帧内一致）。</p>
 *
 * <p>和 `renderer.info` 的差额留作**对账**：差额过大说明这个模型漏了什么（比如
 * 后处理链自己的全屏 pass），读数就不能当真。</p>
 */
import * as THREE from 'three';

const isDrawable = (o: THREE.Object3D): boolean =>
  o instanceof THREE.Mesh ||
  o instanceof THREE.Line ||
  o instanceof THREE.Points ||
  o instanceof THREE.Sprite;

export interface DcEntry {
  /** 顶层容器名（无名用 `(anon)`） */
  name: string;
  /** 按 three 的剔除逻辑算出的绘制数：多重材质按 geometry group 数分次 */
  draws: number;
  /** 参与判定的可绘对象个数（含视锥外的，便于和总 mesh 数对账） */
  meshes: number;
  /** 其中实例化对象个数与其实例总数 */
  instanced: number;
  instances: number;
  /** 视锥内三角形数（估算，实例化按实例数乘） */
  tris: number;
}

export interface DcAttribution {
  /** 全部容器之和 */
  total: number;
  /** 视锥内的三角度数和 */
  tris: number;
  entries: DcEntry[];
  /** 相机给了且矩阵有效时为 true；false 表示"按全部可见"计（node 单测路径） */
  culled: boolean;
}

/** 一次 mesh 要画几次：多重材质按 group 分次，单材质恒 1（实例化同样只画 1 次/组） */
function drawsOf(mesh: THREE.Mesh): number {
  const mats = mesh.material;
  if (!Array.isArray(mats)) return 1;
  const groups = mesh.geometry?.groups?.length ?? 0;
  /* 多重材质但没有 group：three 只画一次（用第一个材质），别按材质个数放大 */
  return Math.max(1, groups);
}

function visibleMaterials(mesh: THREE.Mesh): boolean {
  const mats = mesh.material;
  if (!mats) return false;
  const list = Array.isArray(mats) ? mats : [mats];
  return list.some((m) => m && m.visible !== false);
}

/**
 * @param camera 不给则按"全部可见"计（单测路径）；给了就按视锥剔除
 */
export function attributeDrawCalls(
  scene: THREE.Object3D,
  camera?: THREE.Camera | null,
): DcAttribution {
  let frustum: THREE.Frustum | null = null;
  if (camera) {
    camera.updateMatrixWorld();
    /* 不能假定"刚渲过一帧"：世界矩阵是渲染器每帧更新的，探针可能在渲之前被调
       （e2e 里就是随时点页面），那时读到的是上一帧的位置，视锥判定随之错位。 */
    scene.updateMatrixWorld();
    const pv = new THREE.Matrix4().multiplyMatrices(
      (camera as THREE.PerspectiveCamera).projectionMatrix,
      camera.matrixWorldInverse,
    );
    frustum = new THREE.Frustum().setFromProjectionMatrix(pv);
  }

  const entries: DcEntry[] = [];
  let total = 0;
  let tris = 0;

  const count = (o: THREE.Object3D, frustumHit: boolean, acc: DcEntry): void => {
    const mesh = o as THREE.Mesh;
    acc.meshes += 1;
    if (!frustumHit || !visibleMaterials(mesh)) return;
    const draws = drawsOf(mesh);
    acc.draws += draws;
    total += draws;
    const geo = mesh.geometry;
    if (geo) {
      const per =
        Math.floor((geo.index ? geo.index.count : (geo.attributes?.position?.count ?? 0)) / 3) || 0;
      const inst = o instanceof THREE.InstancedMesh ? o.count : 1;
      if (o instanceof THREE.InstancedMesh) {
        acc.instanced += 1;
        acc.instances += o.count;
      }
      acc.tris += per * inst;
      tris += per * inst;
    }
  };

  scene.children.forEach((child) => {
    const acc: DcEntry = {
      name: child.name || '(anon)',
      draws: 0,
      meshes: 0,
      instanced: 0,
      instances: 0,
      tris: 0,
    };
    const walk = (o: THREE.Object3D, ancestorVisible: boolean): void => {
      /* 祖先不可见则整棵不画：`visible=false` 的组在 three 里连遍历都跳过 */
      const vis = ancestorVisible && o.visible;
      if (!vis) {
        /* 仍数 mesh 数：读数要能和「场景一共多少 mesh」对得上，但不算绘制 */
        o.traverse((x) => {
          if (isDrawable(x)) acc.meshes += 1;
        });
        return;
      }
      if (isDrawable(o)) {
        if (!frustum || !camera || camera.layers.test(o.layers)) {
          count(o, !frustum || frustum.intersectsObject(o as THREE.Mesh), acc);
        } else {
          acc.meshes += 1;
        }
        return;
      }
      o.children.forEach((c) => walk(c, vis));
    };
    walk(child, true);
    /* 没有可绘对象的容器不进表：灯光（`HemisphereLight` / `DirectionalLight` /
       阴影目标 `Object3D`）与空组本身不产生 draw call，但按顶层容器分行就会各占
       一行——表里四行 `(anon)` 全是灯，「谁出的」这件事被噪声稀释。它们的
       `draws` 恒为 0，去掉不影响 `sum(entries) === total`。 */
    if (acc.meshes > 0) entries.push(acc);
  });

  entries.sort((a, b) => b.draws - a.draws);
  return { total, tris, entries, culled: Boolean(frustum) };
}
