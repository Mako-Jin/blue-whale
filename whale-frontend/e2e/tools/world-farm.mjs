/**
 * 南郊农庄主线冒烟 —— 出城、播种、浇水、刷新仍在、成熟收获、送茶楼、回禀，整条链真按键盘走一遍。
 *
 * <p>为什么不能只读 `bww-farm` 存档：农场最容易坏的地方不是状态机算错，而是
 * **入口没接上**——走不到农庄、E 提示不亮、按下去没动作、收获后粮仓没记。
 * 这些都不报错，玩家只会觉得"城外那片地是块贴图"。所以除加速成熟外，
 * 播种 / 浇水 / 收获 / 送菜全部走真 warp + 真 E / F 键。</p>
 *
 * <p>「加速成熟」只能改存档里的 `plantedAt`：生长按绝对时间戳推进（`farm-plots.ts`），
 * 没有测试专用的时间快进口；把种下时间改到 30 分钟前再刷新，等价于离线了一夜。</p>
 *
 * 用法：BASE=http://127.0.0.1:8125/world/?guest=1 node tools/world-farm.mjs
 */

import { chromium } from '@playwright/test';

const BASE = process.env.BASE ?? 'http://127.0.0.1:8125/world/?guest=1';
/* BASE 允许自带查询串（本机必须带 guest=1 才是游客态，否则停在入口登录页）：
   已经带 ? 时用 & 续接，别拼出 world/?guest=1?debug=1 这种把 debug 吞掉的地址。 */
const SEP = BASE.includes('?') ? '&' : '?';

/** 冬季（萝卜）钉死，别让用例随现实日期换作物；天气同样钉晴，免得雨伞抢镜头。 */
const WORLD_QUERY = 'debug=1&season=3&weather=clear';

/** 第一块菜畦的世界坐标（与 farm-layout.ts 的 8 列 × 4 行同源：x0=-14，z0=136.1） */
const PLOT_0 = { x: -14, z: 136.1 };

/** 外城茶楼中心（tea-house.ts：半径 94、方位角 −37.5°）；站在南侧 11 米即进入委托半径 12 */
const TEA_HOUSE = { x: 74.58, z: -57.22 };
const TEA_STAND = { x: TEA_HOUSE.x, z: TEA_HOUSE.z + 11.2 };

/** 老农田伯（npc.ts：农舍门廊前，FARM.house = -22,157、深 6） */
const FARMER = { x: -22, z: 152.6 };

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
  // 与 world-path 一致：不强制 swiftshader，软渲 2fps 会让"等它走完"变成长跑
  args: ['--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', (error) => errors.push(String(error)));

await page.addInitScript(() => {
  // 只备形象档案；农场存档必须留给 localStorage 自己长（[4] 要验持久化）
  localStorage.setItem(
    'bww.avatar.v1',
    JSON.stringify({
      name: '赶路人',
      height: 1,
      build: 1,
      faceWidth: 1,
      skin: '#e8c4a0',
      robe: '#2b4a63',
      hair: '#15110f',
    }),
  );
});

async function goto() {
  await page.goto(`${BASE}${SEP}${WORLD_QUERY}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.__bwwWarp === 'function', { timeout: 30000 });
  // 开场 loading 1.6s 才退场，太早点屏幕会点到遮罩上
  await page.waitForTimeout(2000);
}

const debug = () => page.evaluate(() => window.__bwwDebug());
const pathState = () => page.evaluate(() => window.__bwwPath());
const quests = () => page.evaluate(() => window.__bwwQuests());
const questById = async (id) => (await quests()).find((q) => q.id === id);
const questHud = () => page.evaluate(() => window.__bwwQuestHud());
const questMarks = () => page.evaluate(() => window.__bwwQuestMarks());
const chatState = () => page.evaluate(() => window.__bwwDebug().chat);
const npcAt = (id) => page.evaluate((npcId) => window.__bwwNpcAt(npcId), id);

/** 农场存档：世界启动时读入内存，但**每次农事动作后**都会写回，所以读它就是读当前状态 */
const farmSave = () =>
  page.evaluate(() => {
    const raw = localStorage.getItem('bww-farm');
    return raw ? JSON.parse(raw) : null;
  });

const toast = () =>
  page.evaluate(() => {
    const el = document.getElementById('bww-toast');
    return el
      ? {
          shown: el.classList.contains('bww-show'),
          text: (el.textContent ?? '').replace(/\s+/g, ' '),
        }
      : { shown: false, text: '' };
  });

/** 轮询提示条：农事回执会被委托回执顶掉，采样窗口内命中即可 */
async function toastSaid(fragment, budgetMs = 2200) {
  const until = Date.now() + budgetMs;
  let last = { shown: false, text: '' };
  while (Date.now() < until) {
    last = await toast();
    if (last.text.includes(fragment)) return last;
    await page.waitForTimeout(100);
  }
  return last;
}

const warp = async (x, z) => {
  await page.evaluate(([px, pz]) => window.__bwwWarp(px, pz), [x, z]);
  await page.waitForTimeout(340);
};

/** 等自动寻路自己停下（抵达或受阻）；固定睡时长在低帧率机器上会变成看运气 */
async function walkUntilStop(limitMs = 45000) {
  let stopped = true;
  try {
    await page.waitForFunction(() => window.__bwwPath().active === false, {
      timeout: limitMs,
      polling: 150,
    });
  } catch {
    stopped = false;
  }
  return { stopped, path: await pathState(), at: await debug() };
}

const questCard = () =>
  page.evaluate(() => {
    const el = document.querySelector('.bww-chat-quest');
    const btn = el?.querySelector('.bww-quest-act');
    return {
      shown: Boolean(el?.classList.contains('bww-show')),
      text: (el?.textContent ?? '').replace(/\s+/g, ' ').trim(),
      btn: btn?.textContent ?? '',
    };
  });

/** 走到老农身边按 F；他是站位 NPC，位置固定 */
async function talkToFarmer() {
  await warp(FARMER.x + 1.2, FARMER.z + 1.2);
  await page.keyboard.press('KeyF');
  await page.waitForTimeout(420);
  return chatState();
}

/* ---------------------------------------------------------------- [0] 干净存档 */
console.log('\n[0] 干净存档');
await goto();
await page.evaluate(() => localStorage.removeItem('bww-farm'));
await goto();
ok((await farmSave()) === null, '农庄初始没有存档（不会带上一轮的菜）');

/* -------------------------------------------------------- [1] 出城走到农庄 */
console.log('\n[1] 出城通道：从南门御道走进农庄');
ok(
  (await page.evaluate(() => typeof window.__bwwWalkTo === 'function')) === true,
  '寻路探针可用',
);
await warp(0, 100);
const before = await debug();
ok(Math.abs(before.z - 100) < 1, `先站在南门内侧（z=${before.z}）`);

await page.evaluate(() => window.__bwwWalkTo(0, 140));
const arrived = await walkUntilStop();
ok(arrived.stopped, '自动寻路走到了终点（没有半路卡住）');
ok(arrived.at.z > 130.5, `玩家已出南门进入农庄（z=${arrived.at.z}）`);
ok((await farmSave()) === null, '走到农庄不会凭空产生存档');

/* -------------------------------------------------- [2] 老农与委托入口 */
console.log('\n[2] 老农与委托入口');
const farmer = await npcAt('farmer-tian');
ok(Boolean(farmer), '农庄里有老农田伯');
ok(
  farmer && Math.abs(farmer.x - FARMER.x) < 2 && Math.abs(farmer.z - FARMER.z) < 2,
  `田伯站在农舍门廊前（${farmer?.x}, ${farmer?.z}）`,
);
const chat1 = await talkToFarmer();
ok(chat1.open === true && chat1.persona === 'farmer-tian', '按 F 与田伯搭上话');
const card1 = await questCard();
ok(card1.shown === true, '面板里出现农事委托卡');
ok(card1.text.includes('田伯的托付'), '委托卡写着「田伯的托付」');
ok(card1.btn === '接下此事', `按钮是「接下此事」（实际「${card1.btn}」）`);
await page.click('.bww-chat-quest .bww-quest-act');
await page.waitForTimeout(360);
const accepted = await questById('tian-farm-harvest');
ok(accepted?.state === 'active', '接下后状态变「进行中」');
const hud1 = await questHud();
ok(hud1.visible === true && hud1.text.includes('田伯的托付'), '追踪面板挂上了这件委托');
ok(hud1.text.includes('0/4'), `面板进度从 0/4 起算（${hud1.text}）`);
await page.keyboard.press('Escape');
await page.waitForTimeout(220);

/* ---------------------------------------------------- [3] 播种 + 浇水 */
console.log('\n[3] 播种与浇水');
await warp(PLOT_0.x, PLOT_0.z);
await page.keyboard.press('KeyE');
const plantToast = await toastSaid('播下');
let save = await farmSave();
const cropId = save?.plots?.[0]?.cropId ?? '';
ok(Boolean(cropId), `第一畦种下了作物（${cropId}）`);
ok((save?.plots?.[0]?.plantedAt ?? 0) > 0, '存档记下了播种时间');
ok(plantToast.text.includes('播下'), `播种有回执（${plantToast.text}）`);

await page.keyboard.press('KeyE');
const waterToast = await toastSaid('浇过水');
save = await farmSave();
ok(save?.plots?.[0]?.wateredAt !== null, '存档记下了浇水时间');
ok(waterToast.text.includes('浇过水'), `浇水有回执（${waterToast.text}）`);
const step2 = await questById('tian-farm-harvest');
ok(step2?.steps[0] === true && step2?.steps[1] === true, '委托前两步（播种 / 浇水）已达成');
ok(step2?.steps[2] === false, '收获一步还没被顺带刷上');
const hud2 = await questHud();
ok(hud2.text.includes('2/4'), `面板进度 2/4（${hud2.text}）`);

/* ------------------------------------------------ [4] 刷新后存档仍在 */
console.log('\n[4] 刷新页面，菜畦与委托都还在');
await goto();
const afterReload = await farmSave();
ok(afterReload?.plots?.[0]?.cropId === cropId, '刷新后第一畦仍是同一株作物');
ok((afterReload?.plots?.[0]?.wateredAt ?? null) !== null, '刷新后浇水状态没丢');
const questReload = await questById('tian-farm-harvest');
ok(questReload?.state === 'active', '刷新后委托仍是进行中');
ok(questReload?.steps?.[0] === true && questReload?.steps?.[1] === true, '刷新后委托前两步仍在');

/* ----------------------------------------- [5] 加速成熟 → 收获入仓 */
console.log('\n[5] 加速成熟并收获');
await page.evaluate(() => {
  const raw = localStorage.getItem('bww-farm');
  if (!raw) return;
  const saved = JSON.parse(raw);
  // 生长按绝对时间戳推进：把种下时间拨到 30 分钟前，等价于离线了一夜
  saved.plots[0].plantedAt = Date.now() - 30 * 60_000;
  localStorage.setItem('bww-farm', JSON.stringify(saved));
});
await goto();
await warp(PLOT_0.x, PLOT_0.z);
await page.keyboard.press('KeyE');
const harvestToast = await toastSaid('收获');
save = await farmSave();
ok(save?.plots?.[0]?.cropId === null, '收获后菜畦回到空地');
ok((save?.granary?.[cropId] ?? 0) >= 2, `粮仓记下了收成（${cropId} ×${save?.granary?.[cropId] ?? 0}）`);
ok(save?.album?.includes(cropId) === true, '农事册收录了这种作物');
ok(harvestToast.text.includes('收获'), `收获有回执（${harvestToast.text}）`);
const step3 = await questById('tian-farm-harvest');
ok(step3?.steps[2] === true, '委托第三步（收获）已达成');
ok(step3?.steps[3] === false, '送茶楼一步还没被顺带刷上');

/* --------------------------------------------- [6] 送茶楼 → 可回禀 */
console.log('\n[6] 把新菜送到外城茶楼');
await warp(TEA_STAND.x, TEA_STAND.z);
await page.waitForTimeout(900);
const ready = await questById('tian-farm-harvest');
ok(ready?.state === 'ready', '站到茶楼前，委托变「可回禀」');
ok(ready?.steps?.every(Boolean) === true, '四步全部达成');
const hud3 = await questHud();
ok(hud3.text.includes('4/4') && hud3.text.includes('复命'), `面板提示回去复命（${hud3.text}）`);

/* ------------------------------------------------------- [7] 回禀交付 */
console.log('\n[7] 回农庄向田伯复命');
const chat2 = await talkToFarmer();
ok(chat2.open === true, '回到田伯身边再按 F');
const card2 = await questCard();
ok(card2.btn === '回禀', `可交时按钮变「回禀」（实际「${card2.btn}」）`);
await page.click('.bww-chat-quest .bww-quest-act');
await page.waitForTimeout(420);
const done = await questById('tian-farm-harvest');
ok(done?.state === 'done', '交付后状态「已完成」');
const hud4 = await questHud();
ok(hud4.visible === false, '交付后追踪面板收起');
const toastDone = await toast();
ok(toastDone.text.includes('委托已成'), `交付有回执（${toastDone.text}）`);
const mark = (await questMarks()).find((m) => m.id === 'farmer-tian');
ok(mark?.mark === null || mark?.mark === undefined, '交付后田伯头顶标记摘掉');

/* ------------------------------------------------ [8] 刷新后收成仍在 */
console.log('\n[8] 刷新页面，收成与交付状态都在');
await page.keyboard.press('Escape');
await page.waitForTimeout(220);
await goto();
const finalSave = await farmSave();
ok((finalSave?.granary?.[cropId] ?? 0) >= 2, '刷新后粮仓里的菜还在');
ok(finalSave?.album?.includes(cropId) === true, '刷新后农事册仍有这一笔');
const finalQuest = await questById('tian-farm-harvest');
ok(finalQuest?.state === 'done', '刷新后委托仍是「已完成」');

/* ------------------------------------------------------ [9] 收尾 */
console.log('\n[9] 无异常');
ok(errors.length === 0, `页面无未捕获异常${errors.length ? `：${errors[0]}` : ''}`);

console.log(`\n通过 ${passed} · 失败 ${failed}`);
await browser.close();
process.exit(failed === 0 ? 0 : 1);
