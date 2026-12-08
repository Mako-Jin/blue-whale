/**
 * 牌面位图实拍（P5.3 第六片）：验收"低画质档把殿前牌降到半分辨率"到底糊不糊。
 *
 * <p>殿前牌是**唯一一处玩家会凑近读字**的贴图：5.2×2.9 米，立在殿门口，走近两米才看清
 * 那几行指标。所以它降到 0.5 是最需要看一眼的一刀——不糊就能推广到其它面板贴图，
 * 糊了就只能停在这里。</p>
 *
 * <p>办法不是摆机位截图，而是直接导出牌面位图（`__bwwGlyphFace`）：截图还隔着雾、光照、
 * 后处理与屏幕密度，而评审要回答的是"这张图画得清不清楚"，位图更直接、也可复现
 * （同一套数据、同一块牌、同一时刻）。</p>
 *
 * <p>用法：`node tools/world-glyph-face.mjs`（默认纹理档 1）→ `tmp/glyph-face/face-1.png`；
 * `TEX=0.5 node tools/world-glyph-face.mjs` → `face-0.5.png`。
 * 比图：`magick identify` 看尺寸，`magick compare -metric RMSE` 看差异，
 * 最后人眼看字够不够。</p>
 */
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const TEX = process.env.TEX || '(按档位)';
const OUT = process.env.OUT || `tmp/glyph-face/face-${process.env.TEX || (process.env.LOW === '1' ? 'low' : 'mid')}.png`;
/** 牌面内容取哪座殿：户部（未登录时判 denied，牌面仍有标题与状态说明，足以看清字） */
const NODE = process.env.NODE || 'hubu-hall';
const OVERRIDE = process.env.TEX ? `&tex=${process.env.TEX}` : '';
const BASE =
  (process.env.BASE || 'http://127.0.0.1:8125/world/') +
  `?debug=1&guest=1&weather=clear${OVERRIDE}`;

mkdirSync(dirname(OUT), { recursive: true });

/* `LOW=1` 用 SwiftShader 起（判为 low 档）：验证"低画质档真的走了 0.75 保底"，
   而不是只在 `?tex=` 覆盖下动过 */
const browser = await chromium.launch({
  channel: process.env.PW_CHANNEL || 'msedge',
  args:
    process.env.LOW === '1' ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.addInitScript(() => {
  localStorage.setItem(
    'bww.avatar.v1',
    JSON.stringify({ name: '验牌', robe: '#3f8fce', beard: false }),
  );
});

await page.goto(BASE, { waitUntil: 'load' });
await page.waitForFunction(() => window.__bwwPerf?.().frames > 20, null, { timeout: 120_000 });
/* 等一轮取数收敛：牌面在 loading → denied 时会重绘一次，抓早了两张图的文案都不同 */
await page.waitForFunction(
  () => (window.__bwwGlyphs?.() ?? []).every((c) => c.state !== 'loading'),
  null,
  { timeout: 60_000 },
);
await page.waitForTimeout(500);

const face = await page.evaluate((node) => window.__bwwGlyphFace(node), NODE);
if (!face || !face.startsWith('data:image/png')) {
  throw new Error(`拿不到牌面位图：${face}`);
}
writeFileSync(OUT, Buffer.from(face.split(',')[1], 'base64'));
console.log(`牌面 ${NODE}（纹理档 ${TEX}）→ ${OUT}，dataURL ${face.length}B`);

if (errors.length > 0) throw new Error(`pageerror：${errors.join(' | ')}`);
await browser.close();
