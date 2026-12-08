/**
 * 走查：殿内亮度分级（P5.1 收口）。按需跑，不进常规回归。
 *
 * <p>同分区、同机位，只差主题里的 `brightness`：数枢殿（默认 1）应明显亮于
 * 藏书阁 / 典籍阁（0.8）。用画面平均亮度比，而不是读光源强度——看的是"玩家眼睛
 * 看到的效果"，顺带证明配的系数真的走到了灯上。观星台（0.7）属外城、灯色不同，
 * 比值不公平，此处不比；它的系数由 `interior-themes.test.ts` 钉住。
 *
 * <p>实测：113.70 / 96.15 / 96.14 → 0.846 / 0.846。
 *
 * <p>前置：`vite preview --port 8125` 已起。</p>
 */
import { chromium } from '@playwright/test';

const BASE = (process.env.BASE || 'http://127.0.0.1:8125/world/') + '?debug=1&guest=1&weather=clear';

/** 殿名 → 期望的相对亮度（默认 1 的殿不列） */
const HALLS = [
  { key: 'shushu-hall', label: '数枢殿（1.0）' },
  { key: 'cangshu-hall', label: '藏书阁（0.8）' },
  { key: 'dianji-pavilion', label: '典籍阁（0.8）' },
];

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));

/** rAF 内把 WebGL 画面抄进 2D canvas 取平均亮度（此时绘制缓冲还没被合成清掉） */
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

const results = [];
for (const hall of HALLS) {
  // 换殿用整页重载：`exitHall` 受 busy 保护（过场动画期间不响应），脚本里硬等会超时
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__bwwPerf?.().frames > 10, null, { timeout: 120000 });
  const entered = await page.evaluate((key) => window.__bwwEnterHall?.(key), hall.key);
  if (!entered) throw new Error(`进不去 ${hall.key}`);
  await page.waitForFunction(() => document.body.classList.contains('bww-indoor'), null, {
    timeout: 60000,
  });
  // 同一个机位：公案前 2 米、面朝屏风（驻地 z=600，厅进深 14）
  await page.evaluate(() => window.__bwwIndoorWarp?.(0, 596));
  await page.waitForTimeout(1200);
  const luma = await meanLuma();
  results.push({ ...hall, luma });
  console.log(`${hall.label}  平均亮度 ${luma.toFixed(2)}`);
}

const base = results[0].luma;
for (const r of results.slice(1)) {
  const ratio = r.luma / base;
  console.log(`${r.key} / shushu-hall = ${ratio.toFixed(3)}`);
  if (!(ratio < 0.97)) {
    throw new Error(`${r.key} 没有变暗（比值 ${ratio.toFixed(3)}，应 < 0.97）`);
  }
}
if (errors.length > 0) throw new Error(`pageerror：${errors.join(' | ')}`);
console.log('PASS 亮度分级生效：藏书阁与典籍阁都明显暗于数枢殿（观星台在外城，灯色不同，不参与比值）');
await browser.close();
