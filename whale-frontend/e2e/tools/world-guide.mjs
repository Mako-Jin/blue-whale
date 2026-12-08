/**
 * 小鲸宝带路导览冒烟 —— 九站路线、到站讲解、掉队叫回、结束与重开。
 *
 * <p>导览的判定是"主公走到哪儿"而不是"鲸鱼飞到哪儿"，所以这里用 warp 把玩家送到每一站，
 * 模拟"人走到了殿前"，再看进度是否推进、讲解词是否换成了这一站的。用 warp 而不是
 * 真按 WASD 走：九站绕环一圈约 350 米，靠走路要跑几分钟，冒烟会变成耐力测试。</p>
 *
 * <p>顺带验一条容易漏的：导览中不能继续闲聊。鲸鱼原本每 16–28 秒随机说一句，
 * 那句闲聊会把刚到站的讲解词顶掉，玩家看到的就是"走到殿前它说了句风景真好"。</p>
 *
 * 用法：BASE=http://127.0.0.1:8125/world/ node tools/world-guide.mjs
 */

import { chromium } from '@playwright/test';

const BASE = process.env.BASE ?? 'http://127.0.0.1:8125/world/';
/** BASE 允许自带查询串（本机要 `?guest=1` 才是游客态）；已带 ? 时用 & 续接，
    否则会拼出 world/?guest=1?debug=1，把 debug 吞进 guest 的值里、探针全不存在。 */
const SEP = BASE.includes('?') ? '&' : '?';

let passed = 0;
let failed = 0;

function ok(condition, label) {
  if (condition) {
    passed += 1;
    console.log(`  PASS ${label}`);
  } else {
    failed += 1;
    console.log(`  FAIL ${label}`);
  }
}

const browser = await chromium.launch({
  channel: 'msedge',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', (error) => errors.push(String(error)));

await page.addInitScript(() => {
  localStorage.setItem(
    'bww.avatar.v1',
    JSON.stringify({
      name: '听讲人', height: 1, build: 1, faceWidth: 1,
      skin: '#e8c4a0', robe: '#2b4a63', hair: '#15110f', hairStyle: 0, beard: false, accessory: 1,
    }),
  );
});

await page.goto(`${BASE}${SEP}debug=1`, { waitUntil: 'load' });
await page.waitForTimeout(5000);

const guideState = () => page.evaluate(() => window.__bwwGuide());
const bubbleText = () => page.evaluate(() => document.getElementById('bww-pet-text')?.textContent ?? '');
const hudText = () => page.evaluate(() => document.getElementById('bww-guide')?.textContent ?? '');
const hudVisible = () => page.evaluate(
  () => document.getElementById('bww-guide')?.classList.contains('bww-show') ?? false,
);

/* ---- 站点表 ---- */
const stops = await page.evaluate(() => window.__bwwGuideStops());
// 站点表随城郭扩容在长（十二坊 → 内城坊 → 数枢殿收尾），所以**不写死站数**：
// 钉"末站是数枢殿""站名不重复""至少覆盖十二坊"这三条不变量。
// （写死第 9 站的那版曾在扩容后一直报"最后一站是将作监"。）
ok(stops.length >= 13, `站点覆盖十二坊 + 数枢殿（实际 ${stops.length} 站）`);
ok(
  new Set(stops.map((s) => s.nodeKey)).size === stops.length,
  `站点不重复（${stops.length} 个 nodeKey 全唯一）`,
);
const lastStop = stops[stops.length - 1];
ok(lastStop?.nodeKey === 'shushu-hall', `最后一站是数枢殿（${lastStop?.name}）`);

/* ---- 开导览 ---- */
await page.keyboard.press('KeyG');
await page.waitForTimeout(400);
const started = await guideState();
ok(started.active === true, '按 G 开始导览');
ok(started.index === 0, `从第一站开始（index ${started.index}）`);
ok(await hudVisible(), '导览进度条出现');
ok((await hudText()).includes(`1/${stops.length}`), `进度显示 1/9（${await hudText()}）`);
ok((await bubbleText()).includes('随我来'), `开场白先说明要做什么（${await bubbleText()}）`);

/* ---- 逐站走完 ---- */
let narrationOk = true;
let progressOk = true;
for (let i = 0; i < stops.length; i += 1) {
  const stop = stops[i];
  await page.evaluate(({ x, z }) => window.__bwwWarp(x, z), { x: stop.x, z: stop.z });
  /* 等"到站"而不是死等 420ms：导览推进按帧判定，SwiftShader 软渲染只有 3.5fps
   * （一帧约 290ms），固定 420ms 窗口只够 1.4 帧，偶发跑空就整站误判。断言口径
   * 不变——超时未推进仍然由下面的 index 检查判 FAIL。 */
  await page
    .waitForFunction((exp) => window.__bwwGuide().index >= exp, i + 1, { timeout: 4000 })
    .catch(() => {});
  await page.waitForTimeout(120);
  const line = await bubbleText();
  if (!line.includes(stop.name)) {
    narrationOk = false;
    console.log(`        第 ${i + 1} 站讲解词没提到殿名：期望含「${stop.name}」，实际「${line}」`);
  }
  const state = await guideState();
  const expectIndex = i + 1;
  if (state.index !== expectIndex) {
    progressOk = false;
    console.log(`        第 ${i + 1} 站后进度应为 ${expectIndex}，实际 ${state.index}`);
  }
  // 中途留一张图：站在殿前、进度条与讲解同时在场的状态
  if (i === 4) {
    await page.screenshot({ path: 'tmp/shot-guide-mid.png' });
  }
}
ok(progressOk, '九站逐站推进，每站只推进一次');
ok(narrationOk, '每站讲解词都点名该殿（不是重复上一站的话）');

const finished = await guideState();
ok(finished.index === stops.length, `走完时 index = 9（实际 ${finished.index}）`);
ok(finished.done === true, '走完置 done');
ok(finished.active === false, '走完自动结束');
ok(!(await hudVisible()), '走完进度条收起');
ok((await bubbleText()).includes('数枢殿'), `收尾讲的是数枢殿（${await bubbleText()}）`);

await page.screenshot({ path: 'tmp/shot-guide-done.png' });

/* ---- 重开 + Esc 中止 ---- */
await page.keyboard.press('KeyG');
await page.waitForTimeout(300);
ok((await guideState()).index === 0, '再按 G 从头开始');
await page.screenshot({ path: 'tmp/shot-guide-start.png' });

await page.keyboard.press('Escape');
await page.waitForTimeout(300);
ok((await guideState()).active === false, 'Esc 中止导览');
ok(!(await hudVisible()), '中止后进度条收起');

/* ---- 中止后不影响正常走动 ----
   判据是"确实动了且方向对"，不是"走了多少米"：主循环 dt 上限 0.05s，
   软件渲染下只有 ~1fps，2.2s 累计位移约 1m 是环境上限，写成 >1.5m 等于在测显卡。
   起点从 (0,78) 挪到 (0,100)：S1 城郭扩容后 78 那一带已有建筑，会把人挡住（位移 0.2m）。 */
await page.evaluate(() => window.__bwwWarp(0, 100));
await page.waitForTimeout(300);
const beforeWalk = await page.evaluate(() => window.__bwwDebug());
await page.keyboard.down('w');
/* 按住 6 秒而不是 2.5 秒：软渲染 1~2fps，dt 又被主循环钳在 0.05s，
   2.5 秒墙钟只推进两三帧、位移 0.4m 上下，正好压在判据线上来回跳。 */
await page.waitForTimeout(6000);
await page.keyboard.up('w');
await page.waitForTimeout(250);
const afterWalk = await page.evaluate(() => window.__bwwDebug());
const walked = Math.hypot(afterWalk.x - beforeWalk.x, afterWalk.z - beforeWalk.z);
ok(walked > 0.5 && Math.abs(afterWalk.z - beforeWalk.z) > 0.5,
  `中止后能正常走（位移 ${walked.toFixed(2)}m，z ${beforeWalk.z.toFixed(2)}→${afterWalk.z.toFixed(2)}）`);

ok(errors.length === 0, `无页面异常（${errors.slice(0, 2).join(' | ')}）`);

await browser.close();
console.log(`\n${failed === 0 ? '全部通过' : '存在失败'}：${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
