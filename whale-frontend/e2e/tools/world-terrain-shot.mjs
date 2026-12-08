/**
 * 地形地面实拍：给"降网格分段"留可比的证据（P5.3 第四片）。
 *
 * <p>地面是 760×760 米、200×200 段的顶点色平面网格，单张几何 2.15MB、8 万三角，
 * 是场景里最大的一块"按规格生成"的几何。降分段是唯一能直接砍它的手段，但地面
 * 没有贴图，**所有层理都靠顶点色 + 顶点高度**，采样一稀，田块与山脊就会变样。
 * 所以改之前先钉两个机位：</p>
 * <ul>
 *   <li><b>天际线</b>：站城南草地平视南岭主脉——高度采样稀了会露折线；</li>
 *   <li><b>地面近景</b>：城内草地低头看脚下——顶点色噪声（30 米波长）稀了会糊成一片。</li>
 * </ul>
 *
 * <p>出发点都在城内（`max(|x|,|z|) &lt; 96` 地面恒 0），不依赖任何 landmark，
 * 换城布局也不用重算坐标。时辰钉 12:00、天气 clear，否则昼夜推进会让两张图自然不同。</p>
 *
 * <p>用法（先起 preview）：`OUT=tmp/terrain/s200 node tools/world-terrain-shot.mjs`
 * 出 `s200-skyline.png` / `s200-ground.png`；比图用
 * `magick compare -metric RMSE a.png b.png null:`。</p>
 */
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const BASE = (process.env.BASE || 'http://127.0.0.1:8125/world/') + '?debug=1&guest=1&weather=clear';
const PREFIX = process.env.OUT || 'tmp/terrain/shot';
mkdirSync(dirname(PREFIX), { recursive: true });

/** 机位：[名字, 相机xyz, 注视点xyz]。都在城外空地上，避开出生点与建筑遮挡 */
const SHOTS = [
  ['skyline', [0, 30, 120], [0, 34, 340]],
  ['aerial', [0, 120, 60], [0, 0, 300]],
  ['ground', [-60, 2.2, 130], [-60, 0.3, 146]],
];

const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'msedge' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.addInitScript(() => {
  localStorage.setItem(
    'bww.avatar.v1',
    JSON.stringify({ name: '地形', robe: '#3f8fce', beard: false }),
  );
});

await page.goto(BASE, { waitUntil: 'load' });
await page.waitForFunction(() => window.__bwwPerf?.().frames > 20, null, { timeout: 120_000 });
/* 时间相位 0.5 = 正午、季节 0 = 春：`__bwwSetTime` 收的是 0..1 的日相位，不是小时数
   （传 12 会被当 12 天相位，落在子夜——踩过一次） */
await page.evaluate(() => {
  window.__bwwSetTime?.(0.5);
  window.__bwwSetSeason?.(0);
});
await page.waitForTimeout(1500);

for (const [name, from, at] of SHOTS) {
  await page.evaluate(([a, b]) => window.__bwwFreeCam(...a, ...b), [from, at]);
  await page.waitForTimeout(2000);
  const file = `${PREFIX}-${name}.png`;
  await page.screenshot({ path: file });
  console.log(`shot ${name} → ${file}`);
}

/* 树是**每次加载随机撒的**（两次截图里树的位置完全不同），直接比 RMSE 量到的是树的位移
   而不是地面。所以再拍一组「拔掉树」的：`prop-tree-trunk` / `prop-tree-leaf` 是全城的
   两个实例网格，名字一撤，剩下的像素才全部属于地形。 */
await page.evaluate(() => window.__bwwSetVisible?.('prop-tree', false));
await page.waitForTimeout(1500);
for (const [name, from, at] of SHOTS) {
  await page.evaluate(([a, b]) => window.__bwwFreeCam(...a, ...b), [from, at]);
  await page.waitForTimeout(1500);
  const file = `${PREFIX}-${name}-bare.png`;
  await page.screenshot({ path: file });
  console.log(`shot ${name}-bare → ${file}`);
}

/* 顺带把地面几何的字节数与三角数报出来：改分段前后这两个数要跟着动 */
const ground = await page.evaluate(() => {
  const budget = window.__bwwBudget('city-ground');
  return { bytes: budget.totalBytes, top: budget.top };
});
console.log('city-ground', JSON.stringify(ground));
if (errors.length > 0) throw new Error(`pageerror：${errors.join(' | ')}`);
await browser.close();
