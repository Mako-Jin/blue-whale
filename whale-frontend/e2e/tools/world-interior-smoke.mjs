// S9 殿内冒烟：确认"宫殿可以走进去、能在里面走、能阅卷、能出来"。
//
// 为什么不能只看截图：殿内是 400 米高空的隔离空间，"进没进去 / 屏风有没有搬进来 /
// 出来有没有回到原位"三件事在截图里都可能都是"看不见"（相机没 snap、屏风没搬、
// 玩家被钳回城里）。这里用探针把四种可能分开断言：
//   1. 进殿：active / nodeKey / 屏风被搬到室内坐标；
//   2. 殿内可走：按 W 位移 > 1 米且不越墙；
//   3. 阅卷：贴脸后 body[data-screen-engaged] 有值（真屏风，不是摆设）；
//   4. 出殿：active 归 false、屏风搬回原位（坐标逐米比对）。
//
// 用法：node tools/world-interior-smoke.mjs
//   BASE 环境变量可改基址，默认独立开发服 8124。

import { chromium } from '@playwright/test';

const BASE = process.env.BASE || 'http://127.0.0.1:8124/world/?debug=1';
const browser = await chromium.launch({
  channel: 'msedge',
  args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

let failures = 0;
const ok = (cond, msg) => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${msg}`);
  if (!cond) failures++;
};
const errors = [];
page.on('console', (msg) => {
  if (msg.type() === 'error' && !/Failed to load resource/.test(msg.text())) {
    errors.push(msg.text());
  }
});
page.on('pageerror', (err) => errors.push('PAGEERROR ' + err.message));

await page.addInitScript(() => {
  try {
    window.localStorage.setItem('bww.avatar.v1', JSON.stringify({ name: '舰长' }));
  } catch {
    /* 忽略 */
  }
});

await page.goto(BASE, { waitUntil: 'load', timeout: 60000 });
await page.waitForTimeout(5000);

const indoor = () => page.evaluate(() => window.__bwwIndoor?.() ?? null);
const hint = () =>
  page.evaluate(() => document.getElementById('bww-portal-hint')?.textContent ?? '');

// 1) 探针齐备 + 入口表
const has = await page.evaluate(() => ({
  indoor: typeof window.__bwwIndoor === 'function',
  enter: typeof window.__bwwEnterHall === 'function',
  exit: typeof window.__bwwExitHall === 'function',
}));
ok(has.indoor && has.enter && has.exit, '殿内探针齐备（indoor / enter / exit）');

let st = await indoor();
ok(st && st.entries >= 30, `入口表覆盖全部殿坊（${st?.entries ?? 0} 处 ≥ 30）`);

// 2) 走到户部殿前：提示条应给"入殿"
await page.evaluate(() => window.__bwwWarp?.(16.05, 59.2));
await page.waitForTimeout(900);
const hintDoor = await hint();
ok(/入殿/.test(hintDoor), `殿前提示条给出入殿引导（"${hintDoor}"）`);

// 3) Enter 进殿
await page.keyboard.press('Enter');
await page.waitForTimeout(1500);
st = await indoor();
ok(st?.active === true, '按 Enter 进入殿内');
ok(st?.nodeKey === 'hubu-hall', `进入的是脚下这座殿（${st?.nodeKey}）`);
ok(st?.screenId === 'hubu-erp', `该殿业务屏风被带进殿内（${st?.screenId}）`);

// 屏风真的搬到了室内坐标（0, 594.8），而不是还立在殿前（15.2, 64.6）
const moved = st?.screenDetail?.stat;
ok(
  Boolean(moved) && Math.abs(moved.x) < 1 && Math.abs(moved.z - 594.8) < 1,
  `屏风落点在室内（x=${moved?.x}, z=${moved?.z}）`,
);
ok(st?.player?.y > 390, `玩家站在厅地面上（y=${st?.player?.y}，不是被城池钳回 0）`);

// 4) 殿内可走
const beforeWalk = st.player;
await page.keyboard.down('KeyW');
await page.waitForTimeout(1100);
await page.keyboard.up('KeyW');
await page.waitForTimeout(300);
st = await indoor();
const walkDist = Math.hypot(st.player.x - beforeWalk.x, st.player.z - beforeWalk.z);
ok(walkDist > 1, `殿内可自由行走（位移 ${walkDist.toFixed(1)} 米）`);
ok(st.player.y > 390, '行走后仍站在厅内（没掉回城里）');

// 5) 走近公案阅卷：贴脸态由 body 标记体现
const hintInside = await hint();
ok(/阅卷|出殿/.test(hintInside), `殿内提示条给出阅卷/出殿引导（"${hintInside}"）`);
await page.keyboard.press('KeyE');
await page.waitForTimeout(1500);
const engaged = await page.evaluate(() => document.body.dataset.screenEngaged ?? null);
ok(engaged === 'hubu-erp', `按 E 贴脸阅卷（engaged=${engaged}）`);

// 6) Esc 退屏风 → Esc 出殿 → 屏风搬回原位
await page.keyboard.press('Escape');
await page.waitForTimeout(1200);
await page.keyboard.press('Escape');
await page.waitForTimeout(1600);
st = await indoor();
ok(st?.active === false, '按 Esc 出殿');
ok(st?.screenId === null, '出殿后不再持有室内屏风');

const backList = await page.evaluate(() => window.__bwwScreenSolid?.().list ?? null);
if (backList) {
  const back = backList.find((s) => s.id === 'hubu-erp');
  ok(
    Boolean(back) && Math.abs(back.x - 15.2) < 1.5 && Math.abs(back.z - 64.6) < 1.5,
    `屏风搬回殿前原位（x=${back?.x}, z=${back?.z}）`,
  );
} else {
  ok(true, '屏风复位（无 screens 探针，跳过坐标比对）');
}
ok(Math.abs(st?.player?.y ?? 99) < 1, '出殿后回到地面高度');

// 7) 换一座殿（内城工部坊，朝向不同）：确认不是"只对户部写死"
await page.evaluate(() => window.__bwwEnterHall?.('gongbu-hall'));
await page.waitForTimeout(1600);
st = await indoor();
ok(st?.active === true && st?.nodeKey === 'gongbu-hall', '换一座殿也能进（工部坊）');
const gongbuScreen = st?.screenDetail?.stat;
ok(
  gongbuScreen?.id !== 'hubu-erp',
  `工部坊用的是自己的屏风（${gongbuScreen?.id}）`,
);
await page.keyboard.press('Escape');
await page.waitForTimeout(1600);
st = await indoor();
ok(st?.active === false, '工部坊出殿正常');

// 7.5) 厅悬在 400 米高空：走出殿门必须"出殿"，薄墙不许穿
await page.evaluate(() => window.__bwwEnterHall?.('hubu-hall'));
await page.waitForTimeout(1600);
st = await indoor();
ok(st?.active === true, '回户部殿复测墙与门');

// 朝殿门（+z）走 3 秒：越过门线应走正常出殿流程，而不是在殿外半空里跑
await page.evaluate(() => window.__bwwLook?.(Math.PI, 0.4, 6));
await page.keyboard.down('KeyW');
await page.waitForTimeout(3000);
await page.keyboard.up('KeyW');
await page.waitForTimeout(1800);
st = await indoor();
ok(st?.active === false, '走出殿门自动出殿（不会悬在 400 米高空）');
ok(Math.abs(st?.player?.y ?? 99) < 1, `出殿后落回地面（y=${st?.player?.y}）`);

// 再进殿，定点到主厅东墙南段前（避开东耳房门洞），朝东疾走 2 秒：
// 墙只有 0.4 米厚，掉了帧也不能跨过去（墙体中心 x=9，带半身宽应停在 8.41 附近）
await page.evaluate(() => window.__bwwEnterHall?.('hubu-hall'));
await page.waitForTimeout(1600);
await page.evaluate(() => window.__bwwIndoorWarp?.(8, 603));
await page.waitForTimeout(250);
await page.evaluate(() => window.__bwwLook?.(-Math.PI / 2, 0.4, 6));
await page.keyboard.down('KeyW');
await page.waitForTimeout(2000);
await page.keyboard.up('KeyW');
await page.waitForTimeout(300);
st = await indoor();
ok(
  (st?.player?.x ?? 99) < 8.8 && (st?.player?.x ?? 0) > 7.9,
  `东向疾走被主厅东墙挡住（x=${st?.player?.x}）`,
);
ok((st?.player?.y ?? 0) > 390, `撞墙后仍在厅内（y=${st?.player?.y}）`);

// 耳房同样验一次（耳房东墙 x=17，中间隔着耳房门洞与家具）
await page.evaluate(() => window.__bwwIndoorWarp?.(10, 600.4));
await page.waitForTimeout(250);
await page.evaluate(() => window.__bwwLook?.(-Math.PI / 2, 0.4, 6));
await page.keyboard.down('KeyW');
await page.waitForTimeout(2000);
await page.keyboard.up('KeyW');
await page.waitForTimeout(300);
st = await indoor();
ok(
  (st?.player?.x ?? 99) < 16.8 && (st?.player?.x ?? 0) > 15.8,
  `东向疾走被耳房东墙挡住（x=${st?.player?.x}）`,
);
await page.keyboard.press('Escape');
await page.waitForTimeout(1600);

// 8) JS 异常
ok(errors.length === 0, `无 JS 异常（${errors.length}）`);
if (errors.length) {
  console.log(errors.slice(0, 6).join('\n'));
}

console.log(failures === 0 ? '\nALL PASS' : `\n${failures} FAILED`);
await browser.close();
process.exit(failures === 0 ? 0 : 1);
