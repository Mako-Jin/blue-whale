/**
 * 殿门槛目录与屏风归属（Phase 5.2 第二十二片，自 city.ts 抽出，纳入类型检查）。
 *
 * <p>三张表决定「玩家能进哪些殿、每块业务屏风属于哪座殿、按 Enter 时最近的是哪一座」。
 * 它们都是静态数据 + 纯查询，放在 `createWorld` 里既没法单测，也容易被后续拆块
 * 顺手删掉（第 12 片就静默删过 `OUTER` / `INNER`）。</p>
 *
 * <p><b>门槛落点</b>由 `hall-transition.ts` 的 {@link buildHallEntries} 算：沿殿门
 * 朝向退到台基外 `halfZ + 7.5` 米，与屏风错开，E 键（阅卷）和 Enter（入殿）不抢。</p>
 */

import { buildHallEntries, type HallEntryPoint } from './hall-transition';
import { DISTRICT_WING_ENTRIES, MAIN_HALL, PALACES, SIDE_HALLS } from './layout';
import { nearestBy } from './proximity';
import { cityName, citySub } from './city-terms';
import type { IndoorEntry } from './city-indoor-session';
import type { ScreenHandle } from './screen';

/** 殿门槛（位姿算法见 hall-transition.ts） */
export type HallEntry = HallEntryPoint;

/**
 * 全部可入殿门槛：皇城 / 内城宫殿 → 主殿 → 配殿 → 十二坊东厢房。
 *
 * <p>顺序即文档顺序，调试传送（`__bwwEnterHall`）按 nodeKey 查找、找不到就退到
 * 最近的一座，所以这里不排序。</p>
 */
export const HALL_ENTRIES: readonly HallEntry[] = [
  ...buildHallEntries([...PALACES, MAIN_HALL, ...SIDE_HALLS]),
  ...DISTRICT_WING_ENTRIES,
];

/**
 * 屏风 id → 殿 nodeKey。
 *
 * <p><b>为什么不按「离入口最近」猜：</b>出生点两侧同时立着「入城须知」与
 * 「数枢殿总控」两块屏，二者到数枢殿门槛的距离相近；而内城坊的屏风与
 * 相邻坊的门槛也可能只差几米。位置猜测在单殿时永远是对的，在密集布局里
 * 会随机认错——而认错的后果是「进了户部，屏风上写的是兵部」。
 * 这里显式登记，新增一殿时在 setupScreens 里加一块屏风、在这张表里加一行。</p>
 */
export const SCREEN_HALL: Readonly<Record<string, string>> = {
  shushu: 'shushu-hall',
  'hubu-erp': 'hubu-hall',
  gongbu: 'gongbu-hall',
  libu: 'libu-hall',
  'libu-ritual': 'libu-ritual-hall',
  bingbu: 'bingbu-hall',
  xingtan: 'xingtan-hall',
  jiangzuo: 'jiangzuo-bureau',
  yingzao: 'yingzao-bureau',
  mengfu: 'mengfu-hall',
  xuanfu: 'xuanfu-court',
  hanlin: 'hanlin-academy',
  shibo: 'shibosi-hall',
  yuefang: 'yuefang-stage',
  yingxi: 'yingxi-stage',
  qingyi: 'qingyi-stage',
  youyi: 'youyi-stage',
  chuanxin: 'chuanxin-stage',
  yutu: 'yutu-stage',
  guanxing: 'guanxing-stage',
  zhinang: 'zhinang-stage',
  wenku: 'wenku-stage',
  shumi: 'shumi-hall',
  duzhi: 'duzhi-hall',
  cangshu: 'cangshu-hall',
  shichen: 'shichen-hall',
  zhengshi: 'zhengshi-hall',
  kaogong: 'kaogong-hall',
  tongzheng: 'tongzheng-hall',
  qiju: 'qiju-hall',
};

/** 只需要按 id 取屏风的能力（`ScreenLayerHandle` 可直接传） */
export interface ScreenLookup {
  get: (id: string) => ScreenHandle | null;
}

/** 取某殿的业务屏风；没有登记（如典籍阁、玉衡阁）返回 null */
export function screenForHall(
  screens: ScreenLookup,
  entry: { nodeKey: string },
): ScreenHandle | null {
  for (const [screenId, nodeKey] of Object.entries(SCREEN_HALL)) {
    if (nodeKey === entry.nodeKey) {
      return screens.get(screenId);
    }
  }
  return null;
}

/** 找离玩家最近的殿门槛（`radius` 内，严格小于）；没有则 null */
export function entryNear(
  x: number,
  z: number,
  radius: number,
  entries: readonly HallEntry[] = HALL_ENTRIES,
): HallEntry | null {
  return nearestBy(entries, { x, z }, radius, (e) => e);
}

/**
 * 门槛 → 殿内身份（殿名与副题按当前语言解析）。
 *
 * <p>入殿（`city.ts`）与殿内预热（`city-hall-warm.ts`）共用这一份。两处各自解析
 * 一次是最容易出错的地方：只要有一处口径不同（比如少一次 `citySub`、或 accent
 * 取错），预热画好的匾额与进殿时 present 的 key 就对不上，幂等判断当场失效——
 * 结果就是「预热看起来跑了，进殿照样重画」，而且没有任何报错。</p>
 */
export function entryToIndoor(entry: HallEntry): IndoorEntry {
  return {
    nodeKey: entry.nodeKey,
    name: cityName(entry.nodeKey, entry.name),
    sub: citySub(entry.nodeKey, entry.sub),
    accent: entry.accent,
  };
}
