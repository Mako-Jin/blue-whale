/** P5 A/B：运行时量化各块 DC/fps 贡献——角色族 / 牌匾艺术字 / 阴影贴图 */
import { chromium } from '@playwright/test';

const BASE = (process.env.BASE || 'http://127.0.0.1:8125/world/') + '?debug=1';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};

const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  localStorage.setItem('bww.avatar.v1', JSON.stringify({ name: 'AB', robe: '#3f8fce', beard: false }));
});
await page.goto(BASE, { waitUntil: 'load' });
await sleep(11000);

async function sample(label) {
  await sleep(5200); // 跳过材质重编译顿帧 + EWMA 部分收敛
  const rounds = [];
  for (let i = 0; i < 3; i++) {
    rounds.push(await page.evaluate(() => window.__bwwPerf()));
    await sleep(500);
  }
  const pick = (k) => median(rounds.map((r) => r[k]));
  console.log(`[${label}]`, JSON.stringify({ fps: pick('fps'), dc: pick('drawCalls'), tri: pick('triangles') }));
}

const hide = (names, v) => page.evaluate(([ns, vis]) => ns.map((n) => window.__bwwSetVisible(n, vis)), [names, v]);

await sample('baseline');
await hide(['bww-npcs', 'bww-avatar', 'bww-peer'], false);
await sample('chars-off');
await hide(['bww-npcs', 'bww-avatar', 'bww-peer'], true);
await hide(['bww-glyphs'], false);
await sample('glyphs-off');
await hide(['bww-glyphs'], true);
await page.evaluate(() => window.__bwwShadowMap(false));
await sample('shadow-off');
await page.evaluate(() => window.__bwwShadowMap(true));
await hide(['bww-npcs', 'bww-avatar', 'bww-peer'], false);
await hide(['bww-glyphs'], false);
await sample('chars+glyphs-off');
await page.evaluate(() => window.__bwwShadowMap(false));
await sample('all-off');
await browser.close();
