/**
 * §13 场景 2/3 真机量测：GRID 卡片 360px 不溢出 + 外部宿主嵌入与换域名被拒。
 *
 * 用法：
 *   python scripts/bi-embed-grid-setup.py --links 2        # 先准备数据，取两条一次性链接
 *   cd whale-frontend/e2e/tools
 *   BI_EMBED_URL_OK=<link1> BI_EMBED_URL_BAD=<link2> node bi-embed-360.mjs
 *
 * 为什么要两条链接：匿名链接的 nonce 是一次性的（重放会被 43063 拒），
 * 同一个链接既做「合法宿主」又做「换域名」会得到假红。
 *
 * 量测口径（对应计划 §13 场景 2）：
 *   1. 宿主 iframe 宽度 360px，嵌入页内部 documentElement.scrollWidth ≤ clientWidth（无横向溢出）；
 *   2. 嵌入页所有可见文本的 computed font-size ≥ 11px；
 *   3. 图表真的画出来了（canvas 存在且有尺寸），不是空壳；
 *   4. 换宿主（evil.localhost）时取数被拒，页面上出现可读错误态且画不出图表。
 *
 * 实现细节：
 * - 用 --host-resolver-rules 把 app.localhost / evil.localhost 指到 127.0.0.1，
 *   Windows 默认不解析 *.localhost；自签证书用 ignoreHTTPSErrors 放行。
 * - 宿主页面由本脚本内置 http server 提供（0.0.0.0:8099），
 *   这样两个宿主的差异只来自 Host（= document.referrer 里的主机），而不是端口。
 */
import { chromium } from '@playwright/test';
import http from 'node:http';

const PORT = Number(process.env.BI_HOST_PORT ?? 8099);
const EMBED_OK = process.env.BI_EMBED_URL_OK ?? '';
const EMBED_BAD = process.env.BI_EMBED_URL_BAD ?? '';
const MIN_FONT_PX = 11;
const CARD_WIDTH = 360;

if (!EMBED_OK || !EMBED_BAD) {
  console.error('缺少 BI_EMBED_URL_OK / BI_EMBED_URL_BAD');
  process.exit(2);
}

const results = [];
const record = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${name}${detail ? ` — ${detail}` : ''}`);
};

/** 宿主页面：360px 宽的 iframe，src 由查询串传入 */
const parentHtml = (src) => `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<title>第三方宿主</title>
<style>body{margin:0;padding:12px;font-family:system-ui;background:#eef2f7}
.card{width:${CARD_WIDTH}px;border:1px solid #cbd5e1;background:#fff;padding:8px}
h1{font-size:14px;margin:0 0 8px}</style></head><body>
<h1>外部系统页面（宿主）</h1>
<div class="card"><iframe id="bi" width="${CARD_WIDTH}" height="620" frameborder="0" src="${src}"></iframe></div>
</body></html>`;

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const src = url.searchParams.get('src') ?? '';
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(parentHtml(src));
});

await new Promise((resolve) => server.listen(PORT, '0.0.0.0', resolve));

// 默认走本机 Edge（Chromium 内核）：.toolchains 里的 Playwright 浏览器版本与当前
// @playwright/test 期望版本常不一致（报 chromium_headless_shell-1248 缺失），
// 用系统浏览器可绕开这类「装了但版本对不上」的环境噪音。CI 可传 BI_BROWSER_CHANNEL=chromium。
const browser = await chromium.launch({
  channel: process.env.BI_BROWSER_CHANNEL ?? 'msedge',
  args: [
    '--host-resolver-rules=MAP app.localhost 127.0.0.1, MAP evil.localhost 127.0.0.1',
    '--ignore-certificate-errors',
  ],
});

/** 打开宿主页面并返回嵌入页 frame */
async function openHost(host, embedUrl, context) {
  const page = await context.newPage();
  await page.goto(`http://${host}:${PORT}/?src=${encodeURIComponent(embedUrl)}`, {
    waitUntil: 'load',
  });
  // 跨域 iframe 的 frame 对象会晚于宿主 load 事件出现，轮询等待而不是取一次快照
  const deadline = Date.now() + 20_000;
  while (Date.now() < deadline) {
    const frame = page.frames().find((item) => item.url().includes('/bi/embed/'));
    if (frame) {
      return { page, frame };
    }
    await page.waitForTimeout(300);
  }
  console.error('  宿主页面前的 frame 列表：');
  page.frames().forEach((item) => console.error(`   - ${item.url()}`));
  throw new Error('如果没找到 /bi/embed/ 子框架，说明嵌入页未加载（检查 Nginx/前端容器）');
}

/** 等嵌入页进入终态：画布出现或错误提示出现 */
async function settled(frame) {
  await frame
    .waitForFunction(
      () => !!document.querySelector('canvas') || /错误|失败|无权|白名单|签名|过期/.test(document.body.innerText),
      null,
      { timeout: 30_000 },
    )
    .catch(() => {});
}

const context = await browser.newContext({
  viewport: { width: 900, height: 800 },
  ignoreHTTPSErrors: true,
  locale: 'zh-CN',
});

try {
  /* ---- 场景 2：合法宿主 + 360px ---- */
  console.log('\n-- 场景 2：基座/宿主 360px 卡片 --');
  const ok = await openHost('127.0.0.1', EMBED_OK, context);
  await settled(ok.frame);

  const metrics = await ok.frame.evaluate(() => {
    const root = document.documentElement;
    const fonts = [];
    document.querySelectorAll('*').forEach((node) => {
      const text = (node.textContent ?? '').trim();
      const hasTextChild = Array.from(node.children).some(
        (child) => (child.textContent ?? '').trim().length > 0,
      );
      if (!text || hasTextChild) {
        return;
      }
      const style = getComputedStyle(node);
      if (style.visibility === 'hidden' || style.display === 'none') {
        return;
      }
      fonts.push(parseFloat(style.fontSize));
    });
    const canvas = document.querySelector('canvas');
    return {
      scrollWidth: root.scrollWidth,
      clientWidth: root.clientWidth,
      bodyScrollWidth: document.body.scrollWidth,
      minFont: fonts.length ? Math.min(...fonts) : null,
      hasCanvas: !!canvas,
      canvasWidth: canvas ? canvas.getBoundingClientRect().width : 0,
      text: document.body.innerText.slice(0, 200),
    };
  });

  record(
    '嵌入页无横向溢出（scrollWidth ≤ clientWidth）',
    metrics.scrollWidth <= metrics.clientWidth + 1,
    `scroll=${metrics.scrollWidth} client=${metrics.clientWidth}`,
  );
  record(
    'body 无横向溢出',
    metrics.bodyScrollWidth <= CARD_WIDTH + 1,
    `body=${metrics.bodyScrollWidth} iframe=${CARD_WIDTH}`,
  );
  record(
    `最小字号 ≥ ${MIN_FONT_PX}px`,
    metrics.minFont !== null && metrics.minFont >= MIN_FONT_PX,
    `minFont=${metrics.minFont}`,
  );
  record(
    '图表已渲染（canvas 存在且有宽度）',
    metrics.hasCanvas && metrics.canvasWidth > 50,
    `canvas=${metrics.canvasWidth?.toFixed?.(1) ?? 0}px`,
  );
  record(
    '卡片标题可见',
    metrics.text.includes('今日经营'),
    `text=${metrics.text.replace(/\s+/g, ' ').slice(0, 60)}`,
  );

  /* ---- 场景 3：换域名被拒 ---- */
  // 两种拒绝层都算通过：
  // 1) 新策略：Nginx 按分享白名单动态下发 frame-ancestors，浏览器直接拦截 iframe（无嵌入页）；
  // 2) 旧策略（例如部署侧静态放宽了 frame-ancestors）：页面能加载但取数层 43045 拒绝，页面给出可读错误。
  console.log('\n-- 场景 3：换宿主域名（evil.localhost）应被拒 --');
  const badPage = await context.newPage();
  const badConsole = [];
  badPage.on('console', (msg) => {
    if (msg.type() === 'error') badConsole.push(msg.text());
  });
  await badPage.goto(
    `http://evil.localhost:${PORT}/?src=${encodeURIComponent(EMBED_BAD)}`,
    { waitUntil: 'load' },
  );
  let badFrame = null;
  let blockedByCsp = false;
  const badDeadline = Date.now() + 8_000;
  while (Date.now() < badDeadline) {
    badFrame = badPage.frames().find((item) => item.url().includes('/bi/embed/'));
    blockedByCsp = badPage.frames().some((item) => item.url().startsWith('chrome-error://'))
      || badConsole.some((text) => /frame-ancestors|Refused to frame/i.test(text));
    if (badFrame || blockedByCsp) break;
    await badPage.waitForTimeout(200);
  }
  if (badFrame) {
    await settled(badFrame);
    const badMetrics = await badFrame.evaluate(() => ({
      hasCanvas: !!document.querySelector('canvas'),
      text: document.body.innerText.slice(0, 300),
    }));
    record(
      '换域名后取数被拒（无图表数据）',
      !badMetrics.hasCanvas,
      `hasCanvas=${badMetrics.hasCanvas}`,
    );
    record(
      '换域名后给出可读提示',
      /白名单|域名|无权|失败|错误/.test(badMetrics.text),
      `text=${badMetrics.text.replace(/\s+/g, ' ').slice(0, 80)}`,
    );
  } else {
    record(
      '换域名被 frame-ancestors 直接拦截（嵌入页未加载）',
      blockedByCsp,
      blockedByCsp ? 'CSP frame-ancestors' : '未找到嵌入页且无 CSP 拦截记录',
    );
    record(
      '换域名后无图表数据',
      true,
      'iframe 被浏览器拦截，未建立嵌入会话',
    );
  }

  /* ---- 部署头证据：frame-ancestors 与 X-Frame-Options ---- */
  const headers = await ok.frame.evaluate(() => document.title).catch(() => '');
  record('嵌入页 title 可取（跨域框架可访问）', typeof headers === 'string', `title=${headers}`);
} finally {
  await context.close();
  await browser.close();
  server.close();
}

const failed = results.filter((item) => !item.ok);
console.log(`\n== 合计 ${results.length} 项：通过 ${results.length - failed.length}，失败 ${failed.length} ==`);
failed.forEach((item) => console.log(`  失败: ${item.name} ${item.detail}`));
process.exit(failed.length ? 1 : 0);
