/**
 * 3D 城「进出殿 + 数据厅」功能冒烟（P5.2 第 34 片配套）。
 *
 * <p>主循环门控从 `city.ts` 内联判定抽到 `city-frame-gate.ts` 之后，「殿内城市系统全停、
 * 但渲染不能停」这条语义靠单测只能证明纯函数返回的布尔值，证明不了真页面里帧还在跑。
 * 而这个页面带着 `@ts-nocheck`，门控写错（例如把整帧跳过）不会报错，只会表现为
 * 「进殿后画面冻住」——单测和构建全绿也看不出来。所以补一条真页面冒烟。</p>
 *
 * <p>用法（先起 preview）：</p>
 * <pre>
 *   pnpm -C whale-frontend/platform-apps/whale-world exec vite preview --port 8125
 *   cd whale-frontend/e2e/tools
 *   BASE=http://127.0.0.1:8125/world/ node world-indoor-smoke.mjs
 * </pre>
 *
 * <p>断言清单：加载无 pageerror → 入殿后 `bww-indoor` 类生效 → 殿内主循环仍在推进
 * （城市侧系统停了但渲染没停）→ **殿内城市侧几何确实被剔除**（DC / tri 相对城中
 * 大幅下降，且 `__bwwDebug().renderScope` 隐去的容器名对得上）→ 无 pageerror →
 * 出殿后类移除、城市侧恢复 → 数据厅开合不炸。断言条数为 0 直接判失败，避免
 * 「什么都没测也是绿的」。</p>
 *
 * <p>剔除那几条（P5.2 第 35 片）不能只看「DC 变少了」：容器名单写漏一个，
 * 画面照样是对的，只有性能悄悄退回去。所以既比数量，也核对具体名字。</p>
 */
import { chromium } from '@playwright/test';

const BASE =
  (process.env.BASE || 'http://127.0.0.1:8125/world/') + '?debug=1&guest=1&weather=clear';

const failures = [];
let asserted = 0;
const ok = (cond, msg) => {
  asserted += 1;
  if (!cond) failures.push(msg);
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${msg}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** 遮罩两拍 420ms + 相机过渡，留足余量 */
const HALL_TRANSITION_MS = 2400;

const browser = await chromium.launch({
  // 本机默认用系统 Edge；CI 里没有 Edge，传 PW_CHANNEL=chromium 走 Playwright 自带内核
  channel: process.env.PW_CHANNEL || 'msedge',
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));

/* 头像走本地档案，避免首屏破产生成流程拖慢断言 */
await page.addInitScript(() => {
  localStorage.setItem(
    'bww.avatar.v1',
    JSON.stringify({ name: '冒烟', robe: '#3f8fce', beard: false }),
  );
});

await page.goto(BASE, { waitUntil: 'load' });

/**
 * 应用主循环的累计帧数。
 *
 * <p>刻意**不用**页面自建 rAF 计数器：那只能证明浏览器还在派发帧，应用主循环
 * 整帧 return 也照样是绿的。`__bwwPerf().frames` 由主循环每帧累加（`countFrame`
 * 在丢上下文时也走），门控写错导致整帧跳过会被直接抓到。</p>
 */
const ticks = () => page.evaluate(() => window.__bwwPerf?.().frames ?? 0);
/** 本帧真实提交的绘制数与三角形数（殿内出画的证据） */
const load = () =>
  page.evaluate(() => {
    const perf = window.__bwwPerf?.() ?? {};
    return { dc: perf.drawCalls ?? 0, tri: perf.triangles ?? 0 };
  });
/** 殿内剔除状态：被隐去的容器个数 / 名字（名单写漏会在这里露出来） */
const renderScope = () =>
  page.evaluate(() => {
    const scope = window.__bwwDebug?.().renderScope ?? { hidden: 0, restored: 0, names: [] };
    return { hidden: scope.hidden, names: scope.names };
  });

/**
 * 等主循环再推进 `target` 帧（最多等 `timeout` 毫秒），返回实际推进量。
 *
 * <p>不按墙钟窗口量：CI 是 SwiftShader 软渲染，1.5 秒只推进一两帧，「慢」与
 * 「停」在窗口里根本分不出来——这条断言原本就是这么红的（1.5s 判 >10 帧等于
 * 要求 6.7fps，把「设备速度」写进了「主循环是否还在跑」）。改成按帧数预算等：
 * 真停了就永远等不到，与设备快慢无关。`world-city-smoke.mjs` 的走位判据
 * （按住 W 直到够 12 帧或连续 12 帧无位移）早就是这个口径。</p>
 */
async function frameAdvance(target = 12, timeout = 40_000) {
  const start = await ticks();
  const deadline = Date.now() + timeout;
  let advanced = 0;
  while (Date.now() < deadline) {
    advanced = (await ticks()) - start;
    if (advanced >= target) return { advanced, target, reached: true };
    await sleep(200);
  }
  return { advanced, target, reached: false };
}
/** 主循环推进不足目标帧数即判红：判据跟着 target 走，改阈值时断言不会失效 */
const stalled = (label, r) => ok(r.reached, `${label}：主循环推进 ${r.advanced}/${r.target} 帧`);
const indoor = () => page.evaluate(() => document.body.classList.contains('bww-indoor'));

/* 0. 场景就绪：资产注册表非空才算页面真的起来了 */
let ready = false;
for (let i = 0; i < 15; i++) {
  await sleep(1000);
  ready = await page.evaluate(() => {
    const scene = window.__bwwScene?.();
    return Boolean(scene && Object.keys(scene.assets ?? {}).length > 0);
  });
  if (ready) break;
}
ok(ready, '3D 城加载完成（资产注册表非空）');
ok(errs.length === 0, `加载期无 pageerror（实际 ${errs.length} 条）`);

/* 1. 自由行走时帧在推进（先热身：首屏换模与着色器编译会卡出空档） */
await sleep(2000);
stalled('城中自由行走', await frameAdvance());
const outdoorLoad = await load();
ok(outdoorLoad.dc > 0 && outdoorLoad.tri > 0, `城中出画（DC ${outdoorLoad.dc} / tri ${outdoorLoad.tri}）`);

/* 2. 入殿 */
const entered = await page.evaluate(() => window.__bwwEnterHall?.() ?? false);
ok(entered === true, '调试入口 __bwwEnterHall 返回 true');
await sleep(HALL_TRANSITION_MS);
ok(await indoor(), '入殿后 body.bww-indoor 生效');

/* 3. 殿内：城市侧系统停更，但渲染与主循环必须继续
      （门控若写错成整帧跳过，人眼表现为「进殿后画面冻住」——帧数照样在涨
      （countFrame 在提前返回之前），所以这里用「绘制数变了」做出画证据） */
stalled('殿内渲染未冻结', await frameAdvance());
const indoorLoad = await load();
ok(indoorLoad.dc > 0, `殿内出画（DC ${indoorLoad.dc} / tri ${indoorLoad.tri}）`);
ok(
  indoorLoad.dc > 0 && indoorLoad.dc !== outdoorLoad.dc,
  `殿内绘制数与城中不同（入殿后确实换了一帧画面：${outdoorLoad.dc} → ${indoorLoad.dc}）`,
);

/* 4. 城市侧渲染剔除：厅悬在城池上空 400 米，整城不在画面上却每帧都要提交。
      只断「DC 少了」不够——名单写漏一个容器画面照样对，性能悄悄退回去；
      所以同时核对被隐去的容器名。阈值留一倍余量（实测 DC≈1/7、tri≈2/5）。 */
const scopeIndoor = await renderScope();
ok(
  indoorLoad.dc < outdoorLoad.dc * 0.5,
  `殿内 DC 显著低于城中（${outdoorLoad.dc} → ${indoorLoad.dc}，需 < 50%）`,
);
ok(
  indoorLoad.tri < outdoorLoad.tri * 0.65,
  `殿内 tri 显著低于城中（${outdoorLoad.tri} → ${indoorLoad.tri}，需 < 65%）`,
);
const mustHide = ['static-palace', 'static-city', 'static-district', 'bww-npcs', 'city-ground'];
const missing = mustHide.filter((n) => !scopeIndoor.names.includes(n));
ok(
  scopeIndoor.hidden >= 10 && missing.length === 0,
  `殿内隐去 ${scopeIndoor.hidden} 个城市侧容器（缺 ${missing.join(',') || '无'}）`,
);
ok(errs.length === 0, `殿内无 pageerror（实际 ${errs.length} 条）`);

/* 4. 出殿 */
await page.evaluate(() => window.__bwwExitHall?.());
await sleep(HALL_TRANSITION_MS);
ok(!(await indoor()), '出殿后 body.bww-indoor 已移除');
stalled('出殿后', await frameAdvance());
/* 剔除必须是可逆的：出殿后城池要回来，否则玩家走出殿门看见空场 */
const scopeOutdoor = await renderScope();
const exitLoad = await load();
ok(scopeOutdoor.hidden === 0, `出殿后剔除记录清空（残留 ${scopeOutdoor.hidden} 个）`);
ok(
  exitLoad.dc > indoorLoad.dc * 2,
  `出殿后城市侧恢复提交（殿内 ${indoorLoad.dc} → 出殿 ${exitLoad.dc}）`,
);

/* 5. 数据厅（y=400 固定机位）：开合不炸，且相机不被跟随逻辑抢走 */
await page.evaluate(() => window.__bwwHallOpen?.());
await sleep(1200);
ok(errs.length === 0, `数据厅打开无 pageerror（实际 ${errs.length} 条）`);
await page.evaluate(() => window.__bwwHallClose?.());
await sleep(800);
ok(errs.length === 0, `数据厅关闭无 pageerror（实际 ${errs.length} 条）`);

await browser.close();

/* 零断言保护：一条都没跑成也必须是红的，否则「没测」会被当成「过」 */
if (asserted === 0) {
  console.log('FAIL  断言条数为 0（脚本未实际执行）');
  process.exit(1);
}
if (failures.length) {
  console.log(`\n${failures.length} 项失败`);
  failures.forEach((f) => console.log(`  - ${f}`));
  process.exit(1);
}
console.log(`\n全部通过（${asserted} 项断言）`);
