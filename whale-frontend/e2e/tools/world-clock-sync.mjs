/**
 * 城池时钟「与现实同步」的端到端验收。
 *
 * 断言全是可观察行为，不看实现：
 *   1. 进城那一刻 HUD 时辰 = 本机墙钟（±1 分钟）；
 *   2. 静置 62 秒只走 1~2 分钟（旧版 150 秒一天，这一刻会走约 10 小时）；
 *   3. 点「时辰」牌子切疾行，10 秒内跨过 ≥1 小时；再点回实时，钟面回到墙钟。
 *
 * 用法（先起 preview；必须带 guest=1，否则停在登录落地页）：
 *   pnpm -C whale-frontend/platform-apps/whale-world exec vite preview --port 8125
 *   BASE=http://127.0.0.1:8125/world/ node e2e/tools/world-clock-sync.mjs
 */
import { chromium } from '@playwright/test';

const BASE = process.env.BASE || 'http://127.0.0.1:8125/world/';
/** BASE 允许自带查询串（本机要 `?guest=1` 才是游客态）；已带 ? 时用 & 续接，
    否则会拼出 world/?guest=1?debug=1，把 debug 吞进 guest 的值里、探针全不存在。 */
const SEP = BASE.includes('?') ? '&' : '?';

const readClock = (page) => page.locator('#bww-hud-time').innerText();
/** "午时 · 12:34" -> 754 分钟（0..1439） */
const toMinutes = (text) => {
  const m = text.match(/(\d{1,2}):(\d{2})/);
  if (!m) throw new Error(`钟面读不出时分：${text}`);
  return Number(m[1]) * 60 + Number(m[2]);
};
const nowMinutes = () => {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
};
const diffMin = (a, b) => {
  const d = Math.abs(a - b);
  return Math.min(d, 1440 - d);
};

const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const fails = [];
const ok = (cond, msg) => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${msg}`);
  if (!cond) fails.push(msg);
};

try {
  await page.goto(`${BASE}${SEP}debug=1&guest=1`, { waitUntil: 'load' });
  await page.waitForFunction(() => typeof window.__bwwPerf === 'function', { timeout: 60000 });
  await page.waitForTimeout(3000);

  const t0 = await readClock(page);
  const wall0 = nowMinutes();
  const pad = (n) => String(n).padStart(2, '0');
  console.log(`进城钟面：${t0}   墙钟：${pad(Math.floor(wall0 / 60))}:${pad(wall0 % 60)}`);
  ok(diffMin(toMinutes(t0), wall0) <= 1, `进城钟面与现实一致（${t0}）`);

  console.log('静置 62 秒…');
  await page.waitForTimeout(62_000);
  const t1 = await readClock(page);
  const d1 = (toMinutes(t1) - toMinutes(t0) + 1440) % 1440;
  console.log(`62 秒后钟面：${t1}（走了 ${d1} 分钟）`);
  ok(d1 === 1 || d1 === 2, `62 秒只走 1~2 分钟（实测 ${d1}）——实时档生效`);
  ok(diffMin(toMinutes(t1), nowMinutes()) <= 1, `静置后仍与现实对齐（${t1}）`);

  /* 进城默认会开着角色面板，压住工具栏；先收面板再点牌子（点不到就 force，
     牌子点击是委托在 uiRoot 上的，dispatch 一样能触发）。 */
  const speedBtn = page.locator('[data-action="speed"]');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  const labelBefore = (await speedBtn.innerText()).trim();
  await speedBtn.click({ force: true });
  await page.waitForTimeout(300);
  const labelFast = (await speedBtn.innerText()).trim();
  await page.waitForTimeout(10_000);
  const t2 = await readClock(page);
  const d2 = (toMinutes(t2) - toMinutes(t1) + 1440) % 1440;
  console.log(`疾行 10 秒：${t1} -> ${t2}（走了 ${d2} 分钟），牌子 ${labelBefore} -> ${labelFast}`);
  ok(/疾行|Fast/i.test(labelFast), `牌子切到疾行：${labelFast}`);
  ok(d2 >= 60, `疾行 10 秒走了 ${d2} 分钟（应 ≥60）`);

  await speedBtn.click({ force: true });
  await page.waitForTimeout(1500);
  const t3 = await readClock(page);
  const labelReal = (await speedBtn.innerText()).trim();
  console.log(`切回实时：${t3}，牌子 ${labelReal}`);
  ok(/实时|Real/i.test(labelReal), `牌子切回实时：${labelReal}`);
  ok(diffMin(toMinutes(t3), nowMinutes()) <= 1, `切回实时后钟面对齐墙钟（${t3}）`);

  /* 截图/e2e 依赖的相位探针：设值 = 钉住不动（实时档每帧取墙钟，不钉就白设），
     null = 解钉回现实。老脚本 world-p3-night / world-p8-profile 都吃这条。 */
  await page.evaluate(() => window.__bwwSetTime(0.92));
  await page.waitForTimeout(2500);
  const tPin = await readClock(page);
  ok(/2[12]:\d\d/.test(tPin), `探针钉住相位不动（${tPin}，设的 0.92≈22:04）`);
  await page.evaluate(() => window.__bwwSetTime(null));
  await page.waitForTimeout(1200);
  const tUnpin = await readClock(page);
  ok(diffMin(toMinutes(tUnpin), nowMinutes()) <= 1, `解钉后回到现实（${tUnpin}）`);

  await page.screenshot({ path: process.env.SHOT || 'tmp/world-clock-sync.png' });
} catch (e) {
  console.error('EXCEPTION', String(e));
  fails.push(String(e));
} finally {
  await browser.close();
}

console.log(fails.length === 0 ? 'CLOCK-SYNC-PASS' : `CLOCK-SYNC-FAIL\n  - ${fails.join('\n  - ')}`);
process.exit(fails.length === 0 ? 0 : 1);
