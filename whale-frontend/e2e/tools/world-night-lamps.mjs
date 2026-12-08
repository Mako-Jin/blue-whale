/**
 * 夜景路灯验收：灯柱在不在、灯脚下的地面有没有被照亮。
 *
 * <p>为什么不能只看状态：灯柱 48 根是 InstancedMesh，状态全都「存在」，但自定义
 * 顶点着色器忘了乘 instanceMatrix 时，48 个实例会全叠在原点——画面里一个光池都
 * 没有，快照也「全部通过」（2026-12-06 这一版就是这么踩的）。所以这里量像素。</p>
 *
 * <p>量两件事：</p>
 * <ol>
 *   <li><b>光池</b>：同一机位下「灯场显示 / 灯场隐藏」两张图的暖色像素数
 *       （r 明显高于 g、b 且不太暗）。隐藏时还剩 NPC 灯笼、门楼檐灯这些场景暖光，
 *       所以判据用比值而不是绝对值。</li>
 *   <li><b>整体亮度</b>：夜间场面平均亮度不得低于地板值——「除了灯笼什么都看不见」
 *       正是这轮要修的病。</li>
 * </ol>
 *
 * <p>用法：`BASE=http://127.0.0.1:8124/world/ node e2e/tools/world-night-lamps.mjs`
 * （后端没起时基址带 `&guest=1`）。退出码 0 = 通过。</p>
 */
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const BASE = process.env.BASE ?? 'http://127.0.0.1:8124/world/';
/** BASE 允许自带查询串（本机要 `?guest=1` 才是游客态）；已带 ? 时用 & 续接，
    否则会拼出 world/?guest=1?debug=1，把 debug 吞进 guest 的值里、探针全不存在。 */
const SEP = BASE.includes('?') ? '&' : '?';
const OUT = process.env.OUT ?? 'tmp/night-gate';
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({
  channel: 'msedge',
  args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({
  viewport: { width: 1280, height: 760 },
  deviceScaleFactor: 1,
});

const fails = [];
const check = (cond, label) => {
  console.log(`${cond ? 'PASS' : 'FAIL'} — ${label}`);
  if (!cond) fails.push(label);
};
const pageErrors = [];
page.on('pageerror', (e) => pageErrors.push(String(e)));

await page.goto(`${BASE}${SEP}debug=1&guest=1&weather=clear`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => typeof window.__bwwSetTime === 'function', { timeout: 40000 });
await page.waitForTimeout(2200);
/* 「录名入城」面板全屏且吃指针事件，不关掉截图里那块地就被它盖住 */
await page.evaluate(() => document.querySelector('.bww-char-panel')?.classList.remove('bww-open'));
/* 22:00：太阳已落、灯笼全亮 */
await page.evaluate(() => window.__bwwSetTime(0.92));
await page.waitForTimeout(1500);

/* 只量画面主体（去掉左侧标题栏与右侧工具栏） */
const CLIP = { x: 260, y: 60, width: 640, height: 560 };
const stats = async () => {
  const b64 = (await page.screenshot({ clip: CLIP })).toString('base64');
  return page.evaluate(async (b64) => {
    const img = new Image();
    img.src = 'data:image/png;base64,' + b64;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0);
    const d = ctx.getImageData(0, 0, c.width, c.height).data;
    let lum = 0;
    let warm = 0;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i];
      const gg = d[i + 1];
      const bb = d[i + 2];
      lum += 0.2126 * r + 0.7152 * gg + 0.0722 * bb;
      // 暖光：红显著高于绿蓝，且不是纯黑（避免把夜色里的噪点算进来）
      if (r > 70 && r > gg + 8 && gg >= bb) warm++;
    }
    return { lum: Number((lum / (d.length / 4)).toFixed(1)), warm };
  }, b64);
};

/** 灯柱三件齐不齐（GLB 按材质分桶换装的证据） */
const parts = await page.evaluate(() =>
  window
    .__bwwDump('bww-lamps')
    .map((d) => d.name)
    .filter((n) => n.startsWith('prop-lamp')),
);
check(parts.length === 3, `灯柱 GLB 三件齐（${parts.join(',') || '无'}）`);

const spots = [
  ['御道出生点', 0, 66, 1.35],
  ['环城坊间空档', 65.8, 46, 1.8],
  ['坊门口', 40, 40, 1.6],
];
for (const [name, x, z, minRatio] of spots) {
  await page.evaluate(([x, z]) => window.__bwwWarp(x, z), [x, z]);
  await page.waitForTimeout(1300);
  const on = await stats();
  await page.screenshot({ path: `${OUT}/${name}-on.png` });
  await page.evaluate(() => window.__bwwSetVisible('bww-lamps', false));
  await page.waitForTimeout(450);
  const off = await stats();
  await page.evaluate(() => window.__bwwSetVisible('bww-lamps', true));
  await page.waitForTimeout(450);
  console.log(`  ${name}: on${JSON.stringify(on)} off${JSON.stringify(off)}`);
  check(on.lum >= 13, `${name} 夜间可辨（平均亮度 ${on.lum} ≥ 13）`);
  check(
    on.warm >= off.warm * minRatio,
    `${name} 灯下有暖光（暖色像素 ${on.warm} ≥ ${minRatio}× ${off.warm}）`,
  );
}

check(pageErrors.length === 0, `全程无页面错误（${pageErrors.join(' / ') || 'none'}）`);

console.log(fails.length === 0 ? 'ALL PASS' : `FAILED ${fails.length}: ${fails.join(' | ')}`);
await browser.close();
process.exit(fails.length === 0 ? 0 : 1);
