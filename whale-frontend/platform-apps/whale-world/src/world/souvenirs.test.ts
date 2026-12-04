import { describe, expect, it } from 'vitest';
import {
  SOUVENIR_PINGSHA,
  addSouvenir,
  hasSouvenir,
  readSouvenirs,
  type SouvenirStorage,
} from './souvenirs';

function fakeStorage(): SouvenirStorage & { dump: Map<string, string> } {
  const dump = new Map<string, string>();
  return {
    dump,
    getItem: (key) => dump.get(key) ?? null,
    setItem: (key, value) => {
      dump.set(key, value);
    },
  };
}

describe('souvenirs 曲牌收藏', () => {
  it('第一次收录返回 true，重复收录返回 false', () => {
    const storage = fakeStorage();
    expect(addSouvenir(storage, SOUVENIR_PINGSHA)).toBe(true);
    expect(hasSouvenir(storage, SOUVENIR_PINGSHA)).toBe(true);
    expect(addSouvenir(storage, SOUVENIR_PINGSHA)).toBe(false);
    expect(readSouvenirs(storage)).toEqual([SOUVENIR_PINGSHA]);
  });

  it('存档损坏按空表处理，不抛错', () => {
    const storage = fakeStorage();
    storage.dump.set('bww-souvenirs', '{not json');
    expect(readSouvenirs(storage)).toEqual([]);
    expect(addSouvenir(storage, SOUVENIR_PINGSHA)).toBe(true);

    storage.dump.set('bww-souvenirs', JSON.stringify({ a: 1 }));
    expect(readSouvenirs(storage)).toEqual([]);
  });

  it('写入失败时返回 false，不把主流程带崩', () => {
    const storage: SouvenirStorage = {
      getItem: () => null,
      setItem: () => {
        throw new Error('quota');
      },
    };
    expect(addSouvenir(storage, SOUVENIR_PINGSHA)).toBe(false);
    expect(hasSouvenir(storage, SOUVENIR_PINGSHA)).toBe(false);
  });
});
