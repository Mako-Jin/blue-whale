/**
 * 屏风距离收放的可编程验收（不是"看图说话"）。
 *
 * <p>背景：CSS3D 元素永远画在 WebGL 之上、不做深度测试，31 块屏风若常显，
 * 站在出生点就能看到十几块米色纸板穿过城墙浮在半空。修法是按水平距离
 * 淡入/隐藏（见 screen.ts 的 SCREEN_VISIBLE_FAR）。</p>
 *
 * <p>这里量三件事：</p>
 * <ol>
 *   <li>出生点静止时，可见（opacity &gt; 0.05）的屏风不超过 {@link MAX_VISIBLE} 块；</li>
 *   <li>被收起的屏风 pointer-events 必须是 none（否则会点到"空气"）；</li>
 *   <li>走近一块被收起的屏风，它必须重新显现（不能一收就不回来）。</li>
 * </ol>
 *
 * <p>用法：`pnpm --filter whale-world dev -- --port 8124` 起服后
 * `node tools/world-screen-fade.mjs`。退出码 0 = 通过。</p>
 */
import { chromium } from '@playwright/test';

const BASE = process.env.BASE ?? 'http://127.0.0.1:8124/world/?debug=1';
const OUT = process.env.OUT ?? 'F:/blue-whale/tmp/screen-fade';
const MAX_VISIBLE = Number(process.env.MAX_VISIBLE ?? 4);

const browser = await chromium.launch({
  channel: 'msedge',
  args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 1,
});

const errors = [];
page.on('pageerror', (err) => errors.push(`PAGEERROR: ${err.message}`));

await page.addInitScript(() => {
  try {
    window.localStorage.setItem('bww.avatar.v1', JSON.stringify({ name: '舰长' }));
  } catch {
    /* 隐私模式忽略 */
  }
});

await page.goto(BASE, { waitUntil: 'load', timeout: 60000 });
await page.waitForTimeout(7000);

/** 读出所有屏风的淡入状态（opacity 为空字符串 = 1，是"完全显示"的快路径） */
const readScreens = () =>
  page.evaluate(() =>
    [...document.querySelectorAll('.bws-screen')].map((el) => ({
      id: el.dataset.screenId,
      fade: el.style.opacity === '' ? 1 : Number(el.style.opacity),
      pe: el.style.pointerEvents || 'auto',
    })),
  );

const atSpawn = await readScreens();
const visible = atSpawn.filter((s) => s.fade > 0.05);
const badPointer = atSpawn.filter((s) => s.fade === 0 && s.pe !== 'none');

await page.screenshot({ path: `${OUT}-spawn.png` });

let walkBack = null;
const hidden = atSpawn.filter((s) => s.fade === 0);
if (hidden.length > 0) {
  /* 用探针直接站到一块被收起的屏风前（户部殿前 15.2,64.6 偏南 6 米）。
     按 W 走不可靠：出生点正前方是内城墙，走 6 秒可能还在门口打转。 */
  const target = 'hubu-erp';
  await page.evaluate(() => {
    const warp = window.__bwwWarp;
    if (warp) warp(15.2, 58.5);
  });
  await page.waitForTimeout(1200);
  const after = await readScreens();
  walkBack = { target, screens: after };
  await page.screenshot({ path: `${OUT}-walk.png` });
}

await browser.close();

const failures = [];
if (visible.length > MAX_VISIBLE) {
  failures.push(
    `出生点可见屏风 ${visible.length} 块 > 上限 ${MAX_VISIBLE}：${visible.map((s) => s.id).join(',')}`,
  );
}
if (badPointer.length > 0) {
  failures.push(`隐藏屏风仍可点击：${badPointer.map((s) => s.id).join(',')}`);
}
if (atSpawn.length === 0) {
  failures.push('一块屏风都没找到（选择器或屏风层没起来）');
}
if (walkBack) {
  const revived = walkBack.screens.find((s) => s.id === walkBack.target);
  if (!revived || revived.fade <= 0.05) {
    failures.push(`走近 ${walkBack.target} 后它仍未显现（fade=${revived?.fade}）`);
  }
}
if (errors.length > 0) {
  failures.push(`页面报错：${errors.join(' | ')}`);
}

console.log(
  JSON.stringify(
    {
      total: atSpawn.length,
      visibleAtSpawn: visible.map((s) => s.id),
      hiddenCount: hidden.length,
      revivedAfterWalk: walkBack ? walkBack.screens.filter((s) => s.fade > 0.05).length : null,
      failures,
    },
    null,
    2,
  ),
);
process.exit(failures.length === 0 ? 0 : 1);
