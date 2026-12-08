/**
 * 走查：殿内拨灯（P5.1 第四片）。按需跑，不进常规回归。
 *
 * <p>不看内部结构，只看**画面亮不亮**：站到右侧灯架前按 E，整间厅的平均亮度应明显下降，
 * 再按一次回到原样。这条链（键位 → city.ts 的开关 → interior-lights）单测只能测两端，
 * 中间那跳只有真页面能证。前置：`vite preview --port 8125` 已起。
 *
 * <p>实测：118.03 → 46.29 → 101.35（灭灯 Δ71.7、复原 Δ55.1）。</p>
 */
import { chromium } from '@playwright/test';

const BASE = (process.env.BASE || 'http://127.0.0.1:8125/world/') + '?debug=1&guest=1&weather=clear';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));

await page.goto(BASE, { waitUntil: 'load' });
await page.waitForFunction(() => window.__bwwPerf?.().frames > 10, null, { timeout: 120000 });

await page.evaluate(() => window.__bwwEnterHall?.());
await page.waitForFunction(() => document.body.classList.contains('bww-indoor'), null, {
  timeout: 60000,
});

/** 在渲染帧内把 WebGL 画面抄到 2D canvas 上取平均亮度（rAF 内 drawImage 才有内容） */
const meanLuma = () =>
  page.evaluate(
    () =>
      new Promise((resolve) => {
        requestAnimationFrame(() => {
          const src = document.querySelector('canvas');
          if (!src) return resolve(-1);
          const off = document.createElement('canvas');
          off.width = 320;
          off.height = 200;
          const ctx = off.getContext('2d');
          ctx.drawImage(src, 0, 0, off.width, off.height);
          const data = ctx.getImageData(0, 0, off.width, off.height).data;
          let sum = 0;
          for (let i = 0; i < data.length; i += 4) {
            sum += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
          }
          resolve(sum / (data.length / 4));
        });
      }),
  );

const before = await meanLuma();
console.log('拨灯前平均亮度', before.toFixed(2));
if (before <= 0) throw new Error('没取到画面（canvas 为空）');

// 站到右灯架旁：厅驻地在 (0, 400, 600)，灯架局部 (5.6, -1.2)，站它南侧 1.4 米
const ORIGIN_Z = 600;
const spot = { x: 5.6, z: ORIGIN_Z + -1.2 + 1.4 };
await page.evaluate((p) => window.__bwwIndoorWarp?.(p.x, p.z), spot);
await page.waitForTimeout(600);
await page.keyboard.press('KeyE');
await page.waitForTimeout(800);
const off = await meanLuma();
console.log('拨灯后平均亮度', off.toFixed(2));

await page.keyboard.press('KeyE');
await page.waitForTimeout(800);
const back = await meanLuma();
console.log('再按一次平均亮度', back.toFixed(2));

await page.screenshot({ path: 'test-results/indoor-lamp-off.png' });

const dropped = before - off;
const restored = back - off;
console.log(`Δ灭灯 ${dropped.toFixed(2)} / Δ复原 ${restored.toFixed(2)}`);
if (errors.length > 0) throw new Error(`pageerror：${errors.join(' | ')}`);
if (!(dropped > 1.5 && restored > 1.5)) {
  throw new Error('按 E 没让画面明显变暗/复原：拨灯链路可能没接上（或被家具交互抢了）');
}
console.log('PASS 殿内拨灯：按 E 变暗、再按复原，无 pageerror');
await browser.close();
