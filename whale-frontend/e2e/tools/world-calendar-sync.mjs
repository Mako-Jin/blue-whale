/**
 * 季候 / 天象「与现实同步」的端到端验收。
 *
 * 断言全是可观察行为，不看实现：
 *   1. 进城季候 = 现实日期按节气分界的季候；天象来源是「自动」（离线季节模型）；
 *   2. 静置几秒天象不自己乱跳（同一时段恒定，不会每帧随机）；
 *   3. 点「时节」牌子：首点接管成手动（春），再点逐档走到冬，最后一下交还自动；
 *   4. 点「天象」牌子：同样能接管、能循环、能交还自动；
 *   5. `?season=冬&weather=雪` 直接钉住 = 调试场景（截图与回归都用这条）；
 *   6. 探针 `__bwwSetSeason(null)` / `__bwwSetWeather(null)` 能交还现实。
 *
 * 用法（先起 preview；必须带 guest=1，否则停在登录落地页）：
 *   pnpm -C whale-frontend/platform-apps/whale-world exec vite preview --port 8125
 *   BASE=http://127.0.0.1:8125/world/ node e2e/tools/world-calendar-sync.mjs
 */
import { chromium } from '@playwright/test';

const BASE = process.env.BASE || 'http://127.0.0.1:8125/world/';
/** BASE 允许自带查询串（本机要 `?guest=1` 才是游客态）；已带 ? 时用 & 续接，
    否则会拼出 world/?guest=1?debug=1，把 debug 吞进 guest 的值里、探针全不存在。 */
const SEP = BASE.includes('?') ? '&' : '?';
const SEASONS = ['春', '夏', '秋', '冬'];
const WEATHER = ['晴', '雨', '雪', '雾'];

/** 现实日期 → 季候（与 world-calendar.ts 同一套节气分界；这里手写是为了不被同源 bug 骗过） */
const realSeason = () => {
  const d = new Date();
  const md = (d.getMonth() + 1) * 100 + d.getDate();
  if (md >= 1107 || md < 204) return 3;
  if (md < 505) return 0;
  if (md < 807) return 1;
  return 2;
};

const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const fails = [];
const ok = (cond, msg) => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${msg}`);
  if (!cond) fails.push(msg);
};
const climate = () => page.evaluate(() => window.__bwwClimate());
const btnLabel = (action) =>
  page.evaluate((a) => document.querySelector(`[data-action="${a}"]`)?.textContent?.trim() ?? '', action);
const toast = () =>
  page.evaluate(() => (document.getElementById('bww-toast')?.textContent ?? '').replace(/\s+/g, ' '));

/** 点牌子：进城默认开着角色面板会压住工具栏，先 Escape 再 force 点（委托在 uiRoot 上） */
const clickPlaque = async (action) => {
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);
  await page.locator(`[data-action="${action}"]`).click({ force: true });
  await page.waitForTimeout(250);
};

try {
  /* ---------------------------------------------------------- [1] 进城即现实 */
  console.log('\n[1] 进城：季候与天象跟随现实');
  await page.goto(`${BASE}${SEP}debug=1&guest=1`, { waitUntil: 'load' });
  await page.waitForFunction(() => typeof window.__bwwClimate === 'function', { timeout: 60000 });
  await page.waitForTimeout(2600);

  const c0 = await climate();
  const expectSeason = realSeason();
  console.log(`现实季候=${SEASONS[expectSeason]}  城内 season=${c0.season}(${SEASONS[c0.season]})`);
  ok(c0.season === expectSeason, `季候与现实日期一致（${SEASONS[c0.season]}）`);
  ok(c0.seasonSource === 'auto', `季候来源为自动（${c0.seasonSource}）`);
  ok(c0.weatherSource === 'auto', `天象来源为自动（离线季节模型，${c0.weatherSource}）`);
  ok(c0.weather >= 0 && c0.weather <= 3, `天象是合法档位（${WEATHER[c0.weather]}）`);
  ok((await btnLabel('season')).includes('自动'), `时节牌子标出自动档：${await btnLabel('season')}`);
  ok((await btnLabel('weather')).includes('自动'), `天象牌子标出自动档：${await btnLabel('weather')}`);

  /* --------------------------------------------------- [2] 同一时段不自己乱跳 */
  console.log('\n[2] 静置 4 秒：天象不会每帧/每秒乱跳');
  const c1 = await climate();
  await page.waitForTimeout(4000);
  const c2 = await climate();
  ok(c1.weather === c2.weather, `静置后天象不变（${WEATHER[c1.weather]} → ${WEATHER[c2.weather]}）`);
  ok(c1.slot === c2.slot, '仍在同一时段（3 小时一班）');

  /* ------------------------------------------------------- [3] 时节牌子循环 */
  console.log('\n[3] 点「时节」牌子：接管手动 → 逐档 → 交还自动');
  await clickPlaque('season');
  const s1 = await climate();
  ok(s1.season === 0 && s1.seasonSource === 'manual', `首点接管成手动·春（${SEASONS[s1.season]}）`);
  ok(!(await btnLabel('season')).includes('自动'), `手动档不再标「自动」：${await btnLabel('season')}`);
  ok(/时节|Season/.test(await toast()), '换季有提示');

  const walk = [];
  for (let i = 0; i < 3; i++) {
    await clickPlaque('season');
    walk.push((await climate()).season);
  }
  ok(walk.join(',') === '1,2,3', `逐档走到夏秋冬（${walk.map((s) => SEASONS[s]).join(' → ')}）`);

  await clickPlaque('season');
  const sAuto = await climate();
  ok(sAuto.seasonSource === 'auto', `第五下交还自动（${sAuto.seasonSource}）`);
  ok(sAuto.season === expectSeason, `交还后回到现实季候（${SEASONS[sAuto.season]}）`);

  /* ------------------------------------------------------- [4] 天象牌子循环 */
  console.log('\n[4] 点「天象」牌子：接管 → 逐档 → 交还自动');
  await clickPlaque('weather');
  const w1 = await climate();
  ok(w1.weather === 0 && w1.weatherSource === 'manual', `首点接管成手动·晴（${WEATHER[w1.weather]}）`);
  await clickPlaque('weather');
  ok((await climate()).weather === 1, '再点转雨');
  await clickPlaque('weather');
  ok((await climate()).weather === 2, '再点转雪');
  await clickPlaque('weather');
  ok((await climate()).weather === 3, '再点转雾');
  await clickPlaque('weather');
  const wAuto = await climate();
  ok(wAuto.weatherSource === 'auto', `雾之后再点交还自动（${wAuto.weatherSource}）`);

  /* ------------------------------------------------------ [5] 探针钉 / 解钉 */
  console.log('\n[5] 探针：钉住季候与天象，再解钉回现实');
  await page.evaluate(() => window.__bwwSetSeason(2));
  await page.evaluate(() => window.__bwwSetWeather(2));
  await page.waitForTimeout(600);
  const pinned = await climate();
  ok(pinned.season === 2 && pinned.seasonSource === 'manual', '探针钉住季候=秋');
  ok(pinned.weather === 2 && pinned.weatherSource === 'manual', '探针钉住天象=雪（渐变量已顶到位）');
  ok((await btnLabel('weather')).includes('雪'), `牌子跟着变：${await btnLabel('weather')}`);

  await page.evaluate(() => window.__bwwSetSeason(null));
  await page.evaluate(() => window.__bwwSetWeather(null));
  await page.waitForTimeout(600);
  const unpinned = await climate();
  ok(unpinned.season === expectSeason && unpinned.seasonSource === 'auto', '解钉后季候回到现实');
  ok(unpinned.weatherSource === 'auto', '解钉后天象回到自动');

  /* ------------------------------------------- [6] URL 参数 = 确定的调试场景 */
  console.log('\n[6] ?season=冬&weather=雪：直接钉住，调试场景可复现');
  await page.goto(`${BASE}${SEP}debug=1&guest=1&season=%E5%86%AC&weather=%E9%9B%AA`, {
    waitUntil: 'load',
  });
  await page.waitForFunction(() => typeof window.__bwwClimate === 'function', { timeout: 60000 });
  await page.waitForTimeout(2600);
  const dbg = await climate();
  ok(dbg.season === 3 && dbg.seasonSource === 'manual', `URL 钉住季候=冬（${dbg.season}）`);
  ok(dbg.weather === 2 && dbg.weatherSource === 'manual', `URL 钉住天象=雪（${dbg.weather}）`);
  ok((await btnLabel('season')).includes('冬'), `时节牌子显示冬：${await btnLabel('season')}`);
  ok((await btnLabel('weather')).includes('雪'), `天象牌子显示雪：${await btnLabel('weather')}`);
  /* 钉住之后不许被自动档偷改：静置跨过一次 syncCalendar 再看 */
  await page.waitForTimeout(2500);
  const dbg2 = await climate();
  ok(dbg2.season === 3 && dbg2.weather === 2, '静置后钉住的值没有被自动档覆盖');

  /* 截图：先收掉角色面板（访客档首次进城会自动弹）、把相位钉在午后——
     验收看的是冬景的树色与地面，不是面板。 */
  await page.keyboard.press('Escape');
  await page.evaluate(() => window.__bwwSetTime(0.42));
  await page.waitForTimeout(1800);
  await page.screenshot({ path: process.env.SHOT || 'tmp/world-calendar-sync.png' });
} catch (e) {
  console.error('EXCEPTION', String(e));
  fails.push(String(e));
} finally {
  await browser.close();
}

console.log(
  fails.length === 0 ? 'CALENDAR-SYNC-PASS' : `CALENDAR-SYNC-FAIL\n  - ${fails.join('\n  - ')}`,
);
process.exit(fails.length === 0 ? 0 : 1);
