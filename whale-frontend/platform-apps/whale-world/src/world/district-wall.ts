/**
 * 坊墙与坊门（Phase 5.2 第十四片，自 city.ts 抽出，纳入类型检查）。
 *
 * <p>十二坊各一圈矮墙（北 / 西 / 东三面整段，南面按门洞切两段）+ 压顶、
 * 两根门柱、门楣与 i18n 匾额，再把坊门氛围件、前庭、街巷厢房、坊市氛围件
 * 挂进同一个组——`city.ts` 末尾按整组静态合批与按距裁剪。</p>
 *
 * <p><b>坊门只开朝圆心那一面</b>：四个正方位是御道，坊若四面开口，站在环路上
 * 看不出「这是一坊」；只留一个正门，绕城一周时每坊都是「墙—门—墙」的节奏，
 * 才有街区感。墙高 3 米低于宫殿台基（2.6 米）+ 殿身，不挡视线，只做分界。</p>
 */

import * as THREE from 'three';
import { createDistrictCourt } from './district-court';
import { createDistrictDecor } from './district-decor';
import { createDistrictLanes } from './district-lane';
import { createDistrictMarket } from './district-market';
import { DISTRICTS, DISTRICT_WALL } from './layout';

export interface DistrictWallMaterials {
  /** 墙身砖面 */
  wall: THREE.Material;
  /** 压顶 / 门墩深色石 */
  wallDark: THREE.Material;
  stone: THREE.Material;
  wood: THREE.Material;
  /** 厢房屋面 */
  woodDark: THREE.Material;
  red: THREE.Material;
  gold: THREE.Material;
  /** 坊门灯笼（每帧按昼夜亮灭） */
  lamp: THREE.Material;
  /** 前庭石槽小树 */
  leaf: THREE.Material;
}

export interface DistrictWallOptions {
  /** 与场景同口径的盒体（UV 按米缩放） */
  box: (w: number, h: number, d: number, mat: THREE.Material, cast?: boolean) => THREE.Mesh;
  /** 坊名匾额动态贴图（i18n） */
  plaqueTexture: (name: string) => THREE.Texture;
  materials: DistrictWallMaterials;
  /** false 时跳过街巷细部（low 档软渲染 e2e） */
  detail?: boolean;
}

/**
 * 建十二坊的坊墙、坊门与坊内氛围件。
 *
 * @returns 整组（十二坊各一个子组），由调用方挂到 `static-district` 上
 */
export function createDistrictWalls(options: DistrictWallOptions): THREE.Group {
  const { box, plaqueTexture, materials: mats } = options;
  const detail = options.detail !== false;

  const group = new THREE.Group();
  group.name = 'district-walls';

  const WALL_H = DISTRICT_WALL.height;
  const WALL_T = DISTRICT_WALL.thick;
  const GATE_HALF_W = DISTRICT_WALL.gateHalf; // 坊门洞半宽
  const postGeo = new THREE.BoxGeometry(0.9, 6.2, 0.9);
  const lintelGeo = new THREE.BoxGeometry(1, 1, 1); // 下面按坊宽缩放

  DISTRICTS.forEach((dst, districtIndex) => {
    const g = new THREE.Group();
    g.position.set(dst.x, 0, dst.z);
    g.rotation.y = dst.yaw;

    const HW = dst.halfW;
    const HD = dst.halfD;
    const sideW = HW - GATE_HALF_W; // 南面门洞两侧墙段的宽度

    // 北 / 西 / 东 三面整段，南面按门洞切两段
    const segs = [
      { x: 0, z: -HD, w: HW * 2, d: WALL_T },
      { x: -HW, z: 0, w: WALL_T, d: HD * 2 },
      { x: HW, z: 0, w: WALL_T, d: HD * 2 },
      { x: -(GATE_HALF_W + sideW / 2), z: HD, w: sideW, d: WALL_T },
      { x: GATE_HALF_W + sideW / 2, z: HD, w: sideW, d: WALL_T },
    ];
    for (const s of segs) {
      const seg = box(s.w, WALL_H, s.d, mats.wall);
      seg.position.set(s.x, WALL_H / 2, s.z);
      g.add(seg);
      // 压顶：一道深色薄檐，远看能读出"这是墙不是方块"
      const cap = box(s.w + 0.35, 0.28, s.d + 0.35, mats.wallDark, false);
      cap.position.set(s.x, WALL_H + 0.14, s.z);
      g.add(cap);
    }

    // 坊门：两根门柱 + 门楣
    for (const sx of [-1, 1]) {
      const post = new THREE.Mesh(postGeo, mats.stone);
      post.position.set(sx * GATE_HALF_W, 3.1, HD);
      post.castShadow = true;
      post.receiveShadow = true;
      g.add(post);
    }
    const lintel = new THREE.Mesh(lintelGeo, mats.stone);
    lintel.scale.set(GATE_HALF_W * 2 + 2.0, 0.9, 1.1);
    lintel.position.set(0, 6.75, HD);
    lintel.castShadow = true;
    lintel.receiveShadow = true;
    g.add(lintel);

    // 匾额：挂在门楣下方，朝圆心
    const plaque = new THREE.Mesh(
      new THREE.PlaneGeometry(4.6, 1.7),
      new THREE.MeshBasicMaterial({ map: plaqueTexture(dst.name), transparent: true }),
    );
    plaque.position.set(0, 5.85, HD - 0.6);
    g.add(plaque);

    /* 坊门氛围件：门墩石、三级门阶、灯笼、拴马桩、旗幡、挂铃。
       全部是静态几何，最后随整组合批。 */
    g.add(
      createDistrictDecor(
        {
          stone: mats.stone,
          stoneDark: mats.wallDark,
          wood: mats.wood,
          red: mats.red,
          gold: mats.gold,
          lamp: mats.lamp,
        },
        { halfW: HW, halfD: HD, gateHalf: GATE_HALF_W },
      ),
    );

    /* 坊内前庭：门内甬路与两侧石槽小树，穿门后先见院子再见殿身 */
    g.add(
      createDistrictCourt(
        { stone: mats.stone, stoneDark: mats.wallDark, wood: mats.wood, leaf: mats.leaf },
        { halfW: HW, halfD: HD, gateHalf: GATE_HALF_W },
      ),
    );

    /* 坊内街巷与厢房（P2.1/P2.3）：正房两侧各一间厢房，夹出支巷并接后院横巷 */
    g.add(
      createDistrictLanes(
        { stone: mats.stone, stoneDark: mats.wallDark, wood: mats.wood, roof: mats.woodDark },
        { halfW: HW, halfD: HD },
        { detail },
      ),
    );

    /* 坊市氛围件（P2.5）：正房前补牌坊、摊棚、幌子、灯笼与拴马桩，
       让主巷两侧不再是一大片空地。 */
    g.add(
      createDistrictMarket(
        {
          stone: mats.stone,
          stoneDark: mats.wallDark,
          wood: mats.wood,
          woodDark: mats.woodDark,
          red: mats.red,
          gold: mats.gold,
          lamp: mats.lamp,
        },
        { halfW: HW, halfD: HD, gateHalf: GATE_HALF_W, variant: districtIndex },
      ),
    );

    group.add(g);
  });

  return group;
}
