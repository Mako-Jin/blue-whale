// whale-video 子应用浏览器逐页点检（独立运行子应用 + 注入可信身份，口径同 forum-material-ui-check.mjs）
//
// 覆盖 11 个页面 + 关键交互：
//   导航页：首页 / 短视频 / 视频 / 电影 / 上传 / 我的
//   详情页：短视频详情 / 视频详情 / 系列详情 / 电影详情 / 片单详情
//   交互：页签切换、关键词查询/重置、编辑弹窗、评论抽屉、点赞切换与还原、上传表单校验、非法 ID 兜底
//   回归重点：雪花 ID（> 2^53）在路由参数里必须按字符串透传，Number() 会静默丢精度导致详情 404。
//
// 前置：
//   1. bw-video(8098) 与 bw-file(8085) 已起服（bluewhale_video 已迁移）；
//   2. 造数：python scripts/video-ui-seed.py（固定标题，脚本按标题定位）；
//   3. 视频子应用 dev 已启动：cd whale-frontend && pnpm --filter whale-video dev -- --port 8114。
//
// 运行（在 whale-frontend/e2e 目录下，依赖本目录的 @playwright/test）：
//   node tools/video-ui-check.mjs
//   UI_VIDEO_BASE=http://localhost:8114 UI_VIDEO_API=http://127.0.0.1:8098 UI_SHOT_DIR=<截图目录>
import { chromium } from '@playwright/test';
import fs from 'node:fs';

const EDGE =
  process.env.UI_BROWSER_PATH ??
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const APP = process.env.UI_VIDEO_BASE ?? 'http://localhost:8114';
const API = process.env.UI_VIDEO_API ?? 'http://127.0.0.1:8098';
const FILE_API = process.env.UI_FILE_API ?? 'http://127.0.0.1:8085';
const SHOT_DIR = process.env.UI_SHOT_DIR ?? '.workbuddy/tmp/video-ui';
const USER_ID = process.env.UI_USER_ID ?? '1';
const TENANT_ID = process.env.UI_TENANT_ID ?? '1';

const PERMS = [
  'sys:file:upload',
  'sys:file:delete',
  'sys:video:browse',
  'sys:video:upload',
  'sys:video:like',
  'sys:video:favorite',
  'sys:video:comment:create',
  'sys:video:content:list',
  'sys:video:content:add',
  'sys:video:content:edit',
  'sys:video:content:delete',
  'sys:video:content:publish',
  'sys:video:content:offline',
  'sys:video:content:takedown',
  'sys:video:comment:audit',
  'sys:video:stat:view',
  'sys:video:category:manage',
  'sys:video:series:manage',
  'sys:video:movie:manage',
  'sys:video:creator:manage',
].join(',');

// 只拦接口段与流式段，别把 /video/src、/video/@vite、/video/node_modules 这些 dev 模块拦了
const VIDEO_API_PATH = /^\/(video\/(v1|stream)|file\.?(v1)?)(\/|$)/;

const results = [];
const record = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${name}${detail ? ' -> ' + detail : ''}`);
};
const norm = (s) => String(s).replace(/\s+/g, '');

/** 直连服务取数（仅用于定位造数目标，页面取数仍走浏览器） */
async function api(path) {
  const res = await fetch(`${API}${path}`, {
    headers: {
      'x-user-id': USER_ID,
      'x-tenant-id': TENANT_ID,
      'x-permission-codes': PERMS,
    },
  });
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(`GET ${path} 非 JSON 响应（HTTP ${res.status}）`);
  }
  if (res.status >= 400 || json.code !== 0) {
    throw new Error(`GET ${path} 失败：HTTP ${res.status} code=${json.code} ${json.message ?? ''}`);
  }
  return json.data;
}

/** 按标题定位造数目标（缺项直接报错提示先跑造数脚本） */
async function resolveTargets() {
  const [home, feed, videoPage, seriesPage, moviePage, collectionPage] = await Promise.all([
    api('/video/v1/home'),
    api('/video/v1/shorts/feed?sort=LATEST&size=20'),
    api('/video/v1/videos/page?current=1&size=20'),
    api('/video/v1/series/page?current=1&size=20'),
    api('/video/v1/movies/page?current=1&size=20'),
    api('/video/v1/collections/page?current=1&size=20'),
  ]);
  const byTitle = (list, title) => (list ?? []).find((item) => item.title === title);
  const targets = {
    home,
    feedFirst: feed.records?.[0],
    shortMorning:
      byTitle(home.shorts, '点检短视频·晨跑') ?? byTitle(feed.records, '点检短视频·晨跑'),
    videoEp1: byTitle(videoPage.records, '点检视频·第1集'),
    videoEp2: byTitle(videoPage.records, '点检视频·第2集'),
    series: byTitle(seriesPage.records, '点检系列·蓝鲸纪事'),
    movieEcho: byTitle(moviePage.records, '点检电影·深海回声'),
    movieGalaxy: byTitle(moviePage.records, '点检电影·星河旅途'),
    collection: byTitle(collectionPage.records, '点检片单·周末观影'),
  };
  const missing = Object.entries(targets)
    .filter(([key, value]) => key !== 'home' && (!value || !value.id))
    .map(([key]) => key);
  if (missing.length) {
    throw new Error(`造数缺失（${missing.join(', ')}），请先运行：python scripts/video-ui-seed.py`);
  }
  targets.feedList = feed.records ?? [];
  targets.videoList = videoPage.records ?? [];
  targets.movieList = moviePage.records ?? [];
  return targets;
}

const run = async () => {
  fs.mkdirSync(SHOT_DIR, { recursive: true });
  const targets = await resolveTargets();
  const shortDetail = await api(`/video/v1/shorts/${targets.shortMorning.id}`);
  const feedFirst = targets.feedFirst ?? targets.feedList[0];

  const browser = await chromium.launch({ executablePath: EDGE, headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, locale: 'zh-CN' });
  const pageErrors = [];
  const apiFailures = [];
  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
    console.log('PAGEERROR', String(err.message).slice(0, 240));
  });

  await page.addInitScript(
    ({ userId, perms }) => {
      localStorage.setItem(
        'whale_platform_user',
        JSON.stringify({
          userId,
          username: 'qa_admin',
          nickname: 'QA 验证号',
          permissions: perms.split(','),
        }),
      );
    },
    { userId: USER_ID, perms: PERMS },
  );

  await page.route(
    (url) => url.origin === new URL(APP).origin && VIDEO_API_PATH.test(url.pathname),
    async (route) => {
      const req = route.request();
      const src = new URL(req.url());
      const isFile = src.pathname === '/file' || src.pathname.startsWith('/file/');
      const target = (isFile ? FILE_API : API) + src.pathname + src.search;
      try {
        const resp = await route.fetch({
          url: target,
          method: req.method(),
          headers: {
            ...req.headers(),
            'x-user-id': USER_ID,
            'x-username': 'qa_admin',
            'x-tenant-id': TENANT_ID,
            'x-user-roles': 'tenant_admin',
            'x-permission-codes': PERMS,
          },
          body: req.postData() ?? undefined,
        });
        const contentType = resp.headers()['content-type'] ?? '';
        if (contentType.includes('application/json')) {
          const text = await resp.text();
          let businessCode = null;
          try {
            businessCode = JSON.parse(text).code;
          } catch {
            // 非信封 JSON 不算业务失败
          }
          if (resp.status() >= 400 || (businessCode !== null && businessCode !== 0)) {
            apiFailures.push(
              `${req.method()} ${src.pathname} -> HTTP ${resp.status()} code=${businessCode}`,
            );
          }
          await route.fulfill({ status: resp.status(), headers: resp.headers(), body: text });
        } else {
          await route.fulfill({ response: resp });
        }
      } catch (err) {
        console.log('ROUTE-FAIL', req.method(), src.pathname, String(err).slice(0, 160));
        apiFailures.push(`${req.method()} ${src.pathname} -> route error`);
        await route.abort();
      }
    },
  );

  // ---------- 通用断言工具 ----------
  const bodyText = async () => norm(await page.evaluate(() => document.body.innerText));
  const waitText = async (needle, timeout = 10000) => {
    const target = norm(needle);
    await page.waitForFunction(
      (t) => document.body.innerText.replace(/\s+/g, '').includes(t),
      target,
      { timeout },
    );
  };
  const checkText = async (name, needles) => {
    const text = await bodyText();
    const missing = needles.filter((n) => !text.includes(norm(n)));
    record(
      name,
      missing.length === 0,
      missing.length ? `缺少：${missing.join('、')}` : `${needles.length} 项文案命中`,
    );
  };
  const checkUrl = async (name, pattern) => {
    const pathname = new URL(page.url()).pathname;
    record(name, pattern.test(pathname), pathname);
  };
  const gotoApp = async (path, waitNeedles) => {
    await page.goto(`${APP}${path}`, { waitUntil: 'domcontentloaded' });
    for (const needle of [].concat(waitNeedles ?? [])) {
      await waitText(needle);
    }
  };
  const videoPlaying = async (timeout = 8000) => {
    try {
      await page.waitForFunction(
        () =>
          Array.from(document.querySelectorAll('video')).some(
            (v) => v.readyState >= 2 && v.currentTime > 0 && Number.isFinite(v.duration),
          ),
        null,
        { timeout },
      );
      return true;
    } catch {
      return false;
    }
  };
  const shot = async (name) => {
    await page.screenshot({ path: `${SHOT_DIR}/${name}.png`, fullPage: true });
  };
  const nav = async (label, urlPattern) => {
    await page.getByRole('menuitem', { name: label, exact: true }).click();
    await page.waitForFunction(
      (source) => new RegExp(source).test(location.pathname),
      urlPattern.source,
      { timeout: 8000 },
    );
  };

  try {
    // ---------- 1. 首页 ----------
    await gotoApp('/video/home', [
      '最新短视频',
      '服务：whale-video',
      targets.home.shorts[0].title,
      targets.home.videos[0].title,
      targets.home.movies[0].title,
    ]);
    await checkText('home.标题与导航', [
      '视频中心',
      '首页',
      '短视频',
      '视频',
      '电影',
      '上传',
      '我的',
      '视频平台',
      '最新短视频',
      '服务能力',
    ]);
    const homeNeedles = ['服务：whale-video', '声明版本：V1', '票据有效期：300s'];
    homeNeedles.push(...targets.home.shorts.map((x) => x.title));
    homeNeedles.push(...targets.home.videos.map((x) => x.title));
    homeNeedles.push(...targets.home.movies.map((x) => x.title));
    await checkText('home.聚合区数据与能力信息', homeNeedles);
    await shot('home');

    // 首页「全部短视频」→ 短视频页
    await page.getByRole('button', { name: '全部短视频' }).click();
    await page.waitForFunction(() => location.pathname === '/video/shorts', null, {
      timeout: 8000,
    });
    await checkUrl('home.跳转短视频页', /^\/video\/shorts$/);

    // ---------- 2. 短视频 feed ----------
    await waitText('刷新');
    await waitText(feedFirst.title);
    await checkText('shorts.feed首条与操作按钮', [
      feedFirst.title,
      '最新',
      '全部分类',
      '刷新',
      '查看',
    ]);
    const shortsButtons = await page
      .locator(
        'button[aria-label="点赞"],button[aria-label="收藏"],button[aria-label="评论"],button[aria-label="详情"]',
      )
      .count();
    record('shorts.四个操作按钮存在', shortsButtons >= 4, `count=${shortsButtons}`);
    record('shorts.当前视频自动播放', await videoPlaying(), 'readyState>=2 且 currentTime>0');
    await shot('shorts');

    // 列表 → 短视频详情（长 ID 路由必须原样透传）
    await page.locator('button[aria-label="详情"]').first().click();
    await page.waitForFunction(
      (id) => location.pathname === `/video/shorts/${id}`,
      String(feedFirst.id),
      { timeout: 8000 },
    );
    await checkUrl('shorts.跳转详情（长ID保真）', new RegExp(`^/video/shorts/${feedFirst.id}$`));
    await waitText(feedFirst.title);
    await checkText('shortDetail.首条详情数据', [feedFirst.title, '浏览器逐页点检造数', '创作者']);

    // ---------- 3. 短视频详情（晨跑：含评论 / 已点赞 / 已收藏） ----------
    await gotoApp(`/video/shorts/${targets.shortMorning.id}`, '点检短视频·晨跑');
    await checkText('shortDetail.元信息与互动状态', [
      '点检短视频·晨跑',
      '浏览器逐页点检造数',
      shortDetail.liked ? '已点赞' : '点赞',
      shortDetail.favorited ? '已收藏' : '收藏',
      `评论 ${shortDetail.commentCount}`,
      '时长',
      '发布时间',
    ]);
    record('shortDetail.播放器可播放', await videoPlaying(), 'readyState>=2 且 currentTime>0');
    await shot('short-detail');

    // 评论抽屉
    const commentOpen = await (async () => {
      await page.getByRole('button', { name: /^评论/ }).click();
      await waitText('点检评论：画面很清晰');
      const drawerText = norm(await page.locator('.ant-drawer').innerText());
      const ok = drawerText.includes(norm('点检评论：画面很清晰'));
      await page
        .locator('.ant-drawer-close')
        .click()
        .catch(() => undefined);
      await page.keyboard.press('Escape').catch(() => undefined);
      await page.waitForTimeout(400);
      return ok;
    })();
    record('shortDetail.评论抽屉展示已有评论', commentOpen, '包含「点检评论：画面很清晰」');

    // 点赞切换并还原（验证长 ID 互动接口）
    const likeLabel = () =>
      page.evaluate(() => {
        const btn = Array.from(document.querySelectorAll('button'))
          .map((b) => b.innerText.replace(/\s+/g, ''))
          .find((t) => /^(已点赞|点赞)\d/.test(t));
        return btn ?? '';
      });
    const beforeLike = await likeLabel();
    let likeToggleOk = false;
    let likeRestored = false;
    try {
      const likeBtn = page
        .locator('button')
        .filter({ hasText: /^(已点赞|点赞)/ })
        .first();
      await likeBtn.click();
      await page.waitForFunction(
        (prev) =>
          Array.from(document.querySelectorAll('button'))
            .map((b) => b.innerText.replace(/\s+/g, ''))
            .some((t) => /^(已点赞|点赞)\d/.test(t) && t !== prev),
        beforeLike,
        { timeout: 8000 },
      );
      const midLike = await likeLabel();
      const wasLiked = beforeLike.startsWith('已点赞');
      likeToggleOk = midLike.startsWith(wasLiked ? '点赞' : '已点赞');
      await likeBtn.click();
      await page.waitForFunction(
        (prev) =>
          Array.from(document.querySelectorAll('button'))
            .map((b) => b.innerText.replace(/\s+/g, ''))
            .includes(prev),
        beforeLike,
        { timeout: 8000 },
      );
      likeRestored = (await likeLabel()) === beforeLike;
    } catch (err) {
      record('shortDetail.点赞切换异常', false, String(err).slice(0, 160));
      // 兜底还原服务端状态
      const restore = beforeLike.startsWith('已点赞')
        ? fetch(`${API}/video/v1/content/${targets.shortMorning.id}/like`, {
            method: 'POST',
            headers: {
              'x-user-id': USER_ID,
              'x-tenant-id': TENANT_ID,
              'x-permission-codes': PERMS,
            },
          })
        : Promise.resolve();
      await restore.catch(() => undefined);
    }
    record('shortDetail.点赞切换（计数与文案同步）', likeToggleOk, `${beforeLike} -> 切换 -> 还原`);
    record('shortDetail.点赞状态还原', likeRestored, `还原为 ${beforeLike}`);

    // 返回短视频按钮
    await page.getByRole('button', { name: '返回短视频' }).click();
    await page.waitForFunction(() => location.pathname === '/video/shorts', null, {
      timeout: 8000,
    });
    await checkUrl('shortDetail.返回短视频', /^\/video\/shorts$/);

    // 导航到视频页
    await nav('视频', /^\/video\/videos$/);
    await waitText('系列精选');
    await waitText('系列 · 2 集');
    await waitText(targets.videoEp1.title);
    await waitText(targets.videoEp2.title);

    // ---------- 4. 视频列表 ----------
    await checkText('videos.系列与全部视频', [
      '系列精选',
      '点检系列·蓝鲸纪事',
      '系列 · 2 集',
      '全部视频',
      '全部分类',
      ...targets.videoList.map((x) => x.title),
      `共 ${targets.videoList.length} 条`,
    ]);
    record(
      'videos.搜索框存在',
      (await page.getByPlaceholder('搜索视频标题 / 副标题').count()) === 1,
      'placeholder=搜索视频标题 / 副标题',
    );
    await shot('videos');

    // 视频卡片 → 视频详情（点击第 1 集标题）
    await page.getByText(targets.videoEp1.title, { exact: true }).first().click();
    await page.waitForFunction(
      (id) => location.pathname === `/video/videos/${id}`,
      String(targets.videoEp1.id),
      { timeout: 8000 },
    );
    await checkUrl(
      'videos.跳转视频详情（长ID保真）',
      new RegExp(`^/video/videos/${targets.videoEp1.id}$`),
    );
    await waitText(targets.videoEp1.title);
    await waitText(`系列：${targets.series.title}`);

    // ---------- 5. 视频详情（第 1 集，含所属系列） ----------
    await checkText('videoDetail.元信息与所属系列', [
      targets.videoEp1.title,
      '视频页点检造数',
      '所属系列',
      targets.series.title,
      '第 1 集',
      `系列：${targets.series.title}`,
      '2 集',
      targets.videoEp2.title,
      '点赞',
      '收藏',
      '评论',
    ]);
    record('videoDetail.播放器可播放', await videoPlaying(), 'readyState>=2 且 currentTime>0');
    await shot('video-detail');

    // 所属系列按钮 → 系列详情
    await page.getByRole('button', { name: new RegExp(targets.series.title) }).click();
    await page.waitForFunction(
      (id) => location.pathname === `/video/series/${id}`,
      String(targets.series.id),
      { timeout: 8000 },
    );
    await checkUrl('videoDetail.跳转系列详情', new RegExp(`^/video/series/${targets.series.id}$`));

    // ---------- 6. 系列详情 ----------
    await waitText('集数列表');
    await checkText('seriesDetail.系列信息与集数列表', [
      targets.series.title,
      '系列页点检造数',
      '集数列表',
      '仅展示已发布集数',
      '2 集',
      `第 1 集 · ${targets.videoEp1.title}`,
      `第 2 集 · ${targets.videoEp2.title}`,
      '可播放',
    ]);
    await shot('series-detail');
    // 集数卡片 → 第 1 集视频详情
    await page
      .locator('.ant-card-hoverable')
      .filter({ hasText: targets.videoEp1.title })
      .first()
      .click();
    await page.waitForFunction(
      (id) => location.pathname === `/video/videos/${id}`,
      String(targets.videoEp1.id),
      { timeout: 8000 },
    );
    await checkUrl(
      'seriesDetail.跳转集数视频详情',
      new RegExp(`^/video/videos/${targets.videoEp1.id}$`),
    );

    // ---------- 7. 电影页 ----------
    await nav('电影', /^\/video\/movies$/);
    await waitText('电影库');
    await waitText('热门榜');
    await waitText(targets.collection.title);
    await waitText(targets.movieEcho.title);
    await waitText(targets.movieGalaxy.title);
    await checkText('movies.榜单/片单/电影库', [
      '热门榜',
      '新片榜',
      '电影片单',
      '电影库',
      targets.collection.title,
      `${targets.collection.itemCount} 部电影`,
      ...targets.movieList.map((x) => x.title),
      '8.5 分',
      '可播放',
      `共 ${targets.movieList.length} 部`,
    ]);
    await shot('movies');

    // 电影卡片 → 电影详情（深海回声）
    await page.getByText(targets.movieEcho.title, { exact: true }).first().click();
    await page.waitForFunction(
      (id) => location.pathname === `/video/movies/${id}`,
      String(targets.movieEcho.id),
      { timeout: 8000 },
    );
    await checkUrl(
      'movies.跳转电影详情（长ID保真）',
      new RegExp(`^/video/movies/${targets.movieEcho.id}$`),
    );
    await waitText(targets.movieEcho.title);

    // ---------- 8. 电影详情 ----------
    await checkText('movieDetail.影片元信息与收录片单', [
      targets.movieEcho.title,
      '电影页点检造数',
      '8.5 分',
      '可播放',
      '导演',
      '点检导演',
      '主演',
      '演员甲,演员乙',
      '地区 / 语言',
      '中国大陆 / 中文',
      '上映日期',
      '2026-01-01',
      '时长',
      '收录于片单',
      targets.collection.title,
      `${targets.collection.itemCount} 部电影`,
      '点赞',
      '收藏',
      '评论',
    ]);
    record('movieDetail.播放器可播放', await videoPlaying(), 'readyState>=2 且 currentTime>0');
    await shot('movie-detail');

    // 收录片单卡片 → 片单详情
    await page.getByText(targets.collection.title, { exact: true }).first().click();
    await page.waitForFunction(
      (id) => location.pathname === `/video/collections/${id}`,
      String(targets.collection.id),
      { timeout: 8000 },
    );
    await checkUrl(
      'movieDetail.跳转片单详情',
      new RegExp(`^/video/collections/${targets.collection.id}$`),
    );

    // ---------- 9. 片单详情 ----------
    await waitText('片单内电影');
    await checkText('collectionDetail.片单内电影', [
      targets.collection.title,
      `${targets.collection.itemCount} 部电影`,
      '片单内电影',
      '仅展示当前可见电影',
      '片单页点检造数',
      targets.movieEcho.title,
      targets.movieGalaxy.title,
      '8.5 分',
      '可播放',
    ]);
    await shot('collection-detail');
    await page.getByText(targets.movieEcho.title, { exact: true }).first().click();
    await page.waitForFunction(
      (id) => location.pathname === `/video/movies/${id}`,
      String(targets.movieEcho.id),
      { timeout: 8000 },
    );
    await checkUrl(
      'collectionDetail.跳转电影详情',
      new RegExp(`^/video/movies/${targets.movieEcho.id}$`),
    );

    // ---------- 10. 上传页 ----------
    await nav('上传', /^\/video\/upload$/);
    await waitText('上传作品');
    await checkText('upload.表单与声明状态', [
      '上传作品',
      '已签署声明 V1',
      '内容类型',
      '短视频',
      '视频',
      '视频文件（必填）',
      '选择视频文件',
      '封面（可选）',
      '选择封面图片',
      '标题',
      '副标题',
      '简介',
      '分类',
      '标签',
      '可见性',
      '公开（租户内可见）',
      '私密（仅本人可见）',
      '内容来源',
      '本人原创',
      '提交后立即发布（关闭则保存为草稿）',
      '提交作品',
      '返回我的作品',
    ]);
    await shot('upload');
    // 空表单提交 → 标题必填校验
    await page.getByRole('button', { name: '提交作品' }).click();
    await waitText('请输入标题');
    record(
      'upload.标题必填校验',
      (await bodyText()).includes(norm('请输入标题')),
      '空表单提交出现「请输入标题」',
    );
    // 填标题但不传文件 → 提示先上传视频文件，且不产生数据
    await page.getByPlaceholder('作品标题').fill('点检不应创建');
    await page.getByRole('button', { name: '提交作品' }).click();
    await waitText('请先上传视频文件');
    record(
      'upload.未选文件提交被拦截',
      (await bodyText()).includes(norm('请先上传视频文件')),
      '出现「请先上传视频文件」',
    );
    await checkUrl('upload.未创建作品仍停留上传页', /^\/video\/upload$/);

    // ---------- 11. 我的作品 ----------
    await nav('我的', /^\/video\/mine$/);
    await waitText('我的短视频');
    await waitText('点检短视频·晨跑');
    await waitText('点检短视频·街角咖啡');
    await waitText('点检短视频·私密片段');
    await checkText('mine.短视频列表与操作', [
      '我的短视频',
      '我的视频',
      '上传新作品',
      '关键词',
      '可见性',
      '状态',
      '查询',
      '重置',
      '点检短视频·晨跑',
      '点检短视频·街角咖啡',
      '点检短视频·私密片段',
      '公开',
      '私密',
      '已发布',
      '版权有效',
      '作品',
      '操作',
      '详情',
      '编辑',
      '下架',
      '删除',
      '版权下架的作品不可播放且不对其他用户可见',
    ]);
    await shot('mine');

    // 切到「我的视频」页签
    await page.getByRole('tab', { name: '我的视频' }).click();
    await waitText('点检视频·第1集');
    await checkText('mine.我的视频页签', ['点检视频·第1集', '点检视频·第2集', '已发布', '公开']);

    // 切回短视频后按关键词查询 + 重置
    await page.getByRole('tab', { name: '我的短视频' }).click();
    await waitText('点检短视频·晨跑');
    await page.getByPlaceholder('标题 / 副标题').fill('晨跑');
    await page.getByRole('button', { name: /查\s*询/ }).click();
    await page.waitForFunction(
      () => {
        const t = document.body.innerText;
        return t.includes('点检短视频·晨跑') && !t.includes('点检短视频·街角咖啡');
      },
      null,
      { timeout: 8000 },
    );
    record(
      'mine.关键词查询',
      (await bodyText()).includes(norm('点检短视频·晨跑')),
      '查询「晨跑」仅剩晨跑',
    );
    await page.getByRole('button', { name: /重\s*置/ }).click();
    await waitText('点检短视频·街角咖啡');
    await waitText('点检短视频·私密片段');
    record('mine.重置恢复全部', true, '重置后三条短视频全部可见');

    // 编辑弹窗（验证 fetchOwnerContent 长 ID 取详情）
    await page.getByRole('button', { name: '编辑' }).first().click();
    await page.locator('.ant-modal').waitFor({ state: 'visible', timeout: 8000 });
    const modal = page.locator('.ant-modal');
    const modalTitle = norm(await modal.locator('.ant-modal-title').innerText());
    const modalInputs = await modal.locator('input').evaluateAll((els) => els.map((e) => e.value));
    record(
      'mine.编辑弹窗回填',
      modalTitle.includes('编辑作品') && modalInputs.some((v) => v.length > 0),
      `${modalTitle} / 标题=${modalInputs[0] ?? ''}`,
    );
    await modal
      .getByRole('button', { name: /取\s*消/ })
      .click()
      .catch(async () => {
        await page.keyboard.press('Escape');
      });
    await page
      .locator('.ant-modal')
      .waitFor({ state: 'hidden', timeout: 8000 })
      .catch(() => undefined);
    record(
      'mine.编辑弹窗取消关闭',
      !(await page
        .locator('.ant-modal')
        .isVisible()
        .catch(() => false)),
      '弹窗已隐藏',
    );

    // ---------- 12. 非法 ID 兜底 ----------
    await gotoApp('/video/shorts/not-a-number', '内容不存在');
    await checkText('shortDetail.非法ID兜底', ['内容不存在', '返回短视频']);
    await gotoApp('/video/movies/0', '电影不存在');
    await checkText('movieDetail.非法ID兜底', ['电影不存在', '返回电影列表']);

    // ---------- 汇总 ----------
    record('全局.零页面异常', pageErrors.length === 0, `count=${pageErrors.length}`);
    record(
      '全局.零接口失败',
      apiFailures.length === 0,
      apiFailures.length ? apiFailures.slice(0, 3).join('; ') : '0',
    );
  } finally {
    await browser.close();
  }
};

run()
  .then(() => {
    const failed = results.filter((r) => !r.ok);
    console.log(`\n汇总：${results.length - failed.length}/${results.length} 通过`);
    process.exit(failed.length ? 1 : 0);
  })
  .catch((err) => {
    console.error('SCRIPT ERROR', err);
    process.exit(1);
  });
