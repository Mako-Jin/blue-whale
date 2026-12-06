/**
 * 游戏内典籍（P3.7）：学园阅读案上摊开的《蓝鲸城志》。
 *
 * <p>典籍不是业务数据，也不进屏风页：它是一份短的、可翻页的城内读物，
 * 读完后在本地记一笔「已阅」。中英两份正文都放在本模块，面板按当前界面语言
 * 取用，避免把整段古文拆成词条塞进 {@code CITY_TERMS}。</p>
 *
 * <p>本地存档只存典籍 id 数组，读写失败一律吞掉——读不到正文不该影响进城。</p>
 */

/** 本地存档键：与曲牌、任务进度分开 */
const STORAGE_KEY = 'bww-classics';

export interface ClassicPage {
  zh: string;
  en: string;
}

export interface ClassicBook {
  id: string;
  title: { zh: string; en: string };
  pages: readonly ClassicPage[];
}

/** 学园阅读案上的典籍：《蓝鲸城志》 */
export const BLUE_WHALE_CHRONICLE: ClassicBook = {
  id: 'lanjing-chengzhi',
  title: { zh: '蓝鲸城志', en: 'Annals of the Blue Whale City' },
  pages: [
    {
      zh: '城负于鲸背，外环以墙，内环以坊。墙外江声，墙内人声，三重郭各司其职，不相杂也。',
      en: 'The city rides upon a whale’s back: walls without, wards within. Beyond the walls the river speaks; inside, the people do. Three rings, each with its own office, never confused.',
    },
    {
      zh: '皇城九殿，居中以数枢为心。枢密定策，户部掌钱，兵部司戎；凡城之大计，皆自此出。',
      en: 'Nine halls stand in the royal city, the Hall of the Pivot at their heart. The Privy Council sets policy, Revenue keeps the purse, War commands the ranks; from here the city’s great matters issue.',
    },
    {
      zh: '内城十二坊，环列如星。坊各有门，门各有匾；匠作、钱粮、仪典、武备诸事，各归其坊。',
      en: 'Twelve wards ring the inner city like stars. Each has its gate, each gate its plaque; crafts, grain, rites and arms each keep their own ward.',
    },
    {
      zh: '外城九处，为游观与驿传之所。乐坊有台，影戏有幕，观星有台，文库有案；民有所乐，亦有所学。',
      en: 'Nine places lie in the outer city, for leisure and for couriers. The music ward has its stage, the shadow play its screen, the observatory its terrace, the archive its desk: the people find both delight and learning.',
    },
    {
      zh: '夜则星垂于台，灯起于门。观星者登台而望，见星移斗转，知四时之序，亦知城中之务不可一日废。',
      en: 'At night stars hang above the terrace and lamps rise at the gates. The stargazer climbs and watches the turning heavens, learning the order of seasons—and that the city’s work may not rest a single day.',
    },
    {
      zh: '志曰：城非以墙为固，以人为固；非以殿为盛，以事为盛。读此书者，当知所务。',
      en: 'So the annals say: a city is held not by its walls but by its people, made great not by its halls but by its works. Let the reader know what is to be done.',
    },
  ],
};

/** 最小存储接口，便于单测注入 */
export interface ClassicStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** 读取全部已阅典籍 id；内容损坏时当作空表。 */
export function readClassics(storage: ClassicStorage): string[] {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === 'string');
  } catch {
    return [];
  }
}

/** 是否读过某部典籍。 */
export function hasClassicRead(storage: ClassicStorage, id: string): boolean {
  return readClassics(storage).includes(id);
}

/** 标记一部典籍已读完；已存在或写入失败返回 false。 */
export function markClassicRead(storage: ClassicStorage, id: string): boolean {
  const list = readClassics(storage);
  if (list.includes(id)) return false;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify([...list, id]));
    return true;
  } catch {
    return false;
  }
}

/** 页码钳在 0..total-1；total 非法时给 0。 */
export function clampPage(page: number, total: number): number {
  if (!(total > 0)) return 0;
  if (!Number.isFinite(page)) return 0;
  return Math.min(total - 1, Math.max(0, Math.floor(page)));
}

/** 取一页正文；页码越界时钳到合法范围。 */
export function pageText(book: ClassicBook, page: number, lang: 'zh' | 'en'): string {
  const index = clampPage(page, book.pages.length);
  return book.pages[index][lang];
}
