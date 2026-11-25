/** P5 诊断：DC 构成（byRoot/byType/阴影/材质复用）+ fps，固定出生点静置采样 */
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
  localStorage.setItem('bww.avatar.v1', JSON.stringify({ name: '诊断', robe: '#3f8fce', beard: false }));
});
await page.goto(BASE, { waitUntil: 'load' });
await sleep(12000);

const rounds = [];
for (let i = 0; i < 3; i++) {
  rounds.push(await page.evaluate(() => window.__bwwPerf()));
  await sleep(500);
}
const pick = (k) => median(rounds.map((r) => r[k]));
console.log('PERF:', JSON.stringify({ fps: pick('fps'), dc: pick('drawCalls'), tri: pick('triangles'), lvl: rounds[0].tuneLevel, jsMs: pick('jsMs') }));

const scene = await page.evaluate(() => window.__bwwScene());
console.log('SCENE-STATS:', JSON.stringify({
  meshes: scene.meshes, instanced: scene.instanced, instances: scene.instances,
  shadowCasters: scene.shadowCasters,
  geometryReuse: scene.geometryReuse, materialReuse: scene.materialReuse,
}));
console.log('BY-ROOT:', JSON.stringify(scene.byRoot));
console.log('BY-ROOT-CHILD:', JSON.stringify(scene.byRootChild));
console.log('BY-TYPE:', JSON.stringify(scene.byType));
console.log('ASSETS:', JSON.stringify(scene.assets));
await browser.close();
