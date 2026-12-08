/**
 * 匾额贴图实拍：同一机位、同一时辰，给"降分辨率前后"留可比的证据（P5.3 第二片）。
 *
 * <p>为什么要有这支脚本：匾额贴图是城中资产的大头（`plaque-gold-*` 单张 4.32MB，
 * 五座城门 21.6MB）。降它的分辨率是**唯一一处会改变玩家所见像素**的优化，所以不能
 * 只靠"看起来没差"——得在同一机位拍前后两张，再按里程碑像素比。</p>
 *
 * <p>机位选的是**玩家真能到的最近距离**（门洞下抬头，约 12 米），不是自由相机贴脸：
 * 贴脸能看出差别，但玩家永远到不了那个位置，拿它当判据只会挡住本来该做的优化。</p>
 *
 * <p>用法（先起 preview）：`OUT=tmp/plaque/before node tools/world-plaque-shot.mjs`
 * 产出 `before-d12.png` / `before-d20.png`。时辰钉在**正午**（`__bwwSetTime` 收的是
 * 0..1 的日相位，0.5 = 正午）、天气 clear，否则昼夜推进会让两张图自然不同。</p>
 */
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const BASE = (process.env.BASE || 'http://127.0.0.1:8125/world/') + '?debug=1&guest=1&weather=clear';
const PREFIX = process.env.OUT || 'tmp/plaque/shot';
mkdirSync(dirname(PREFIX), { recursive: true });

const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'msedge' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.addInitScript(() => {
  localStorage.setItem(
    'bww.avatar.v1',
    JSON.stringify({ name: '匾额', robe: '#3f8fce', beard: false }),
  );
});

await page.goto(BASE, { waitUntil: 'load' });
await page.waitForFunction(() => window.__bwwPerf?.().frames > 20, null, { timeout: 120_000 });
/* 这里原来写的是 12（当成小时数）。实际语义是日相位：12 → 取模到 0 = 子夜，
 * 拍出来的匾是夜里的黑匾，"降分辨率前后可比"虽然仍成立，但玩家看到的是白天的字。
 * 0.5 = 正午，与 `world-terrain-shot.mjs` / `world-plaque-lazy.mjs` 同口径。 */
await page.evaluate(() => window.__bwwSetTime?.(0.5));
await page.waitForTimeout(1500);

/* 南薰門（正南御道入口）：匾面朝 ±Z，从城南侧抬头看得到字 */
const gate = await page.evaluate(() => {
  const gates = window.__bwwLandmarks?.().gates ?? [];
  return gates.find((g) => g.name === '南薰門') ?? gates[0] ?? null;
});
if (!gate) throw new Error('拿不到门楼地标表');
const plaqueY = 18.6;

for (const dist of [12, 20]) {
  /* 相机在门楼南侧 dist 米、与匾同高处平视：匾占画面中央，裁中间一块比就行 */
  await page.evaluate(
    ({ x, z, y, d }) => {
      window.__bwwFreeCam?.(x, y, z + d, x, y, z);
    },
    { x: gate.x, z: gate.z, y: plaqueY, d: dist },
  );
  await page.waitForTimeout(2000);
  const file = `${PREFIX}-d${dist}.png`;
  await page.screenshot({ path: file });
  console.log(`shot ${gate.name} d=${dist}m → ${file}`);
}
if (errors.length > 0) throw new Error(`pageerror：${errors.join(' | ')}`);
await browser.close();
