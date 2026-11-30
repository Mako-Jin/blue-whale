/**
 * 蓝鲸城（whale-world）英文界面中文残留扫描。
 *
 * 前置：先起 dev server
 *   pnpm --filter whale-world dev -- --port 8124
 *   BASE=http://127.0.0.1:8124/world/ node tools/world-i18n-scan.mjs
 *
 * 做法：注入语言偏好 en-US 后进场景，逐个打开所有 HTML 面板（角色 / 传送门 /
 * 数据厅 / 城图 / 问话 / 喊话），把可见文本节点里含中日韩字符的项收集起来。
 *
 * 口径：
 *   · 只扫 DOM（含 CSS3D 里的真实 DOM），canvas 烤字（数据厅 / 牌坊 / 舆图）扫不到，
 *     由 check_world_language.py 的渲染点检查兜住；
 *   · 不看视口位置——3D 里的标签在屏幕外也算"会被人看到"，只要不透明就算命中；
 *   · 玩家自己填的名（含中文）与后台下发的业务数据会命中，属预期噪音，人工判读；
 *   · 有命中即退出码 1，便于当回归门禁用。
 */
import { chromium } from '@playwright/test';

const BASE = (process.env.BASE || 'http://127.0.0.1:8124/world/') + '?debug=1';
const WANT = process.env.WANT || 'en-US';

const browser = await chromium.launch({
  channel: 'msedge',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: WANT });
await ctx.addInitScript((lang) => {
  // 只认显式偏好：设施本身不读 navigator.language，这里必须写共享键
  window.localStorage.setItem('whale-admin-lang', lang);
}, WANT);

const page = await ctx.newPage();
const pageErrors = [];
page.on('pageerror', (e) => pageErrors.push(e.message));

await page.goto(BASE, { waitUntil: 'load' });
await page.waitForTimeout(5000);

/* 扫当前 DOM：返回 [{ scope, tag, text }]（已去重、已过滤隐藏元素） */
const scan = async (scope) =>
  page.evaluate((scopeName) => {
    const CJK = /[\u4e00-\u9fff]/;
    const seen = new Set();
    const hits = [];
    const visible = (el) => {
      const st = window.getComputedStyle(el);
      if (st.display === 'none' || st.visibility === 'hidden' || Number(st.opacity) === 0) {
        return false;
      }
      if (el.closest('.bww-hidden')) {
        return false;
      }
      /* 祖先 display:none 不会改子孙的 computed display，只能看盒子是否真的排出来 */
      return el.getClientRects().length > 0;
    };
    const push = (text, tag, sel) => {
      const t = text.replace(/\s+/g, ' ').trim();
      if (!t || !CJK.test(t)) {
        return;
      }
      const key = `${tag}|${t}`;
      if (seen.has(key)) {
        return;
      }
      seen.add(key);
      hits.push({ scope: scopeName, tag, sel, text: t.slice(0, 90) });
    };
    // 4 === NodeFilter.SHOW_TEXT；在 page.evaluate 里引用浏览器全局会被 node 侧 ESLint 判 no-undef
    const walker = document.createTreeWalker(document.body, 4);
    let node = walker.nextNode();
    while (node) {
      const el = node.parentElement;
      if (el && visible(el) && !['SCRIPT', 'STYLE'].includes(el.tagName)) {
        const sel = el.id ? `#${el.id}` : `${el.tagName.toLowerCase()}.${el.className || ''}`;
        push(node.nodeValue || '', el.tagName.toLowerCase(), sel.slice(0, 60));
      }
      node = walker.nextNode();
    }
    for (const el of document.querySelectorAll('[title],[aria-label],[placeholder]')) {
      if (!visible(el)) {
        continue;
      }
      const sel = el.id ? `#${el.id}` : el.tagName.toLowerCase();
      for (const attr of ['title', 'aria-label', 'placeholder']) {
        push(el.getAttribute(attr) || '', `${el.tagName.toLowerCase()}@${attr}`, sel);
      }
    }
    return hits;
  }, scope);

const press = async (key) => {
  await page.keyboard.press(key);
  await page.waitForTimeout(700);
};
const esc = async () => press('Escape');

const all = [];
const collect = async (scope) => {
  const state = await page.evaluate(() => {
    const cls = (id) => document.getElementById(id)?.className ?? 'missing';
    return {
      char: cls('bww-char-panel'),
      portal: cls('bww-portal-panel'),
      map: cls('bww-map-panel'),
      say: cls('bww-say-panel'),
      chat: cls('bww-chat-panel'),
    };
  });
  console.log(`\n=== ${scope}  面板态 char[${state.char}] portal[${state.portal}] map[${state.map}] say[${state.say}] chat[${state.chat}]`);
  const hits = await scan(scope);
  all.push(...hits);
  console.log(`--- ${scope}：${hits.length} 命中`);
  for (const h of hits) {
    console.log(`  [${h.tag}] ${h.sel}  ${h.text}`);
  }
};

/* 1. 首次入城：录名入城面板自动打开 */
await collect('charpanel');

/* 2. 城图（面板是 HTML，图上文字是 canvas 另说） */
await esc();
await press('KeyM');
await collect('map');
await esc();

/* 3. 喊话面板 */
await press('KeyQ');
await collect('say');
/* 关面板必须用 Esc：输入框有焦点时 KeyQ 会被当成打字，面板关不掉 */
await esc();

/* 4. 传送门面板：点工具栏按钮（按 E 会被近处屏风抢走，测不到面板本身） */
await page.evaluate(() => window.__bwwWarp?.(0, 40));
await page.waitForTimeout(500);
await page.locator('[data-action="portal"]').click({ force: true });
await page.waitForTimeout(800);
await collect('portal');
await esc();

/* 5. 数据厅：匾额与标题在 DOM，指标数字与折线在 canvas */
await press('KeyV');
await page.waitForTimeout(1200);
await collect('datahall');
await esc();

/* 6. 问话面板：直接开卫临（不必走过去，面板文案与距离无关） */
const opened = await page.evaluate(() => window.__bwwTalk?.('guard-wei') ?? false);
if (opened) {
  await page.waitForTimeout(800);
  await collect('chat');
  await esc();
} else {
  console.log('\n[skip] 问话面板未打开（__bwwTalk 不可用）');
}

/* 7. 走近城民：他会自己嘟囔一句（气泡是瞬时 DOM，只有站到跟前才出现） */
const npc = await page.evaluate(() => window.__bwwNpcAt?.('guard-wei') ?? null);
if (npc) {
  await page.evaluate(({ x, z }) => window.__bwwWarp?.(x, z + 2.4), npc);
  await page.waitForTimeout(1500);
  await collect('npc-talk');
}

/* 8. HUD 与 3D 标签（NPC 名牌 / 传送门名牌 / 委托标记） */
await collect('hud');

/* 9. 屏风页：贴着屏风打开的是一整套真业务页（页签 / KPI / 图表 / 表头 / 分页），
   它是城里字最多的一块界面，之前一直没被扫到。注入演示快照是为了连"后端没本地化"
   的那条路径一起测——真实链路由服务端按 Accept-Language 出串，这里测的是兜底。 */
const scanPlanar = (scope) =>
  page.evaluate((scopeName) => {
    const CJK = /[\u4e00-\u9fff]/;
    const root = document.getElementById('bww-planar');
    if (!root) {
      return [];
    }
    const seen = new Set();
    const hits = [];
    const push = (text, tag, sel) => {
      const t = text.replace(/\s+/g, ' ').trim();
      if (!t || !CJK.test(t) || seen.has(t)) {
        return;
      }
      seen.add(t);
      hits.push({ scope: scopeName, tag, sel, text: t.slice(0, 90) });
    };
    // 4 === NodeFilter.SHOW_TEXT；同上，避免 no-undef
    const walker = document.createTreeWalker(root, 4);
    let node = walker.nextNode();
    while (node) {
      const el = node.parentElement;
      if (el && el.getClientRects().length > 0) {
        push(node.nodeValue || '', el.tagName.toLowerCase(), `.${el.className || ''}`);
      }
      node = walker.nextNode();
    }
    for (const el of root.querySelectorAll('[title],[aria-label],[placeholder]')) {
      for (const attr of ['title', 'aria-label', 'placeholder']) {
        push(el.getAttribute(attr) || '', `${el.tagName.toLowerCase()}@${attr}`,
          `.${el.className || ''}`);
      }
    }
    return hits;
  }, scope);

for (const id of ['shumi', 'shibo']) {
  // enter() 返回 void，只能按"探针存在"判断可用性
  const ok = await page.evaluate((sid) => {
    if (typeof window.__bwwScreenOpen !== 'function') {
      return false;
    }
    window.__bwwScreenOpen(sid);
    return true;
  }, id);
  if (!ok) {
    console.log(`\n[skip] 屏风页 ${id} 打不开（__bwwScreenOpen 不可用）`);
    continue;
  }
  await page.waitForTimeout(700);
  await collect(`screen-${id}-degraded`);
  await page.evaluate((sid) => window.__bwwScreenMock?.(sid), id);
  await page.waitForTimeout(1300);
  await collect(`screen-${id}-mock`);
  /* 详情区是最容易漏的一块（字段名走 t()、值按数据口径原样） */
  await page.evaluate(() => {
    const row = document.querySelector('#bww-planar .bwsp-row');
    row?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
  await page.waitForTimeout(1200);
  const detailHits = await scanPlanar(`screen-${id}-detail`);
  all.push(...detailHits);
  console.log(`--- screen-${id}-detail：${detailHits.length} 命中`);
  for (const h of detailHits) {
    console.log(`  [${h.tag}] ${h.sel}  ${h.text}`);
  }
  await page.evaluate(() => window.__bwwScreenExit?.());
  await page.waitForTimeout(500);
}

/* 8. 画布烤字：DOM 扫不到（舆图司地面舆图），只能比对像素指纹。
   先等它稳定（未登录时会重试三次，每次重画都会改指纹），再记英文态的指纹，
   切回中文后重读：指纹不变就说明 relabel 没接上——数据一字未动，
   错的正是"切了语言但图没重画"这一种静默失败。 */
const groundState = async () =>
  page.evaluate(() => {
    const g = window.__bwwMapGround?.();
    return g ? { note: g.note, digest: g.digest } : null;
  });
const waitStableGround = async () => {
  let last = null;
  let same = 0;
  for (let i = 0; i < 25; i++) {
    const cur = await groundState();
    if (cur && last && cur.digest === last.digest && cur.note === last.note) {
      same += 1;
      if (same >= 2) {
        return cur;
      }
    } else {
      same = 0;
    }
    last = cur;
    await page.waitForTimeout(500);
  }
  return last;
};
const paintEn = await waitStableGround();
await page.evaluate(() => document.querySelector('[data-action="lang"]')?.click());
await page.waitForTimeout(1000);
const paintZh = await waitStableGround();
const canvasRepaint =
  Boolean(paintEn) &&
  Boolean(paintZh) &&
  paintEn.note === paintZh.note &&
  paintEn.digest !== paintZh.digest;
console.log(
  `\n${canvasRepaint ? 'PASS' : 'FAIL'}  切语言后地面舆图重画` +
    `（note ${paintEn?.note} / digest ${paintEn?.digest} -> ${paintZh?.digest}）`,
);

console.log(`\n合计 ${all.length} 条含中文文本；pageerror ${pageErrors.length} 条`);
if (pageErrors.length) {
  console.log(pageErrors.slice(0, 5).join('\n'));
}

await browser.close();
process.exit(all.length === 0 && pageErrors.length === 0 && canvasRepaint ? 0 : 1);
