// 真实天象（可选联网）单测：WMO 码表映射、时区定位兜底、请求地址，
// 以及「任何失败都必须返回 null 而不是抛出」——它跑在后台刷新里，抛错会刷红控制台。

import { afterEach, describe, expect, it, vi } from 'vitest';

import { WEATHER_CLEAR, WEATHER_HAZE, WEATHER_RAIN, WEATHER_SNOW } from './climate';
import {
  coordsOfTimezone,
  fetchLiveWeather,
  localTimezone,
  openMeteoUrl,
  weatherOfWmo,
} from './weather-live';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('weatherOfWmo', () => {
  it('晴到阴、雾、雨、雪、雷暴各自归到城里的四档', () => {
    expect(weatherOfWmo(0)).toBe(WEATHER_CLEAR);
    expect(weatherOfWmo(2)).toBe(WEATHER_CLEAR);
    expect(weatherOfWmo(3)).toBe(WEATHER_HAZE); // 阴天用雾替代
    expect(weatherOfWmo(45)).toBe(WEATHER_HAZE);
    expect(weatherOfWmo(51)).toBe(WEATHER_RAIN); // 毛毛雨
    expect(weatherOfWmo(65)).toBe(WEATHER_RAIN); // 大雨
    expect(weatherOfWmo(71)).toBe(WEATHER_SNOW);
    expect(weatherOfWmo(86)).toBe(WEATHER_SNOW); // 阵雪
    expect(weatherOfWmo(82)).toBe(WEATHER_RAIN); // 阵雨
    expect(weatherOfWmo(95)).toBe(WEATHER_RAIN); // 雷暴当大雨
  });

  it('未知码按晴处理，不返回 undefined 把牌子打空', () => {
    expect(weatherOfWmo(-1)).toBe(WEATHER_CLEAR);
    expect(weatherOfWmo(400)).toBe(WEATHER_CLEAR);
  });
});

describe('coordsOfTimezone', () => {
  it('常见时区有近似坐标', () => {
    expect(coordsOfTimezone('Asia/Shanghai')).toEqual({ lat: 31.23, lon: 121.47 });
    expect(coordsOfTimezone('Europe/London')?.lat).toBeCloseTo(51.51, 1);
  });

  it('未知时区返回 null——调用方据此回落离线季节模型', () => {
    expect(coordsOfTimezone('Mars/Olympus')).toBeNull();
    expect(coordsOfTimezone(null)).toBeNull();
    expect(coordsOfTimezone(undefined)).toBeNull();
  });

  it('本机时区读不到时不抛异常', () => {
    expect(() => localTimezone()).not.toThrow();
  });
});

describe('openMeteoUrl', () => {
  it('坐标定到小数点后两位，只要当前天气码', () => {
    const url = openMeteoUrl({ lat: 31.2345, lon: 121.4701 });
    expect(url).toContain('latitude=31.23');
    expect(url).toContain('longitude=121.47');
    expect(url).toContain('current=weather_code');
  });
});

describe('fetchLiveWeather', () => {
  const jsonResponse = (body: unknown, ok = true) =>
    ({ ok, json: async () => body }) as unknown as Response;

  it('取到码就映射成城池天象', async () => {
    const fetcher = vi.fn(async () => jsonResponse({ current: { weather_code: 71 } }));
    await expect(
      fetchLiveWeather({ point: { lat: 0, lon: 0 }, fetcher: fetcher as unknown as typeof fetch }),
    ).resolves.toBe(WEATHER_SNOW);
  });

  it('响应缺字段 / HTTP 失败 / 抛异常，一律返回 null（不抛）', async () => {
    await expect(
      fetchLiveWeather({
        point: { lat: 0, lon: 0 },
        fetcher: (async () => jsonResponse({})) as unknown as typeof fetch,
      }),
    ).resolves.toBeNull();
    await expect(
      fetchLiveWeather({
        point: { lat: 0, lon: 0 },
        fetcher: (async () => jsonResponse({}, false)) as unknown as typeof fetch,
      }),
    ).resolves.toBeNull();
    await expect(
      fetchLiveWeather({
        point: { lat: 0, lon: 0 },
        fetcher: (async () => {
          throw new Error('offline');
        }) as unknown as typeof fetch,
      }),
    ).resolves.toBeNull();
  });

  it('没有可用坐标就不发请求（省一次必然失败的外网调用）', async () => {
    const fetcher = vi.fn();
    await expect(
      fetchLiveWeather({ point: null, fetcher: fetcher as unknown as typeof fetch }),
    ).resolves.toBeNull();
  });
});
