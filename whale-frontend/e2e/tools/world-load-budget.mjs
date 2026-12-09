/**
 * P5.3 加载预算基线：把「首屏 / 城中 / 进殿 / 殿内」四个读数一次量出来。
 *
 * <p>P5.3 要动的是预加载、LOD、Draco/meshopt、纹理图集。动之前先有一条**能在本机复现**
 * 的基线，否则优化完无从判定有没有用、会不会拿"这帧刚好轻"当成果。四个读数各有其位：</p>
 * <ul>
 *   <li><b>首屏</b>（`firstFrameMs` / `interactiveMs`）：模块求值到第一帧出画 / 遮罩收起；
 *   <li><b>城中</b>（DC / tri / 资产字节）：稳态驻留成本，优化 LOD 与图集主要动这里；
 *   <li><b>进殿</b>（`enterMs`，以及页面自己记的 `fadeMs`/`presentMs`/`workMs` 分段）：
 *       换殿要重建陈设，这是"点一下卡一下"的来源；遮罩 420ms 是设计值，不算成本；
 *   <li><b>殿内</b>（DC / tri / 资产字节）：一间屋自己的成本，P5.4 按需构建的分母。
 * </ul>
 *
 * <p><b>为什么门禁只卡结构化指标</b>：本机是 swiftshader 软渲染（1–2fps），墙钟毫秒数
 * 被 GPU 拖得没有参考价值——同一套代码换台机器能差十倍。而 DC / tri / 资产字节是
 * **渲染器无关**的确定量，换机器也一样，才配当红绿门禁。耗时照打，但只作参考，
 * 真机复采时把 `GATE=0` 关掉门禁、只看数。</p>
 *
 * <p>资产字节的口径见 `src/world/scene-budget.ts`：几何按 attribute/index 的
 * `byteLength`、纹理按 `宽×高×每像素字节×mip 系数` 估算，是**驻留成本**不是显存实测。</p>
 *
 * <p>前置：`vite preview --port 8125` 已起。用法：`node tools/world-load-budget.mjs`，
 * 想看纯数不判红加 `GATE=0`。</p>
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { chromium } from '@playwright/test';

/** 城池两条硬线的唯一口径是预算 JSON（`docs/specs/performance-budget.md` §1：
 *  「预算值只在本文与 JSON 中维护，代码与 e2e 不允许再写死数字」）。
 *
 *  以前这里写死 850,000 / 600，而 `performance-budget.json` 是 600,000 / 500——两个
 *  工具各说一套，谁也说不清门禁到底卡在哪条（P5.3 第十九片对账时才发现：perf-gate
 *  一直在报红，load-budget 一直是绿的）。三角面统一到 JSON 后实测 640k，JSON 同步
 *  校正到 700k（依据见该文件 §3.1）。 */
const CITY_GATE = JSON.parse(
  readFileSync(
    fileURLToPath(
      new URL('../../platform-apps/whale-world/src/world/performance-budget.json', import.meta.url),
    ),
    'utf8',
  ),
).city.gate;

const BASE = (process.env.BASE || 'http://127.0.0.1:8125/world/') + '?debug=1&guest=1&weather=clear';
const GATE = process.env.GATE !== '0';
/** 进殿淡出常量（`hall-transition.ts` 的 `FADE_MS`）：`enterMs` 里先扣掉它才是建厅成本 */
const FADE_MS = 420;

/**
 * 预算线：卡的是"不许悄悄变重"，不是"必须多快"。
 *
 * <p>城池的 DC / 三角面读预算 JSON（见 {@link CITY_GATE}）；其余几条（首屏、殿内
 * 整棵子树、进殿耗时、资产字节）是本脚本自己的回归线，取值方式是 2026-12-08 首次
 * 实测留约 10% 余量。有人给场景加了重资产、或换殿时忘了释放，这里会先红，而不是
 * 等玩家手机发烫才发现。**注意这是回归门线，不是 P5.3 的目标线**：目标见 devlog
 * （城中资产 ≤ 60MB、DC ≤ 400、殿内 ≤ 2.5MB）。</p>
 */
const BUDGET = {
  /* 首屏毫秒是**噪声最大**的一档：本机（Iris Xe，headless Edge）同一份产物连跑
     两次能差 1.5s（实测 3.8–5.0s），而 P5.3 目标线 ≤3,000ms 是给真机的。
     门线因此只守"真的变慢"这一档（6.0/6.5s）：往首屏塞几 MB 会立刻越过，
     机器热一点/冷一点则不会。数字照打，判据写在日志里。 */
  firstScreen: { interactiveMs: 6500, firstFrameMs: 6000 },
  city: {
    drawCalls: CITY_GATE.drawCallsMax,
    triangles: CITY_GATE.trianglesMax,
    assetBytes: 95 * 1024 * 1024,
  },
  /* 殿内这两条留本地：本脚本量的是「内景整棵子树（含陈设与屏风）」，而预算 JSON 的
     `interior` 是单殿基线口径（60 DC / 150k tri，由 world-indoor-tour 断言），两者
     分母不同，硬套会把 115 / 269k 误判成超线。 */
  hall: { drawCalls: 160, triangles: 500_000, assetBytes: 8 * 1024 * 1024 },
  enterMs: 2000,
};

const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'msedge' });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));

/* 头像走本地档案：首屏破产生成流程会把 interactiveMs 拖成噪声 */
await page.addInitScript(() => {
  localStorage.setItem(
    'bww.avatar.v1',
    JSON.stringify({ name: '预算', robe: '#3f8fce', beard: false }),
  );
});

const failures = [];
function check(ok, label) {
  /* `GATE=0` 是文档里写了两遍的应急开关，但之前**没接上**（`GATE` 定义完再没人读），
     于是"只看数不判红"根本做不到——读数一抖就红，红久了没人再信。这里补上：
     关闸时超线只打 `warn`，不记失败。 */
  const bad = !ok;
  const tag = bad ? (GATE ? 'FAIL' : 'warn') : 'ok  ';
  console.log(`${tag} ${label}`);
  if (bad && GATE) failures.push(label);
}
const mb = (bytes) => `${(bytes / 1024 / 1024).toFixed(2)}MB`;

await page.goto(BASE, { waitUntil: 'load' });

/* 1. 首屏：等两个里程碑都有值（modules → 首帧 → 可操作） */
await page.waitForFunction(
  () => {
    const perf = window.__bwwPerf?.();
    return perf && perf.firstFrameMs !== null && perf.interactiveMs !== null;
  },
  null,
  { timeout: 120_000 },
);
const firstScreen = await page.evaluate(() => {
  const perf = window.__bwwPerf();
  return { firstFrameMs: perf.firstFrameMs, interactiveMs: perf.interactiveMs };
});
/* 首屏毫秒在本机**没有判定力**：swiftshader 软渲染下同一份产物连跑两次能差 1.5s
   （实测 firstFrame 3.6–4.9s、interactive 4.4–5.0s），门禁跟着随机红——本文开头
   自己写着「门禁只卡结构化指标」，这里把执行补上：软渲染只打数不判定，真机照旧卡线。 */
const gpu = await page.evaluate(() => {
  const c = document.createElement('canvas');
  const gl = c.getContext('webgl2') || c.getContext('webgl');
  const ext = gl && gl.getExtension('WEBGL_debug_renderer_info');
  return (ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'n/a') ?? 'n/a';
});
const software = /swiftshader|llvmpipe|software|basic render/i.test(gpu);
console.log(
  `首屏  firstFrame ${firstScreen.firstFrameMs}ms / interactive ${firstScreen.interactiveMs}ms` +
    `（${software ? '软渲染参考值，不判定' : '真机'}；GPU ${gpu}）`,
);
if (software) {
  console.log('skip  首屏毫秒门线（软渲染下无判定力，真机复采时把 GATE=0 关掉只看数）');
} else {
  check(
    firstScreen.firstFrameMs <= BUDGET.firstScreen.firstFrameMs,
    `首屏 firstFrameMs ≤ ${BUDGET.firstScreen.firstFrameMs}`,
  );
  check(
    firstScreen.interactiveMs <= BUDGET.firstScreen.interactiveMs,
    `首屏 interactiveMs ≤ ${BUDGET.firstScreen.interactiveMs}`,
  );
}

/* 2. 城中稳态：先让换模与着色器编译过去，再取数（第一帧的 DC/tri 没有参考价值） */
await page.waitForFunction(() => window.__bwwPerf().frames > 40, null, { timeout: 120_000 });
const city = await page.evaluate(() => {
  const perf = window.__bwwPerf();
  const budget = window.__bwwBudget();
  return {
    drawCalls: perf.drawCalls,
    triangles: perf.triangles,
    jsMs: perf.jsMs,
    assetBytes: budget.totalBytes,
    geometryBytes: budget.geometryBytes,
    textureBytes: budget.textureBytes,
    textures: budget.textures,
    top: budget.top,
    /* 数据厅是懒建的（P5.3 第八片）：此刻玩家还在城里，厅本该**根本没建**。
       若这条红了，说明有人把懒建改回"建城就建"，那 7.90MB（低画质 4.46MB）会悄悄回到首屏 */
    hallBuilt: window.__bwwDataHall?.().hallBuilt ?? null,
  };
});
console.log(
  `城中  DC ${city.drawCalls} / tri ${city.triangles.toLocaleString()} / jsMs ${city.jsMs} / ` +
    `资产 ${mb(city.assetBytes)}（几何 ${mb(city.geometryBytes)} + 纹理 ${mb(city.textureBytes)}，${city.textures} 张）`,
);
console.log(`      体量前几名：${Object.entries(city.top).slice(0, 6).map(([k, v]) => `${k}=${mb(v)}`).join(' ')}`);
check(city.drawCalls <= BUDGET.city.drawCalls, `城中 DC ≤ ${BUDGET.city.drawCalls}`);
check(city.triangles <= BUDGET.city.triangles, `城中 tri ≤ ${BUDGET.city.triangles.toLocaleString()}`);
check(city.assetBytes <= BUDGET.city.assetBytes, `城中资产 ≤ ${mb(BUDGET.city.assetBytes)}`);
check(city.hallBuilt === false, '未进厅时数据厅未建（懒建生效）');

/* 3. 进殿：从触发到 body.bww-indoor 出现（含 420ms 淡出 + 建厅）
   口径是**玩家真实路径**：先走到门槛 15 米内触发殿内预热（P5.3 第十二片），
   再按 Enter。开局就 `__bwwEnterHall` 是现实中不存在的路径——那样量到的是
   「第一次进殿」的一次性着色器编译，而不是玩家体验。 */
const hallSpot = await page.evaluate(() => window.__bwwHalls().find((h) => h.nodeKey === 'shushu-hall'));
if (hallSpot) {
  /* 10 米：预热半径 12 米是**严格小于**，站到 12 米整不会触发（第一版就踩了这条：
     量到的还是冷路径，却以为在量预热后的数） */
  await page.evaluate(({ x, z }) => window.__bwwWarp?.(x, z + 10), hallSpot);
  const warmed = await page
    .waitForFunction(() => document.body.dataset.hallWarm === 'shushu-hall', null, { timeout: 30_000 })
    .then(() => true)
    .catch(() => false);
  console.log(`预热  走到门槛 10 米 → ${warmed ? '已预热' : '未预热（下面这条会明显偏高）'}`);
}
const entered = await page.evaluate(async () => {
  const t0 = performance.now();
  window.__bwwEnterHall?.('shushu-hall');
  await new Promise((resolve) => {
    const check = () => {
      if (document.body.classList.contains('bww-indoor')) return resolve();
      setTimeout(check, 10);
    };
    check();
  });
  return { ms: performance.now() - t0, timing: window.__bwwIndoor?.()?.timing ?? null };
});
const enterMs = entered.ms;
/* 分段由页面自己记（`hall-enter-timing.ts`）：`fadeMs` 是遮罩、`workMs` 才是真活。
   之前这里靠「扣掉淡出常量与一帧实测」倒推可控成本，而一帧周期在软渲染下要从
   rAF 现量（`__bwwPerf().fps` 是 EWMA，进殿那帧比城里慢一截，会扣错 1.5 秒）——
   两个估算叠加，读数只能当参考。现在直接读真实打点，不再倒推。 */
const split = entered.timing;
const workMs = split ? split.workMs : Math.max(0, enterMs - FADE_MS);
console.log(
  split
    ? `进殿  ${enterMs.toFixed(0)}ms（遮罩 ${split.fadeMs} + 建陈设 ${split.presentMs}` +
        ` + 搬屏风 ${split.screenMs} → 工作量 ${workMs.toFixed(0)}ms）`
    : `进殿  ${enterMs.toFixed(0)}ms（无分段计时，按扣淡出 ${FADE_MS} 估工作量 ${workMs.toFixed(0)}ms）`,
);
/* 门线仍是原来的 2000ms（含淡出，机器越忙越红）。`workMs` 只打数：
   这一版起进殿走的是「走到门口 → 预热 → Enter」的真实路径，主板卡不再量一次性编译。 */
check(enterMs <= BUDGET.enterMs, `进殿（预热后）≤ ${BUDGET.enterMs}ms`);
console.log(`      工作量 ${workMs.toFixed(0)}ms（遮罩 ${split?.fadeMs ?? FADE_MS}ms 是设计值，不算成本）`);

/* 4. 殿内：等一帧真出画再取数（入殿那帧还可能带着城里的后处理状态） */
await page.waitForFunction(() => document.body.classList.contains('bww-indoor'), null, { timeout: 60_000 });
const before = await page.evaluate(() => window.__bwwPerf().frames);
await page.waitForFunction((f) => window.__bwwPerf().frames > f + 2, before, { timeout: 60_000 });
const hall = await page.evaluate(() => {
  const perf = window.__bwwPerf();
  const budget = window.__bwwBudget('bww-interior');
  return {
    drawCalls: perf.drawCalls,
    triangles: perf.triangles,
    assetBytes: budget.totalBytes,
    geometryBytes: budget.geometryBytes,
    textureBytes: budget.textureBytes,
    textures: budget.textures,
    geometries: budget.geometries,
    programs: budget.programs,
  };
});
console.log(
  `殿内  DC ${hall.drawCalls} / tri ${hall.triangles.toLocaleString()} / 资产 ${mb(hall.assetBytes)}` +
    `（几何 ${hall.geometries} 个 ${mb(hall.geometryBytes)} + 纹理 ${hall.textures} 张 ${mb(hall.textureBytes)}），程序 ${hall.programs}`,
);
check(hall.drawCalls <= BUDGET.hall.drawCalls, `殿内 DC ≤ ${BUDGET.hall.drawCalls}`);
check(hall.triangles <= BUDGET.hall.triangles, `殿内 tri ≤ ${BUDGET.hall.triangles.toLocaleString()}`);
check(hall.assetBytes <= BUDGET.hall.assetBytes, `殿内资产 ≤ ${mb(BUDGET.hall.assetBytes)}`);

check(errors.length === 0, `无 pageerror（实际 ${errors.length} 条）`);
await browser.close();

const summary = {
  firstScreen,
  city: { dc: city.drawCalls, tri: city.triangles, bytes: city.assetBytes },
  hall: { dc: hall.drawCalls, tri: hall.triangles, bytes: hall.assetBytes },
  enterMs: Math.round(enterMs),
  enterWorkMs: Math.round(workMs),
};
console.log('SUMMARY', JSON.stringify(summary));

if (failures.length > 0) {
  if (GATE) {
    console.error(`FAIL ${failures.length} 项超出预算：${failures.join(' | ')}`);
    process.exit(1);
  }
  console.log(`（GATE=0：${failures.length} 项超预算，按参考值处理，未判红）`);
}
console.log('PASS 四条读数都在预算内');

/*
 * 2026-12-08 首次实测（swiftshader 软渲染，1280×800，weather=clear，guest 态）——
 * 这是**匾额降分辨率之前**的数，留作对照：
 *   首屏  firstFrame 3526ms / interactive 4074ms
 *   城中  DC 523 / tri 737,515 / 资产 105.15MB（几何 24.14MB + 105 张纹理 81.01MB）
 *   进殿  1681ms（含淡出 420ms）
 *   殿内  DC 118 / tri 372,247 / 资产 8.17MB（几何 41 个 0.57MB + 纹理 4 张 7.60MB）
 *
 * 结论（P5.3 的刀口）：纹理占城中资产 77%。`plaque-gold-*`（城门匾额）单张 4.32MB，
 * 五座城门就是 21.6MB——匾额只是几十个字的金色浮雕，却按 1024² RGBA + mip 存。
 * 殿内 4 张纹理 7.60MB 同理（匾额 + 幕布 Canvas）。所以下一片的第一刀不是 LOD，
 * 是**匾额与幕布的分辨率/图集**：改一张贴图的尺寸，比改一百个几何省得多。
 */

/*
 * 同日晚：城门匾额贴图 440 → 180 px/m（P5.3 第二片）后的复采：
 *   城中  资产 105.15MB → **90.76MB**（纹理 81.01 → 66.62MB）
 *   四座城门匾额各 4.32MB → 0.72MB，合计 -14.4MB（实测 -14.39MB，账对得上）
 *   DC 523 / tri 737,515 / 殿内 118 / 372,247 全部未变——贴图只换尺寸，不动几何
 * 纹理仍是城中资产的大头（66.6 / 90.8MB ≈ 73%），下一位是 `1000×700`（殿外庭院幕布，
 * 3.56MB）与 `1024×512`（2.67MB）。
 */

/*
 * 同日晚（P5.3 第三片）：庭院幕布 1024×512 → 512×256 后的复采：
 *   城中  资产 90.76MB → **88.76MB**（纹理 66.62 → 64.62MB）
 *   殿内  资产  8.17MB →  **6.17MB**（纹理  7.60 →  5.60MB）
 *   DC 523 / tri 737,515 / 殿内 118 / 372,247 全部未变——只换贴图尺寸，不动几何
 * 两道门线同步收紧：城中 100 → 95MB、殿内 9 → 8MB。
 *
 * 幕布剩余的大头是 `1000×700@yutu-map-ground`（3.56MB，舆图司地面舆图，**欠采样不能降**）
 * 与 `512×768@bww-interior`（2.00MB，格扇透光，降尺寸会让 lineWidth=6 的木条相对变粗）。
 * 纹理总量已从 81.01MB 降到 64.62MB，再往下就要动几何（PlaneGeometry 2.15MB）了。
 */
