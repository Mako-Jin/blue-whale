import { describe, expect, it } from 'vitest';
import { createCityAudioZone } from './city-audio-zone';
import { INNER_RADIUS, ROYAL_RADIUS, type CityZoneMix } from './city-soundscape';

/**
 * 构造声景应用替身，记录调用序列。
 */
function recorder() {
  const mixes: CityZoneMix[] = [];
  let tolls = 0;
  return {
    sink: {
      setCityZone: (mix: CityZoneMix) => {
        mixes.push(mix);
      },
      toll: () => {
        tolls += 1;
      },
    },
    mixes,
    tolls: () => tolls,
  };
}

describe('createCityAudioZone 城区声景分区', () => {
  it('逐帧刷新权重：每帧都调 setCityZone', () => {
    const rec = recorder();
    let pos = { x: 0, z: 0 };
    const zone = createCityAudioZone(rec.sink, () => pos);

    zone.update();
    pos = { x: 0, z: 100 };
    zone.update();

    expect(rec.mixes).toHaveLength(2);
    expect(rec.mixes[0].royal).toBeCloseTo(1, 6);
    expect(rec.mixes[1].outer).toBeCloseTo(1, 6);
  });

  it('进皇城只在跨入的那一帧敲一次钟，停留期间不再敲', () => {
    const rec = recorder();
    let pos = { x: 0, z: INNER_RADIUS + 10 };
    const zone = createCityAudioZone(rec.sink, () => pos);

    zone.update();
    expect(rec.tolls()).toBe(0);
    expect(zone.zone()).toBe('outer');

    pos = { x: 0, z: 0 };
    zone.update();
    expect(rec.tolls()).toBe(1);

    /* 站在皇城里连续多帧：每帧刷新权重，但钟只响过那一次 */
    for (let i = 0; i < 5; i++) zone.update();
    expect(rec.tolls()).toBe(1);
  });

  it('离开皇城再回来会再敲一次（边沿而不是「只敲一次」）', () => {
    const rec = recorder();
    let pos = { x: 0, z: 0 };
    const zone = createCityAudioZone(rec.sink, () => pos);

    zone.update();
    expect(rec.tolls()).toBe(1);

    pos = { x: 0, z: ROYAL_RADIUS + 10 };
    zone.update();
    expect(rec.tolls()).toBe(1);

    pos = { x: 0, z: 0 };
    zone.update();
    expect(rec.tolls()).toBe(2);
  });

  it('从外城直接进皇城（不经过内城主分区）也只敲一次', () => {
    const rec = recorder();
    const pos = { x: 0, z: 0 };
    const zone = createCityAudioZone(rec.sink, () => pos);

    zone.update();

    expect(rec.tolls()).toBe(1);
    expect(zone.zone()).toBe('royal');
  });
});
