/**
 * 殿内预热（P5.3 第十二片）。
 *
 * <p><b>要解决的问题：</b>第一次进殿（在那之前一次都没进过）实测 3.2 秒才见到厅，
 * 而之后每次进殿都只要 ~0.5 秒（其中 420ms 还是遮罩淡出本身）。这 2.7 秒是一次性
 * 的：殿内那套材质第一次出画时要编译着色器、上传匾额/格扇/幕布贴图，而厅悬在城池
 * 上空 400 米——城里玩多久都不会有一次「顺便画到它」的机会。</p>
 *
 * <p><b>做法：</b>玩家走到殿门槛 15 米内时，先按该殿 `present` 一次（陈设、匾额、
 * 幕布都画好），再<b>在 64×64 的离屏目标上渲一帧殿内</b>，把程序编译与贴图上传
 * 都提前做掉。渲染口径必须与真正的殿内一致：城市侧容器要按 `renderScope` 隐去，
 * 否则灯光数量不同（城门灯、灯会、戏台灯都不在了）→ 着色器是另一套 → 预热白做。</p>
 *
 * <p><b>为什么不用 `renderer.compile()`：</b>它只编译「当前就在画面里」的对象；
 * 厅在视锥外、又是 invisible，compile 拿不到它。而拿主相机渲一帧又等不到 400 米
 * 外的厅。唯一切实有效的办法就是「换一台相机、把城隐掉、按殿内口径真渲一帧」，
 * 只是把尺寸压到 64×64——填充成本可以忽略，编译与上传一分不少。</p>
 *
 * <p>幂等靠 `interior.present` 的 spec 判等：预热已经画过的殿，进殿时 present 直接
 * 返回，所以预热上传的贴图不会被重画作废。</p>
 */
import * as THREE from 'three';
import { HALL_ENTRIES, entryNear, entryToIndoor, type HallEntry } from './city-hall-entries';
import { INTERIOR_ORIGIN, type InteriorHandle } from './interior';

/**
 * 预热半径（米）。
 *
 * <p>门槛在台基外 7.5 米，12 米差不多是「再走三四步就到门」，比提示半径（6.5 米）
 * 早得多——玩家按 Enter 之前一定已经预热完。</p>
 *
 * <p><b>定在 12 而不是 15，是被出生点逼的</b>：出生点 (0, 66) 离最近的殿门槛
 * （户部东厢）14.5 米。取 15 的话开局第一帧就预热，首屏与「城中」资产读数里凭空
 * 多出一次殿内陈设（本轮实测 +1.45MB）——那是玩家还没走一步就先付的钱。</p>
 */
export const HALL_WARM_RADIUS = 12;

/** 离屏预热帧的边长（像素）：只求驱动编译与上传，画面本身丢掉 */
const WARM_PX = 64;

/** 两次预热的最小间隔（ms）：走过一排殿时不至于每座都卡一下 */
const WARM_COOLDOWN_MS = 1_200;

export interface HallWarmStats {
  /** 已预热哪座殿（null = 一座都还没预测过） */
  warmed: string | null;
  /** 累计预热次数 */
  count: number;
  /** 最近一次预热总耗时（ms，含画陈设与那一帧离屏渲染） */
  lastMs: number;
  /** 最近一次预热新上传的贴图张数 */
  surfaces: number;
  /** 最近一次预热新编译的着色器程序数 */
  programs: number;
}

export interface HallWarmDeps {
  interior: InteriorHandle;
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  /** 城市侧剔除（`city-render-scope`）：预热帧要按殿内口径把城隐掉 */
  renderScope: { apply: (cityVisible: boolean) => void };
  player: { pos: { x: number; z: number } };
  /** 是否已在殿内（殿内不再预热） */
  indoor: () => boolean;
  /** 门槛目录（单测用；生产恒为 {@link HALL_ENTRIES}） */
  entries?: readonly HallEntry[];
  /** 覆盖默认预热半径（单测用） */
  radius?: number;
  /** 覆盖默认冷却（单测用） */
  cooldownMs?: number;
}

export interface HallWarmHandle {
  /** 每帧调用：走出/走进 15 米圈时决定是否预热 */
  tick: () => void;
  /** 立即预热某殿（e2e 与调试用） */
  warm: (entry: HallEntry) => void;
  stats: () => HallWarmStats;
}

/**
 * 建一个殿内预热驱动。
 *
 * @param deps 渲染器 / 场景 / 剔除 / 玩家 / 厅句柄（都按「读取一处」注入）
 */
export function createHallWarm(deps: HallWarmDeps): HallWarmHandle {
  const entries = deps.entries ?? HALL_ENTRIES;
  const radius = deps.radius ?? HALL_WARM_RADIUS;
  const cooldown = deps.cooldownMs ?? WARM_COOLDOWN_MS;
  const target = new THREE.WebGLRenderTarget(WARM_PX, WARM_PX);
  const cam = new THREE.PerspectiveCamera(52, 1, 0.1, 160);

  let warmed: string | null = null;
  /* 首屏还没收起前不预热：开局那几帧正在抢出画，多渲一帧会把 interactiveMs 抬起来 */
  let booted = false;
  let lastAt = Number.NEGATIVE_INFINITY;
  let lastMs = 0;
  let count = 0;
  let surfaces = 0;
  let programs = 0;

  /** 把预热相机摆到入殿落点、朝厅内看（殿内纵深处在 −z） */
  function aim(): void {
    const spawn = deps.interior.spawn();
    const y = INTERIOR_ORIGIN.y + 1.7;
    cam.position.set(spawn.x, y, spawn.z);
    cam.lookAt(spawn.x, INTERIOR_ORIGIN.y + 1.6, spawn.z - 6);
    cam.updateMatrixWorld();
  }

  /**
   * 按殿内口径渲一帧到 64×64：程序与贴图由此编译/上传。
   *
   * <p>渲染计数读数是主画面的，预热这一帧必须还回去，否则 `__bwwPerf()` 的
   * DC / tri 会时不时跳一下（预算门禁正好在读它们）。</p>
   */
  function warmFrame(): void {
    const { renderer, scene } = deps;
    const group = deps.interior.group;
    const prevTarget = renderer.getRenderTarget();
    const prevShadow = renderer.shadowMap.needsUpdate;
    const wasVisible = group.visible;
    const texBefore = renderer.info.memory.textures;
    const progBefore = renderer.info.programs?.length ?? 0;

    group.visible = true;
    try {
      /* 与殿内同一套灯光口径：城门灯 / 灯会 / 戏台灯都会随城市侧一起隐去，
         灯数变了着色器就得重编——不隐这一下，预热等于给孩子穿别人的鞋。 */
      deps.renderScope.apply(false);
      renderer.shadowMap.needsUpdate = false;
      renderer.setRenderTarget(target);
      renderer.render(scene, cam);
    } finally {
      /* 无论这一帧成不成，城市侧都必须回到可见——否则一次异常就让整座城消失，
         而且没有任何报错（渲染器只是不再画它们）。 */
      renderer.setRenderTarget(prevTarget);
      deps.renderScope.apply(true);
      renderer.shadowMap.needsUpdate = prevShadow;
      group.visible = wasVisible;
      renderer.info.reset();
    }

    surfaces = renderer.info.memory.textures - texBefore;
    programs = (renderer.info.programs?.length ?? 0) - progBefore;
  }

  function warm(entry: HallEntry): void {
    const t0 = performance.now();
    deps.interior.present(entryToIndoor(entry));
    aim();
    warmFrame();
    lastMs = performance.now() - t0;
    warmed = entry.nodeKey;
    lastAt = t0;
    count += 1;
    /* e2e 信号（与 `screenEngaged` 同一套口径）：探针读它就知道「门口这段真的预热过」，
       不必靠耗时猜 */
    // node（单测）没有 document：拿不到就只是少一个信号，不影响预热本身
    if (typeof document !== 'undefined') document.body.dataset.hallWarm = entry.nodeKey;
  }

  return {
    tick() {
      if (!booted) {
        // 拿不到遮罩（单测 / 非常规宿主）就当作已就绪
        const el = typeof document === 'undefined' ? null : document.getElementById('bww-loading');
        if (el && !el.classList.contains('bww-done')) return;
        booted = true;
      }
      if (deps.indoor()) return;
      const now = performance.now();
      if (now - lastAt < cooldown) return;
      const entry = entryNear(deps.player.pos.x, deps.player.pos.z, radius, entries);
      if (!entry || entry.nodeKey === warmed) return;
      warm(entry);
    },
    warm,
    stats: () => ({ warmed, count, lastMs, surfaces, programs }),
  };
}
