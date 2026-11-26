/** P8 真实场景性能剖面：静止 / 走动 / 快速转视角 / 夜晚 四种场景对比。
 * 门禁只测出生点静止；本脚本回答「实际操作时的帧率是否显著低于静止」。
 * 每种场景采样 12 次×0.5s（6s），取 fps 中位数 + DC/tri/档位末值。 */
import { chromium } from '@playwright/test';

const BASE = (process.env.BASE || 'http://127.0.0.1:8125/world/') + '?debug=1';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const median = (a) => {
  const s = [...a].sort((x, y) => x - y);
  return s.length ? s[Math.floor(s.length / 2)] : 0;
};

const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.addInitScript(() => {
  localStorage.setItem('bww.avatar.v1', JSON.stringify({ name: '剖面', robe: '#3f8fce', beard: false }));
});
await page.goto(BASE, { waitUntil: 'load' });
// 等 autoTune 收敛（门禁采样窗 26s）——否则测到的是降档中途的过渡值
await sleep(27000);

async function sample(label, drive) {
  const fps = [];
  let last = null;
  for (let i = 0; i < 12; i++) {
    if (drive) await drive(i);
    last = await page.evaluate(() => window.__bwwPerf());
    fps.push(last.fps);
    await sleep(500);
  }
  const r = {
    scene: label,
    fpsMed: median(fps),
    fpsMin: Math.min(...fps).toFixed(1),
    fpsMax: Math.max(...fps).toFixed(1),
    dc: last.drawCalls,
    tri: last.triangles,
    lvl: last.tuneLevel,
    dpr: last.dpr,
    jsMs: last.jsMs,
  };
  console.log(JSON.stringify(r));
  return r;
}

// 1. 静止基线
await sample('still');
// 2. 走动：按住 W 前进（视锥持续变化，走过不同建筑密度区）
await page.keyboard.down('KeyW');
await sample('walk(W)', (i) => (i === 6 ? page.keyboard.press('KeyD') : Promise.resolve()));
await page.keyboard.up('KeyW');
// 3. 快速转视角：拖拽 pointermove 一圈（模拟玩家扫视）
await page.mouse.move(720, 450);
await page.mouse.down();
await sample('look(spin)', (i) => page.mouse.move(720 + Math.sin(i / 12 * Math.PI * 2) * 520, 450, { steps: 3 }));
await page.mouse.up();
// 4. 夜晚：__bwwSetTime(0.92)，灯光/辉光全开
await page.evaluate(() => window.__bwwSetTime(0.92));
await sleep(1000);
await sample('night');
await page.evaluate(() => window.__bwwSetTime(0.5));
// 5. 回到静止复测（确认不掉档卡死、无累积劣化）
await sleep(3000);
await sample('still-again');

console.log('ERRORS:', errors.length ? errors.join(' | ') : 'none');
await browser.close();
