/**
 * 曲牌收藏：听完整曲后把曲牌记进本地存档。
 *
 * <p>只存一个字符串数组，不碰档案（profile）与任务存档——曲牌是"听过"的事实，
 * 丢了不影响玩法，所以单独一个 key，读写失败也一律吞掉，绝不因为收藏失败
 * 把主循环带崩。</p>
 */

/** 本地存档键：与角色档案、任务进度分开，互不覆盖 */
const STORAGE_KEY = 'bww-souvenirs';

/** 曲牌目录：id 存盘、name 展示、from 来源 */
export interface SouvenirDef {
  id: string;
  name: string;
  from: string;
}

export const SOUVENIRS: readonly SouvenirDef[] = [
  { id: 'yuefang-pingsha', name: '平沙', from: '乐坊戏台' },
];

/** 乐坊戏台·《平沙》 */
export const SOUVENIR_PINGSHA = SOUVENIRS[0].id;

export interface SouvenirStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** 读取全部曲牌；内容损坏时当作空表，不抛错。 */
export function readSouvenirs(storage: SouvenirStorage): string[] {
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

/** 收一枚曲牌；已拥有或写入失败返回 false。 */
export function addSouvenir(storage: SouvenirStorage, id: string): boolean {
  const list = readSouvenirs(storage);
  if (list.includes(id)) return false;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify([...list, id]));
    return true;
  } catch {
    return false;
  }
}

/** 是否已经收过某枚曲牌。 */
export function hasSouvenir(storage: SouvenirStorage, id: string): boolean {
  return readSouvenirs(storage).includes(id);
}
