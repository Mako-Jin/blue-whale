/**
 * 殿宇（自 city.ts 抽出，纳入类型检查）。
 *
 * <p>程序化殿宇是换模失败时的兜底形态，也是 low 档（软渲染 e2e）唯一形态，
 * 因此尺寸口径必须与 Blender 资产同构：碰撞、寻路与屏风锚点都读
 * city-layout.json 的逻辑数据，模型只负责「看起来是同一座殿」。</p>
 *
 * <p>材质与几何工厂由调用方注入（{@link PalaceDeps}）：城里的 {@code box()}
 * 带 UV 缩放、{@code M()} 带统一光照口径，殿宇不能自建一套，否则砖石纹与
 * 相邻建筑对不上。</p>
 */
import * as THREE from 'three';

export interface PalaceConfigLike {
  x: number;
  z: number;
  w: number;
  d: number;
  name: string;
  roof?: number;
  body?: number;
  yaw?: number;
  scale?: number;
  /**
   * 台基层级：缺省 1 层（配殿/坊殿）；S 级主殿传 3。
   *
   * <p>三层的总高仍为 {@link baseH}，只是把同一块台基拆成逐层收进的须弥座，
   * 让主殿与配殿在台基轮廓上就能分出等级；GLB 版 `main-hall.glb` 按同一组
   * 尺寸建，low 档与换模失败时才不会与高模对不上。</p>
   */
  baseTiers?: 1 | 3;
}

/** 城里注入的几何/材质/贴图工厂。 */
export interface PalaceDeps {
  /** 与场景同口径的盒体（UV 按米缩放） */
  box: (w: number, h: number, d: number, mat: THREE.Material) => THREE.Mesh;
  /** 与场景同口径的材质工厂（roughness/metalness/emissive） */
  material: (color: number, opts: Record<string, unknown>) => THREE.Material;
  /** 匾额动态贴图（i18n，换模时保留） */
  plaqueTexture: (name: string) => THREE.Texture;
  /** 台基/台阶用的整石材质（与城墙共享） */
  stone: THREE.Material;
  /** 正脊/鸱吻用的金色材质（与匾额金饰共享） */
  gold: THREE.Material;
}

/** 殿宇朝向：面向城池中心。 */
export function faceCenter(x: number, z: number): number {
  return Math.atan2(-x, -z);
}

/**
 * 建造一座宫殿。
 *
 * <p>层级自下而上：台基（w+9 见方）→ 南向四级台阶 → 殿身（6.4 高）→ 两坡廊柱
 * → 板门 → 重檐（下檐 w+12、上檐收 0.45）→ 正脊与鸱吻 → 匾额。匾额挂在
 * `userData.plaque`，批量换模时按此保留。</p>
 */
export function createPalace(cfg: PalaceConfigLike, deps: PalaceDeps): THREE.Group {
  const { x, z, w, d, name } = cfg;
  const scale = cfg.scale ?? 1;
  const roofColor = cfg.roof ?? 0x2f6b5f;
  const bodyColor = cfg.body ?? 0x8f3a2c;
  const yaw = cfg.yaw ?? 0;

  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = yaw;

  const baseH = 2.6 * scale;
  const bodyH = 6.4 * scale;
  const stone = deps.stone;
  const gold = deps.gold;

  // 台基：S 级主殿三层逐级收进，其余一层次
  if (cfg.baseTiers === 3) {
    const tiers: Array<[number, number, number]> = [
      [w + 9, d + 9, baseH * 0.35],
      [w + 8, d + 8, baseH * 0.35],
      [w + 7, d + 7, baseH * 0.3],
    ];
    let top = 0;
    for (const [tierW, tierD, tierH] of tiers) {
      const tier = deps.box(tierW * scale, tierH, tierD * scale, stone);
      tier.position.y = top + tierH / 2;
      g.add(tier);
      top += tierH;
    }
    // 八级台阶：与 Blender `build_main_hall.py` 同口径（rise=baseH/8、tread=0.26）
    const steps = 8;
    const rise = baseH / steps;
    const tread = 0.26 * scale;
    for (let i = 0; i < steps; i++) {
      const st = deps.box(w * 0.42 * scale, rise + 0.06 * scale, tread * 0.95, stone);
      st.position.set(
        0,
        rise / 2 + i * rise,
        ((d + 9) / 2) * scale + 0.45 * scale + (steps - 1 - i) * tread,
      );
      g.add(st);
    }
  } else {
    const base = deps.box((w + 9) * scale, baseH, (d + 9) * scale, stone);
    base.position.y = baseH / 2;
    g.add(base);

    // 台阶（南向）
    for (let i = 0; i < 4; i++) {
      const st = deps.box(w * 0.42 * scale, 0.5 * scale, (1.5 - i * 0.18) * scale, stone);
      st.position.set(0, 0.25 + i * 0.55 * scale, ((d + 9) / 2) * scale + (0.75 + i * 0.3) * scale);
      g.add(st);
    }
  }

  // 殿身
  const bodyMat = deps.material(bodyColor, { roughness: 0.85 });
  const body = deps.box(w * scale, bodyH, d * scale, bodyMat);
  body.position.y = baseH + bodyH / 2;
  g.add(body);

  // 廊柱
  const colMat = deps.material(0x6d2a20, { roughness: 0.8 });
  const colGeo = new THREE.CylinderGeometry(0.42 * scale, 0.46 * scale, bodyH, 10);
  const front = Math.round(w / 3);
  for (let i = 0; i < front; i++) {
    const cx = (-w / 2 + (i * w) / (front - 1)) * scale;
    for (const face of [-1, 1]) {
      const col = new THREE.Mesh(colGeo, colMat);
      col.position.set(cx, baseH + bodyH / 2, face * (d / 2 + 0.75) * scale);
      col.castShadow = true;
      g.add(col);
    }
  }

  // 门窗
  const doorMat = deps.material(0x2a1c14, {
    roughness: 0.7,
    emissive: 0x2a1408,
    emissiveIntensity: 0.5,
  });
  const doors = deps.box(w * 0.5 * scale, bodyH * 0.62, 0.25, doorMat);
  doors.position.set(0, baseH + bodyH * 0.32, (d / 2) * scale + 0.15);
  g.add(doors);

  // 重檐屋顶
  const eaveB = (w + 12) * scale;
  const eaveT = (w + 2) * scale;
  const lower = new THREE.Mesh(
    new THREE.CylinderGeometry(eaveT / Math.SQRT2, eaveB / Math.SQRT2, 2.3 * scale, 4),
    deps.material(roofColor, { roughness: 0.55, metalness: 0.18, flat: false }),
  );
  lower.rotation.y = Math.PI / 4;
  lower.position.y = baseH + bodyH + 1.15 * scale;
  lower.castShadow = true;
  lower.receiveShadow = true;
  g.add(lower);

  const upper = new THREE.Mesh(
    new THREE.CylinderGeometry(
      (w * 0.45 * scale) / Math.SQRT2,
      (eaveT * 0.86) / Math.SQRT2,
      2.9 * scale,
      4,
    ),
    deps.material(roofColor, { roughness: 0.5, metalness: 0.2 }),
  );
  upper.rotation.y = Math.PI / 4;
  upper.position.y = baseH + bodyH + 3.5 * scale;
  upper.castShadow = true;
  g.add(upper);

  // 正脊 + 鸱吻
  const ridge = deps.box(eaveT * 0.62, 0.62 * scale, 0.62 * scale, gold);
  ridge.position.y = baseH + bodyH + 5.05 * scale;
  g.add(ridge);
  for (const s of [-1, 1]) {
    const kiss = deps.box(0.8 * scale, 1.5 * scale, 0.5 * scale, gold);
    kiss.position.set(s * eaveT * 0.31, baseH + bodyH + 5.65 * scale, 0);
    kiss.rotation.z = s * 0.32;
    g.add(kiss);
  }

  // 匾额
  const plaque = new THREE.Mesh(
    new THREE.PlaneGeometry(5.4 * scale, 2.1 * scale),
    new THREE.MeshBasicMaterial({ map: deps.plaqueTexture(name), toneMapped: false }),
  );
  plaque.position.set(0, baseH + bodyH * 0.82, (d / 2) * scale + 0.32);
  g.add(plaque);
  g.userData.plaque = plaque; // 批量换模时保留（i18n 动态纹理）
  /* 题字存在 mesh 上（P5.3 第廿一片殿匾图集用）：图集化要把每块匾画进分区，
     必须知道它写的是什么。原先只有 plaqueTexture(name) 的闭包知道，合批后
     闭包随单张贴图一起丢了；在这里留一份纯数据，不依赖任何闭包或纹理对象。 */
  plaque.userData.plaqueText = name;

  return g;
}
