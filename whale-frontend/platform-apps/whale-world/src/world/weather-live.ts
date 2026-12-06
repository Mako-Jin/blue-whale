/**
 * 真实天象（可选，联网）：把当地实时天气映射成城里的晴/雨/雪/雾。
 *
 * <p>默认**不启用**——城池照季节权重走离线模型（见 {@code world-calendar.ts}）。
 * 只有显式开启（`?weather=live` / `__bwwLiveWeather(true)`）才走这里：
 * 一是免得上线就带一个外网依赖，二是没网时不该卡住进城。</p>
 *
 * <p>定位只用**浏览器时区**推近似城市坐标：城市级精度对我们只需要「今天下不下雨」，
 * 不弹定位授权、不读 IP、不传用户数据。时区不在表里就返回 null，调用方回落离线模型。</p>
 */
import { WEATHER_CLEAR, WEATHER_HAZE, WEATHER_RAIN, WEATHER_SNOW } from './climate';

/** 近似坐标（城市中心）。只覆盖常见时区，缺失即回落离线模型。 */
export interface GeoPoint {
  lat: number;
  lon: number;
}

/**
 * 时区 → 近似城市坐标。
 *
 * <p>同一时区覆盖多个城市时取省会/中心城市；误差几百公里对「晴/雨」判定无碍。
 * 中国全境统一 UTC+8，所以各城市时区各自列出——按 Asia/Shanghai 一律取上海
 * 会让乌鲁木齐的雪天被读成上海的阴天。</p>
 */
const TZ_COORDS: Record<string, GeoPoint> = {
  'Asia/Shanghai': { lat: 31.23, lon: 121.47 },
  'Asia/Chongqing': { lat: 29.56, lon: 106.55 },
  'Asia/Urumqi': { lat: 43.83, lon: 87.62 },
  'Asia/Harbin': { lat: 45.75, lon: 126.65 },
  'Asia/Kashgar': { lat: 39.47, lon: 75.99 },
  'Asia/Hong_Kong': { lat: 22.32, lon: 114.17 },
  'Asia/Macau': { lat: 22.2, lon: 113.54 },
  'Asia/Taipei': { lat: 25.03, lon: 121.57 },
  'Asia/Tokyo': { lat: 35.68, lon: 139.69 },
  'Asia/Seoul': { lat: 37.57, lon: 126.98 },
  'Asia/Singapore': { lat: 1.35, lon: 103.82 },
  'Asia/Bangkok': { lat: 13.76, lon: 100.5 },
  'Asia/Kolkata': { lat: 22.57, lon: 88.36 },
  'Asia/Dubai': { lat: 25.2, lon: 55.27 },
  'Europe/London': { lat: 51.51, lon: -0.13 },
  'Europe/Paris': { lat: 48.86, lon: 2.35 },
  'Europe/Berlin': { lat: 52.52, lon: 13.4 },
  'Europe/Moscow': { lat: 55.76, lon: 37.62 },
  'America/New_York': { lat: 40.71, lon: -74.01 },
  'America/Chicago': { lat: 41.88, lon: -87.63 },
  'America/Denver': { lat: 39.74, lon: -104.99 },
  'America/Los_Angeles': { lat: 34.05, lon: -118.24 },
  'America/Sao_Paulo': { lat: -23.55, lon: -46.63 },
  'Australia/Sydney': { lat: -33.87, lon: 151.21 },
  'Pacific/Auckland': { lat: -36.85, lon: 174.76 },
  UTC: { lat: 51.51, lon: -0.13 },
};

/** 浏览器时区名 → 近似坐标；未知时区返回 null（调用方回落离线模型）。 */
export function coordsOfTimezone(tz: string | null | undefined): GeoPoint | null {
  if (!tz) {
    return null;
  }
  return TZ_COORDS[tz] ?? null;
}

/** 本机时区名；取不到（老浏览器/隐私模式）返回 null。 */
export function localTimezone(): string | null {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone ?? null;
  } catch {
    return null;
  }
}

/**
 * WMO 天气码 → 城池天象。
 *
 * <p>open-meteo 用的是 WMO 4677 码表：0–3 晴到阴、45/48 雾、5x 毛毛雨、
 * 6x 雨、7x 雪、8x 阵雨、95–99 雷暴。阴天（3）映射成「雾」——城里没有
 * 「阴」这一档，灰蒙的雾天空最接近；雷暴当大雨处理。</p>
 */
export function weatherOfWmo(code: number): number {
  if (code === 3 || code === 45 || code === 48) {
    return WEATHER_HAZE;
  }
  if ((code >= 51 && code <= 57) || (code >= 61 && code <= 67)) {
    return WEATHER_RAIN;
  }
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
    return WEATHER_SNOW;
  }
  if ((code >= 80 && code <= 82) || (code >= 95 && code <= 99)) {
    return WEATHER_RAIN;
  }
  return WEATHER_CLEAR;
}

/** 只取当前天气码：响应体越小越好，不订阅多余字段。 */
export function openMeteoUrl(point: GeoPoint): string {
  const lat = point.lat.toFixed(2);
  const lon = point.lon.toFixed(2);
  return (
    'https://api.open-meteo.com/v1/forecast' +
    `?latitude=${lat}&longitude=${lon}&current=weather_code&timezone=auto`
  );
}

/** 真实天象刷新间隔（毫秒）：15 分钟足够，别为一场雨每分钟打一次外网。 */
export const LIVE_REFRESH_MS = 900_000;

/** 单次请求超时（毫秒）：超过就当没网，回落离线模型，不拖住任何流程。 */
export const LIVE_TIMEOUT_MS = 4000;

/**
 * 拉一次真实天象。
 *
 * <p>**任何异常都返回 null 而不是抛出**：断网、被墙、接口改字段、CORS 被拦，
 * 都只该让城里退回季节模型，绝不该让天空更新中断或控制台刷红。</p>
 */
export async function fetchLiveWeather(
  options: {
    point?: GeoPoint | null;
    timeoutMs?: number;
    fetcher?: typeof fetch;
  } = {},
): Promise<number | null> {
  /* 显式传 null = 明确「没有坐标」（测试与调用方要能钉住这一点）；
     不传才按时区去推。用 ?? 会把 null 也当成「没传」，白白打一次必然失败的请求。 */
  const point = options.point === undefined ? coordsOfTimezone(localTimezone()) : options.point;
  if (!point) {
    return null;
  }
  const fetcher = options.fetcher ?? (typeof fetch === 'function' ? fetch : null);
  if (!fetcher) {
    return null;
  }
  const timeoutMs = options.timeoutMs ?? LIVE_TIMEOUT_MS;
  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = setTimeout(() => controller?.abort(), timeoutMs);
  try {
    const res = await fetcher(openMeteoUrl(point), {
      signal: controller?.signal,
      // 与城池同源策略无关：接口公开允许跨域，这里只是不带凭据
      credentials: 'omit',
    });
    if (!res.ok) {
      return null;
    }
    const body = (await res.json()) as { current?: { weather_code?: number } };
    const code = body.current?.weather_code;
    return typeof code === 'number' ? weatherOfWmo(code) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
