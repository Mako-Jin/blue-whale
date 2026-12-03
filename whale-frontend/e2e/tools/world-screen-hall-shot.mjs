/**
 * 告示亭截图评审（P9 问题④）。
 *
 * <p>屏风原来是一块 CSS3D 纸板：不投影、没背面、侧看就是一张纸。改法是在
 * WebGL 里给每面屏风立一座真亭子（石台 / 柱 / 枋 / 两坡瓦顶），屏风只是挂在
 * 亭子中间的那块板（见 src/world/screen-hall.ts）。</p>
 *
 * <p>这个脚本只负责出图：用 {@code __bwwScreenSolo} 把其他屏风连同亭子一起收起
 * （否则附近殿坊的屏风会糊满画面），再用 {@code __bwwFreeCam} 把相机摆到
 * 正前 / 斜 45° / 侧 / 背后五个机位。第三人称相机做不到这件事——它永远把角色
 * 放在画面中心，站到屏风前就是角色挡屏风。</p>
 *
 * <p>每个机位顺带打一条 {@code __bwwRaycast}：如果第一个命中不是
 * {@code bww-screen-hall-*}，说明这个机位被街道装饰物/建筑挡了，图不能用来评审。</p>
 *
 * <p>用法：起 dev 服后 {@code node e2e/tools/world-screen-hall-shot.mjs}。</p>
 */
import { chromium } from '@playwright/test';

const BASE = process.env.BASE ?? 'http://127.0.0.1:8124/world/?debug=1';
const OUT = process.env.OUT ?? 'F:/blue-whale/tmp/screen-hall';
const TARGET = process.env.TARGET ?? 'shushu';

const browser = await chromium.launch({
  channel: 'msedge',
  args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  try {
    localStorage.setItem('bww.avatar.v1', JSON.stringify({ name: '巡城' }));
  } catch {
    /* 隐私模式忽略 */
  }
});

await page.goto(BASE, { waitUntil: 'load', timeout: 60000 });
await page.waitForFunction(() => Boolean(window.__bwwWarp), null, { timeout: 90000 });
/* 等首帧：建场期探针就挂上了，但 InstancedMesh 的实例要等场景建完才写进去 */
await page.waitForFunction(() => (window.__bwwPerf?.().frames ?? 0) >= 5, null, {
  timeout: 60000,
});
await page.waitForTimeout(2500);

/* LIST=1 只打印屏风清单：城里多数屏风贴着城墙/殿墙，斜视机位会直接卡进墙里，
   必须挑一块前方开阔的来拍斜视。 */
if (process.env.LIST) {
  const list = await page.evaluate(() => window.__bwwScreenSolid?.().list ?? []);
  console.log(list.map((s) => `${s.id}  x=${s.x.toFixed(1)} z=${s.z.toFixed(1)} facing=${s.facing.toFixed(2)}`).join('\n'));
  await browser.close();
  process.exit(0);
}

const target = await page.evaluate((id) => {
  const list = window.__bwwScreenSolid?.().list ?? [];
  return list.find((s) => s.id === id) ?? list[0];
}, TARGET);
if (!target) {
  console.error('找不到任何屏风，场景没起来？');
  process.exit(1);
}
await page.evaluate((id) => window.__bwwScreenSolo(id), target.id);
console.log('target', JSON.stringify(target));

const nx = Math.sin(target.facing);
const nz = Math.cos(target.facing);
const lx = Math.cos(target.facing);
const lz = -Math.sin(target.facing);

/* [文件名, 沿法线距离, 相机高度, 侧向偏移, 注视高度] */
const shots = [
  ['01-front', 8.0, 3.0, 0, 2.2],
  ['02-front-far', 12.0, 3.6, 0, 2.4],
  ['03-oblique', 6.0, 3.2, 2.6, 2.2],
  ['04-side', 0.6, 3.0, 7.0, 2.2],
  ['05-back', -7.0, 3.0, 0, 2.2],
  /* 俯视机位：瓦垄的顶面与坡面法线相同，只有垄的侧面吃光，
     所以必须从斜上方看才判得出"有没有瓦"——平视永远是一片板。 */
  ['06-roof', 3.6, 5.2, 1.2, 2.8],
];

/* 探针高度：屏风正中（y≈1.9）在 WebGL 里<b>什么也没有</b>——板是 CSS3D，
   射线直接穿过去打后墙，所以拿它判遮挡永远 BLOCK。改打亭子自己的实体：
   上枋 2.35、瓦顶 2.8、下枋 0.28。任一命中 bww-screen-hall* 就算视线干净。 */
const PROBE_Y = [2.35, 2.8, 0.28];

let blocked = 0;
for (const [name, ahead, camY, lat, lookY] of shots) {
  const cx = target.x + nx * ahead + lx * lat;
  const cz = target.z + nz * ahead + lz * lat;
  await page.evaluate(
    ([x, y, z, tx, ty, tz]) => window.__bwwFreeCam(x, y, z, tx, ty, tz),
    [cx, camY, cz, target.x, lookY, target.z],
  );
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  /* 三个高度各打一条，判"亭子在不在射线路径上"。
     注意这是<b>弱检查</b>：__bwwRaycast 只返回最近 6 个命中，而 batch-district
     里混着透明装饰件（雨棚/灯带/地面），它们会排在亭子前面，所以不能用
     "最近命中是不是亭子"当遮挡判据——01-front 肉眼完全没遮挡，探针却报
     5.45m 有 batch-district。这里只回答"射线打到了亭子没有"，遮挡与否以图为准。 */
  const nearest = await page.evaluate(
    ([x, z, ys]) => {
      const out = [];
      for (const y of ys) {
        let best = null;
        let hall = null;
        for (const h of window.__bwwRaycast(x, y, z) ?? []) {
          const s = String(h);
          const at = Number(s.slice(s.lastIndexOf('@') + 1));
          if (!Number.isFinite(at)) continue;
          const name = s.slice(0, s.lastIndexOf('@'));
          if (!best || at < best.at) best = { name, at };
          if (name.startsWith('bww-screen-hall') && (!hall || at < hall.at)) hall = { name, at };
        }
        out.push({ best: best ?? { name: '(无命中)', at: -1 }, hall });
      }
      return out;
    },
    [target.x, target.z, PROBE_Y],
  );
  const hitHall = nearest.some((h) => h.hall);
  if (!hitHall) blocked += 1;
  const desc = nearest
    .map((h) => (h.hall ? `亭@${h.hall.at.toFixed(2)}` : `✗ ${h.best.name}@${h.best.at.toFixed(2)}`))
    .join('  ');
  console.log(`${hitHall ? 'HIT ' : 'MISS'} ${name.padEnd(14)} ${desc}`);
}

console.log(`\n${shots.length - blocked}/${shots.length} 个机位射线打到亭子，图在 ${OUT}`);
await browser.close();
