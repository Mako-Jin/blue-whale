/**
 * 城池地形与河道（自 city.ts 抽出，纳入类型检查）。
 *
 * <p>来源：P2 地形按「虚拟都城（圣京）分层制作参考」规格重塑城外视觉层。</p>
 * <ul>
 *   <li>五步工序：① 起南岭与东山丘陵 → ② 塑中央平原与台地 → ③ 做北江与支流凹陷
 *       → ④ 分植被遮罩 → ⑤ 放置城池与关隘（见 city.ts）。</li>
 *   <li>高度层：江面 0 / 平原 -3~+6 / 台地（城内）恒 0 / 丘陵 6~18 / 南岭主脉 14~46。</li>
 *   <li>水系层：北江沿北部平原东西向，「江湾」在城东北向城凸；三条支流自南岭垭口向北汇流。</li>
 * </ul>
 *
 * <p>坐标约定与城图一致：-z 为北、+z 为南、+x 为东。</p>
 *
 * <p><b>红线</b>：城内（max(|x|,|z|) &lt; 96）terrainHeight 恒为 0 —— 落点拾取/角色/相机
 * 都依赖 y=0 平面，改地形只许动城外权重 out 的部分。</p>
 */
import type { GroundKind } from './audio';
import { FARM } from './farm-layout';
import { CITY_GEOMETRY } from './layout';
import { moatCarve } from './moat';

/** 0..1 平滑阶跃（地形与地面配色共用）。 */
export function smooth(x: number, a: number, b: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** 高斯权重（江湾凸出、东关垭口豁口用）。 */
function gauss(t: number): number {
  return Math.exp(-t * t);
}

/** 北江：沿北部平原东西向；x≈130 处向城凸出成「江湾」（仍离外墙 ~54m）。 */
export const NORTH_RIVER = (x: number): number =>
  -200 + Math.sin(x * 0.011) * 16 + 34 * gauss((x - 130) / 85);

/** 支流定义：中线 x 随 z 变化，joinZ 为汇入口纬度。 */
export interface Tributary {
  /** 支流中线 x 坐标（随 z 变化） */
  x: (z: number) => number;
  /** 汇入北江的纬度 */
  joinZ: number;
}

/**
 * 支流：自南岭垭口向北汇入北江。
 *
 * <p>红线：城占 x∈[-92,92]，支流中线必须 |x|≥150，否则河道会贴/穿城墙。</p>
 */
export const TRIBS: readonly Tributary[] = [
  { x: (z) => -168 + Math.sin(z * 0.021) * 12, joinZ: -186 }, // 西支·玉溪
  { x: (z) => 155 + Math.sin(z * 0.017) * 10, joinZ: -153 }, // 中支·清溪（城东南侧）
  { x: (z) => 226 + Math.sin(z * 0.024) * 14, joinZ: -174 }, // 东支·云川
];

/** 到任意河道的平面距离（河谷切槽 / 植被避让 / 滩涂遮罩共用）。 */
export function riverDist(x: number, z: number): number {
  let d = Math.abs(z - NORTH_RIVER(x));
  for (const t of TRIBS) {
    if (z > t.joinZ - 20) d = Math.min(d, Math.abs(x - t.x(z)));
  }
  return d;
}

/** 城外地形高度；城内恒为 0（见文件头红线）。 */
export function terrainHeight(x: number, z: number): number {
  const d = Math.max(Math.abs(x), Math.abs(z));
  const out = smooth(d, 96, 150); // 城外权重：城内恒 0
  if (out <= 0) return 0;
  let h = 0;

  // ② 中央平原与台地：城建于台地（城内 0），四周冲积平原略低并带田块微起伏
  const plain =
    -1.2 + Math.sin(x * 0.05) * Math.cos(z * 0.043) * 1.1 + Math.sin(x * 0.013 - z * 0.017) * 1.4;
  h += out * plain;

  // ① 南岭主脉（+z 南缘）：分形山脊，越靠南越高；主脊走向沿 x 起伏
  const southW = smooth(z, 150, 320) * out;
  const ridge =
    1 - Math.abs(Math.sin(x * 0.016 + 2.1) * 0.72 + Math.sin(x * 0.041 + z * 0.013) * 0.28);
  h += southW * (14 + ridge * ridge * 26 + Math.sin(x * 0.05 + z * 0.037) * 3.2);

  // ① 东山丘陵（+x 东缘）：中低丘；z≈-30 处按规格留「东关」垭口豁口
  const eastW = smooth(x, 170, 320) * out * (1 - 0.75 * gauss((z + 30) / 55));
  const ridgeE =
    1 - Math.abs(Math.sin(z * 0.019 + 0.7) * 0.65 + Math.sin(x * 0.031 + z * 0.021) * 0.35);
  h += eastW * (6 + ridgeE * ridgeE * 12 + Math.cos(x * 0.045) * 2.4);

  // 西缘缓丘：衔接南岭与北部平原，高度克制（河湾阶地观感）
  const westW = smooth(-x, 210, 360) * out;
  h += westW * (4 + Math.sin(x * 0.024 - 1.2) * Math.cos(z * 0.02) * 5);

  // ③ 河谷切槽：北江主槽（深 13）+ 支流槽（愈近汇入口愈深；槽口与水带起点对齐）
  const rmask = 1 - smooth(riverDist(x, z), 8, 34);
  h -= rmask * 13 * out;
  for (const t of TRIBS) {
    if (z < t.joinZ - 30) continue;
    const tmask = 1 - smooth(Math.abs(x - t.x(z)), 4, 14);
    if (tmask <= 0) continue;
    const deep = 1 - smooth(z, t.joinZ, t.joinZ + 130); // 近汇入口更深
    h -= tmask * (5 + 7 * deep) * out;
  }
  // ④ 护城河：外墙外的方形水濠（参数与渲染共用 moat.ts 的 MOAT）
  h -= moatCarve(x, z);
  /* ⑤ 农庄台地（城外首个玩法节点）：围栏范围内解析压平到 0，
     外沿 3 米过渡；落点拾取、角色脚高与作物台面共用 y=0 平面。 */
  const { halfX, halfZ } = FARM.terrace;
  const farmX = 1 - smooth(Math.abs(x - FARM.center.x), halfX, halfX + 3);
  const farmZ = 1 - smooth(Math.abs(z - FARM.center.z), halfZ, halfZ + 3);
  h *= 1 - farmX * farmZ;
  return h;
}

/**
 * 脚下是什么地面：只影响脚步音色，判错也不影响玩法，故用最省事的启发式。
 *
 * <p>玩家被限在城墙内（OUTER - 4 = 106 米），够不到 132 米外的河，所以没有「涉水」这一档。
 * 城内也不是一整块铺装：中轴御道与环路是石板，其余是夯土与草地。</p>
 */
export function groundAt(x: number, z: number): GroundKind {
  if (Math.abs(x) < 7) return 'stone'; // 御道
  const r = Math.sqrt(x * x + z * z);
  if (Math.abs(r - CITY_GEOMETRY.ringRoadRadius) < 6) return 'stone'; // 环路
  return 'grass';
}
