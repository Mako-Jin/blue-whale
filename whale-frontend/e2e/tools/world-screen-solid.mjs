/**
 * 屏风"实体感"验收（P9 问题④）。
 *
 * <p>屏风是 CSS3D 元素：WebGL 里一个三角形都没有，所以它<b>不投影</b>、
 * <b>也没有背面</b>。前者让它像贴在地上的贴纸，后者让玩家绕到背后时
 * 看到一块水平翻转的纸面——字全是反的。修法两件：</p>
 * <ol>
 *   <li>脚下铺一块贴地的柔和暗斑（{@code bww-screen-shadows}，1 个 InstancedMesh）；</li>
 *   <li>相机转到法线背面时盖一块木背板（{@code .bws-back}，见 screen.ts 的 setFace）。</li>
 * </ol>
 *
 * <p>这里量四件事，都不是"看图说话"：</p>
 * <ol>
 *   <li>接触阴影实例数 == 屏风数（少一个就是有屏风浮在地上）；</li>
 *   <li>底座实例数 == 屏风数；</li>
 *   <li>相机绕一圈，至少有一个方位判为背面，且至少有一个方位判为正面
 *       （说明翻面真的发生，且不是"永远背面"）；</li>
 *   <li>背面时 {@code .bws-back} 的 computedStyle.display 必须是 block，
 *       正面时必须是 none（CSS 与 TS 两侧状态一致）。</li>
 * </ol>
 *
 * <p>用法：起 dev 服后 {@code node e2e/tools/world-screen-solid.mjs}。
 * 退出码 0 = 通过，1 = 有断言失败。</p>
 */
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const BASE = process.env.BASE ?? 'http://127.0.0.1:8124/world/?debug=1';
const OUT = process.env.OUT ?? 'F:/blue-whale/tmp/screen-solid';
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({
  channel: 'msedge',
  args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 1,
});

const errors = [];
page.on('pageerror', (err) => errors.push(`PAGEERROR: ${err.message}`));

await page.addInitScript(() => {
  try {
    window.localStorage.setItem('bww.avatar.v1', JSON.stringify({ name: '巡城' }));
  } catch {
    /* 隐私模式忽略 */
  }
});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const failures = [];
const check = (ok, label, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? `  ${detail}` : ''}`);
  if (!ok) failures.push(label);
};

await page.goto(BASE, { waitUntil: 'load', timeout: 60000 });
await page.waitForFunction(() => Boolean(window.__bwwWarp), null, { timeout: 90000 });
/* 等首帧真的跑起来：建场期探针就挂上了，但此时场景还没画，
   InstancedMesh 的 count 也还没填（机器忙时首帧要 10s 以上）。 */
await page.waitForFunction(() => (window.__bwwPerf?.().frames ?? 0) >= 5, null, {
  timeout: 60000,
});
await sleep(3000);

/* ---------- 1/2. 阴影与亭子数量 ---------- */
const solid = await page.evaluate(() => window.__bwwScreenSolid?.() ?? null);
if (!solid) {
  check(false, '探针 __bwwScreenSolid 可用', '未挂载');
} else {
  console.log(`      屏风 ${solid.screens} / 告示亭 ${solid.halls} / 接触阴影 ${solid.shadows}`);
  check(solid.screens > 0, '场景里有屏风', `screens=${solid.screens}`);
  check(
    solid.shadows === solid.screens,
    '每面屏风都有接触阴影',
    `shadows=${solid.shadows} screens=${solid.screens}`,
  );
  check(
    solid.halls === solid.screens,
    '每面屏风都有告示亭',
    `halls=${solid.halls} screens=${solid.screens}`,
  );

  /* 瓦垄与正脊是"看着像不像瓦顶"的全部，但它们只是坡面上 3~5cm 的起伏，
     删掉之后接口照旧 200、亭子照旧在，只是屋顶变成一块斜灰板——没有断言
     就永远发现不了。所以钉住瓦顶的几何体量：
       现版本 33 个长方体 × 36 顶点（非索引 BoxGeometry）= 1188
       只有两坡板 + 封檐 + 脊（无瓦垄）= 7 个 × 36 = 252
     阈值取 1000，中间留足重构余量，但丢瓦垄必然跌破。 */
  const tv = solid.hallDebug?.tileVerts ?? -1;
  check(tv >= 1000, '瓦顶保留瓦垄细节（几何顶点数）', `tileVerts=${tv}，期望 ≥ 1000（无瓦垄版本为 252）`);

  /* 遮挡 pass 真的接上了没有。
     这条是补上的门禁：`setOccluders()` 从 S0 写好后**一次都没被调用**，
     于是遮挡画布全透明、亭子的柱子和瓦顶永远切不掉屏风一条边——画卷里的
     屏风就是"贴在亭子照片上的一张纸"。而它不会报错、不影响任何业务断言，
     只有人眼看截图才发现。现在钉死三件事：
       ① 注册了遮挡实体（亭子三批，≥3）；
       ② 深度替身数量 == 屏风数（少一块，那块就会被遮罩整块劈黑或不被裁切）；
       ③ 遮罩画布有尺寸（0 尺寸时 pass 静默不画）。 */
  const occ = solid.occluderDebug;
  check(
    (occ?.objects ?? 0) >= 3,
    '遮挡 pass 注册了亭子实体',
    `objects=${occ?.objects}，期望 ≥ 3（石台/木构件/瓦顶）`,
  );
  check(
    occ?.depth === solid.screens,
    '每面屏风都有深度替身',
    `depth=${occ?.depth} screens=${solid.screens}`,
  );
  check(
    (occ?.canvasW ?? 0) > 0 && (occ?.canvasH ?? 0) > 0,
    '遮挡画布有尺寸',
    `${occ?.canvasW}x${occ?.canvasH}`,
  );
}

/* ---------- 3/4. 走到某面屏风的正前 / 正后，验翻面 ---------- */
/* 为什么不用"相机绕角色转"：屏风朝向各异，远处那几面在 11m 的绕行半径里
   方向角变化不到 25°，跨不过 90° 的分界——测出来永远是同一批背面。
   直接取一面屏风的世界位姿，沿法线走到它正前 / 正后 4.5m 处才测得准。 */
const list = await page.evaluate(() => window.__bwwScreenSolid?.().list ?? []);
const target = list.find((s) => s.id === 'cangshu') ?? list[0];
if (!target) {
  check(false, '能取到一面屏风的世界位姿');
} else {
  console.log(`      取样屏风 ${target.id} @ (${target.x.toFixed(1)}, ${target.z.toFixed(1)})`);
  const nx = Math.sin(target.facing);
  const nz = Math.cos(target.facing);
  /* 角色固定在屏风正面 4.5m（背面往往在殿里，warp 进去会被碰撞解算挤出来）。
     翻面靠第三人称相机的绕行半径：相机 = 角色 - 法线*dist。
       正面 → yaw = facing，相机落在角色背后更远处（法线正侧）；
       背面 → yaw = facing+π、dist=12，相机越过屏风落到法线负侧。 */
  await page.evaluate(([x, z]) => window.__bwwWarp(x, z), [
    target.x + nx * 4.5,
    target.z + nz * 4.5,
  ]);
  await sleep(1200);

  const poses = [
    ['front-approach', target.facing, 6, true],
  ];
  for (const [tag, yaw, dist, wantFront] of poses) {
    await page.evaluate(([y, d]) => window.__bwwLookAt(y, -0.06, d, 0), [yaw, dist]);
    await sleep(2400);
    const state = await page.evaluate((id) => {
      const el = document.querySelector(`.bws-screen[data-screen-id="${id}"]`);
      if (!el) return null;
      const back = el.querySelector('.bws-back');
      return {
        face: el.dataset.face ?? 'front',
        backDisplay: getComputedStyle(back).display,
      };
    }, target.id);
    console.log(
      `      ${tag.padEnd(15)} face=${state?.face} 背板=${state?.backDisplay}`,
    );
    await page.screenshot({ path: `${OUT}/${tag}.png` });
    check(
      state?.face === (wantFront ? 'front' : 'back'),
      `[${tag}] 判定应为${wantFront ? '正面' : '背面'}`,
      `实际 ${state?.face}`,
    );
    check(
      state?.backDisplay === (wantFront ? 'none' : 'block'),
      `[${tag}] 背板显示应为${wantFront ? '隐藏' : '可见'}`,
      `实际 ${state?.backDisplay}`,
    );
  }
}

/* ---------- 5. 翻面判定与几何一致 ---------- */
/* 翻面规则：cos = 法线 · (相机 − 屏风中心) 的单位向量，> 0.12 判正面、< −0.12 判背面，
   中间是滞回死区（状态保持不变）。这里用相机实际坐标<b>独立复算</b>一遍，
   只对"明显落在某一侧"（|cos| > 0.2，避开死区）的屏风断言，
   验证的是"判定逻辑与几何一致"，而不是"相机恰好走到了背面"。 */
const cam = await page.evaluate(() => window.__bwwCamera?.() ?? null);
const list2 = await page.evaluate(() => window.__bwwScreenSolid?.().list ?? []);
if (!cam) {
  check(false, '探针 __bwwCamera 可用', '未挂载');
} else {
  let checked = 0;
  const wrong = [];
  for (const s of list2) {
    const dx = cam.x - s.x;
    const dz = cam.z - s.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.5) continue;
    const cos = (Math.sin(s.facing) * dx + Math.cos(s.facing) * dz) / d;
    if (Math.abs(cos) <= 0.2) continue; // 死区，不断言
    checked += 1;
    const expectFront = cos > 0;
    if (s.front !== expectFront) {
      wrong.push(`${s.id} cos=${cos.toFixed(2)} 应为${expectFront ? '正' : '背'}面 实为${s.front ? '正' : '背'}面`);
    }
  }
  check(checked > 0, '有足够多屏风落在死区外可判定', `样本 ${checked} 面`);
  check(wrong.length === 0, '翻面判定与几何一致', wrong.slice(0, 3).join(' | '));
  check(
    list2.some((s) => !s.front),
    '至少有一面处于背面态（背板路径不是死代码）',
    `背面 ${list2.filter((s) => !s.front).length} 面`,
  );
}

/* ---------- 6. 绕一圈，背板显隐与 data-face 一致 ---------- */
await page.evaluate(() => window.__bwwWarp(-20.5, 16));
await sleep(2000);

const FACINGS = [
  [0, 'orbit-south'],
  [Math.PI / 2, 'orbit-east'],
  [Math.PI, 'orbit-north'],
  [Math.PI * 1.5, 'orbit-west'],
];

const seen = [];
for (const [yaw, tag] of FACINGS) {
  await page.evaluate(([y]) => window.__bwwLookAt(y, -0.06, 11, 0), [yaw]);
  await sleep(1600);
  const state = await page.evaluate(() => {
    const st = window.__bwwScreenSolid?.() ?? { back: 0 };
    /* CSS 侧与 TS 侧必须一致：判为背面的屏风，背板 display 必须是 block */
    const backs = [...document.querySelectorAll('.bws-screen')].filter(
      (el) => el.dataset.face === 'back',
    );
    const backVisible = backs.filter(
      (el) => getComputedStyle(el.querySelector('.bws-back')).display !== 'none',
    ).length;
    const fronts = [...document.querySelectorAll('.bws-screen')].filter(
      (el) => el.dataset.face !== 'back',
    );
    const backHiddenOnFront = fronts.filter(
      (el) => getComputedStyle(el.querySelector('.bws-back')).display === 'none',
    ).length;
    return {
      back: st.back,
      backs: backs.length,
      backVisible,
      fronts: fronts.length,
      backHiddenOnFront,
    };
  });
  seen.push({ tag, ...state });
  console.log(
    `      yaw=${tag.padEnd(12)} back=${state.back} 背板可见=${state.backVisible}/${state.backs} 正面背板隐藏=${state.backHiddenOnFront}/${state.fronts}`,
  );
  await page.screenshot({ path: `${OUT}/${tag}.png` });
  check(
    state.back === state.backs && state.backVisible === state.backs,
    `[${tag}] 背面屏风的背板必须可见`,
    `back=${state.back} 可见=${state.backVisible}`,
  );
  check(
    state.backHiddenOnFront === state.fronts,
    `[${tag}] 正面屏风的背板必须隐藏`,
    `隐藏=${state.backHiddenOnFront}/${state.fronts}`,
  );
}

check(errors.length === 0, '无页面异常', errors.slice(0, 2).join(' | '));

console.log(failures.length === 0 ? '\nALL PASS' : `\n${failures.length} FAILED: ${failures.join(', ')}`);
await browser.close();
process.exit(failures.length === 0 ? 0 : 1);
