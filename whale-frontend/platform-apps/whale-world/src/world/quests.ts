/* ==========================================================================
 * 城民委托 —— 任务状态机
 *
 * 城市里已经有 NPC、有牌坊、有传送门，但没有"为什么走这一趟"。这一层补的是
 * 最简单的闭环：城民托你一件事 → 你去城里某处站一站 → 回来复命。
 *
 * <p>刻意不碰 three.js、不碰 DOM：任务怎么算达成、什么时候可交、存档怎么存，
 * 全在这里定；city.ts 只负责把位置喂进来、把提示画出去。这样状态机可以在没有
 * 渲染的环境下被推演（离线脚本、e2e），改一句委托台词也不必动两千行的场景文件。</p>
 *
 * <p>三条体验判断：</p>
 * <ul>
 *   <li><b>目标必须是"走到某处"，不是"打怪掉落"</b>：这座城没有战斗，也没有掉落物；
 *       接得上这座城的动作只有走路、看牌坊、进传送门。目标点全部落在真实可达的位置。</li>
 *   <li><b>只要在半径内就算到</b>，不要求踩中一个点。牌坊立在殿前，殿本身是碰撞体，
 *       把判定做成"精确落点"等于逼玩家往墙上撞。</li>
 *   <li><b>可交时不在原地自动结算</b>：必须回去找委托人再按一次 F。任务的重量在于
 *       "回来说这一声"，自动结算就变成了一张打勾清单。</li>
 * </ul>
 * ========================================================================== */

import { DISTRICTS } from './layout';
import { TEA_HOUSE } from './tea-house';

export type QuestState = 'available' | 'active' | 'ready' | 'done';

/** 目标共有的字段：都带一个世界坐标，HUD 才能显示「还差多少米」 */
interface QuestStepBase {
  /** 目标世界坐标（事件型目标用它算距离，不参与判定） */
  x: number;
  z: number;
  /** HUD 上显示的这一句（动词开头，带地点，不说"任务目标 1"） */
  label: string;
}

/** 走到 (x,z) 的 radius 米内 */
export interface QuestVisitStep extends QuestStepBase {
  kind: 'visit';
  /** 判定半径（米）：牌坊/殿前用 10~13，门洞用 7，别做太紧 */
  radius: number;
}

/** 推门进入某座殿（进殿事件） */
export interface QuestEnterStep extends QuestStepBase {
  kind: 'enter';
  /** 目标殿的 nodeKey，与 HALL_ENTRIES 同口径 */
  nodeKey: string;
}

/** 与某位城民搭上话（交谈事件） */
export interface QuestTalkStep extends QuestStepBase {
  kind: 'talk';
  /** 目标 NPC 的 id */
  npc: string;
}

/** 在某座殿里翻开公案屏风（屏风打开事件；进殿本身不算） */
export interface QuestScreenStep extends QuestStepBase {
  kind: 'screen';
  /** 目标殿的 nodeKey */
  nodeKey: string;
}

/** 在农庄做一次农事（播种 / 浇水 / 收获；位置只用来算 HUD 距离） */
export interface QuestFarmStep extends QuestStepBase {
  kind: 'farm';
  action: 'plant' | 'water' | 'harvest';
}

export type QuestStep =
  | QuestVisitStep
  | QuestEnterStep
  | QuestTalkStep
  | QuestScreenStep
  | QuestFarmStep;

export interface QuestDef {
  id: string;
  title: string;
  /** 委托人（与 NPCS 的 id 一致） */
  giver: string;
  /** 接取时他说的话 */
  offer: string;
  /** 还没走完时再找他，他催你的一句 */
  remind: string;
  /** 都走完了找他，他开口的一句 */
  report: string;
  /** 交付后他收尾的一句 */
  done: string;
  /** 报酬（现在是口头凭据，等经济系统落地再换成实物） */
  reward: string;
  steps: QuestStep[];
}

/**
 * 坊内局部坐标 → 世界坐标（与 city.ts 的坊组 rotation.y 同口径）。
 *
 * @param nodeKey 坊的节点 key
 * @param lx 切向偏移
 * @param lz 朝坊门方向偏移
 * @returns 世界坐标；找不到该坊时退回原点
 */
function districtPoint(nodeKey: string, lx: number, lz: number): { x: number; z: number } {
  const d = DISTRICTS.find((item) => item.nodeKey === nodeKey);
  if (!d) return { x: 0, z: 0 };
  const cos = Math.cos(d.yaw);
  const sin = Math.sin(d.yaw);
  return { x: d.x + lx * cos + lz * sin, z: d.z - lx * sin + lz * cos };
}

/** 户部坊后院粮道：从坊门进去要绕过正房才能到，不能站在门口一接就完成 */
const HUBU_BACK = districtPoint('hubu-hall', 0, -8.8);

/**
 * 四件委托，各占一块城。
 *
 * <p>坐标直接取自 city-layout：户部 (26, 62.8)、市舶司 (-26, 62.8)、礼部 (26, -62.8)、
 * 兵部 (-26, -62.8)、数枢殿 (0, -2)、三道门洞都在御道 x≈0 上（皇城 22 / 内城 48 / 外城 92）。
 * 乐坊戏台坐标取自 yuefang-stage.ts 的 YUEFANG_STAGE（75°, r=92）。
 * P2.6 起「认得这城」的户部一处落到坊内后院，玩家必须穿坊门、绕正房。</p>
 */
export const QUESTS: QuestDef[] = [
  {
    id: 'han-city-tour',
    title: '认得这城',
    giver: 'guard-han',
    offer:
      '主公初来，这城看着齐整，其实九座殿各管一摊事。先替我走三处：户部看钱粮、市舶司看买卖、礼部看仪典——回来我再跟主公说门道。',
    remind: '三处牌坊都还空着。主公右键点地就走过去了，不必一步步挪。',
    report: '三处都去过了？那主公再抬头看这城，就不是一堆房子了。',
    done: '这便对了。往后主公进城，不必我引路。',
    reward: '门吏的腰牌 · 过正门不必再验',
    steps: [
      {
        kind: 'visit',
        x: HUBU_BACK.x,
        z: HUBU_BACK.z,
        radius: 3.5,
        label: '进户部坊，绕到正房后院看粮道',
      },
      { kind: 'visit', x: -26.02, z: 62.82, radius: 11, label: '去市舶司牌坊看市面上的买卖' },
      { kind: 'visit', x: 26.02, z: -62.82, radius: 11, label: '去礼部牌坊看仪典名册' },
    ],
  },
  {
    id: 'shen-ledger-check',
    title: '账要看三处',
    giver: 'clerk-shen',
    offer:
      '主公来得巧。总账与分账对不上时，最忌坐在屋里算。去数枢殿看一眼总数，再去兵部牌坊核一遍军械开销，回来我就能断。',
    remind: '总账与军械两处，主公还差几步。数目不会自己走过来。',
    report: '总数与分项都看过了？那便好办了。',
    done: '账上的窟窿，原在这里。主公这双眼，比我的算盘快。',
    reward: '户部的一枚算珠 · 往后数目不对可以先问我',
    steps: [
      { kind: 'visit', x: 0, z: -2, radius: 14, label: '去数枢殿前看一遍总账' },
      { kind: 'visit', x: -26.02, z: -62.82, radius: 11, label: '去兵部牌坊核军械开销' },
    ],
  },
  {
    id: 'wei-three-gates',
    title: '三道门',
    giver: 'guard-wei',
    offer:
      '宵禁的事，纸上说不清。主公替我走一趟三道门——皇城、内城、外城，各站一站，看有无灯火不熄。',
    remind: '三道门还差着。皇城那道在御道尽北，外城那道最远。',
    report: '三道门都看了？好，今夜我这班就交卸了。',
    done: '有劳主公。城里的灯，今夜总算都是该亮的。',
    reward: '侍卫的巡令牌 · 夜里行走无人拦',
    steps: [
      { kind: 'visit', x: 0, z: 22, radius: 8, label: '巡到皇城门洞' },
      { kind: 'visit', x: 0, z: 48, radius: 8, label: '巡到内城门洞' },
      { kind: 'visit', x: 0, z: 88, radius: 9, label: '巡到外城门洞' },
    ],
  },
  {
    id: 'chen-yuefang-show',
    title: '乐坊听一曲',
    giver: 'musician-yue',
    offer:
      '主公来得正好。今晚这一段是《平沙》，先到台前看台上坐定——灯亮了、弦起了，再回来与我说话。',
    remind: '看台就在台前，寻个灯下的位子坐一坐，听我起完这一曲。',
    report: '主公听完了？这一段可还入耳？',
    done: '那便好。往后夜里开台，主公只管来，台前第一位给主公留着。',
    reward: '乐坊的铜拨片 · 开台前可先入席',
    steps: [
      {
        kind: 'visit',
        // 目标落在第三级看台（戏台局部 z=9.5 处），离台面上的琴师 8 米：
        // 若把目标放在台面上，站在琴师旁边接取就会立刻完成。
        x: 21.35,
        z: 79.69,
        radius: 3.5,
        label: '到乐坊戏台的看台坐下听一曲',
      },
    ],
  },
  {
    id: 'qian-hall-page',
    title: '殿里那一页',
    giver: 'steward-hubu-hall',
    offer:
      '主公若只在坊门口看，账永远是一张纸。去数枢殿推门进去，走近公案把屏风翻开；出来再到御道问卫临一句，今夜殿门何时落锁。两样都看过，回来告诉我。',
    remind: '数枢殿的门、殿里的屏风、御道的卫临——还差着。',
    report: '殿里那一页看过了，卫临也问过了？那主公看的就不是一张纸了。',
    done: '好。往后主公进任何一殿，都知道该先看哪一页。',
    reward: '户部的对账簿 · 殿内屏风与账册可对照',
    steps: [
      { kind: 'enter', x: 0, z: -2, nodeKey: 'shushu-hall', label: '推门进数枢殿' },
      { kind: 'screen', x: 0, z: -2, nodeKey: 'shushu-hall', label: '在数枢殿内翻开公案屏风' },
      { kind: 'talk', x: -3.2, z: 34, npc: 'guard-wei', label: '到御道问卫临今夜门禁' },
    ],
  },
  {
    id: 'tian-farm-harvest',
    title: '田伯的托付',
    giver: 'farmer-tian',
    offer:
      '农庄的菜畦空了大半，主公来得正好。替我种一畦、浇一遍水，等它熟了收上来；再送一篮到外城茶楼，那儿的茶博士等着新菜。',
    remind: '菜畦要种、要浇、要收，收了还得送去茶楼。农事急不得，也慢不得。',
    report: '菜都送到茶楼了？好，这一季总算没荒。',
    done: '有劳主公。往后这农庄的收成，主公随时来取。',
    reward: '农庄的旧锄头 · 往后下地顺手些',
    steps: [
      { kind: 'farm', action: 'plant', x: 0, z: 142, label: '在南郊农庄播下一畦种子' },
      { kind: 'farm', action: 'water', x: 0, z: 142, label: '给播下的菜畦浇一遍水' },
      { kind: 'farm', action: 'harvest', x: 0, z: 142, label: '等菜熟了再收一畦上来' },
      {
        kind: 'visit',
        x: TEA_HOUSE.x,
        z: TEA_HOUSE.z,
        radius: 12,
        label: '把新菜送到外城茶楼',
      },
    ],
  },
];

const SAVE_KEY = 'bww.quests.v1';
const SAVE_VERSION = 1;

export interface QuestProgress {
  state: QuestState;
  /** 与 def.steps 等长；true = 已达成 */
  steps: boolean[];
}

/** 推进事件：完成一步 / 全部走完（可以交差了） */
export interface QuestEvent {
  kind: 'step' | 'ready';
  quest: QuestDef;
  stepIndex: number;
  label: string;
}

/** HUD / 面板要的一条视图数据 */
export interface QuestView {
  quest: QuestDef;
  progress: QuestProgress;
  /** 下一个未完成的目标；全部完成（可交）时为 null */
  nextStep: QuestStep | null;
  done: number;
  total: number;
}

export interface QuestSystem {
  defs: QuestDef[];
  stateOf: (id: string) => QuestState;
  /** 某委托人身上还挂着的任务（可接 + 进行中 + 可交），已交付的不再列 */
  forGiver: (npcId: string) => QuestDef[];
  /** 进行中与可交的任务（HUD 用） */
  active: () => QuestView[];
  accept: (id: string) => void;
  complete: (id: string) => void;
  /** 每帧喂玩家位置：返回本帧新达成的事件（可能多步同时满足） */
  tick: (x: number, z: number) => QuestEvent[];
  /** 进殿事件：推进所有 target.nodeKey 相同的 enter 步骤 */
  enter: (nodeKey: string) => QuestEvent[];
  /** 交谈事件：推进所有 target.npc 相同的 talk 步骤 */
  talk: (npcId: string) => QuestEvent[];
  /** 屏风事件：推进所有 target.nodeKey 相同的 screen 步骤 */
  screen: (nodeKey: string) => QuestEvent[];
  /** 农事事件：推进所有 target.action 相同的 farm 步骤 */
  farm: (action: 'plant' | 'water' | 'harvest') => QuestEvent[];
  /** 清空进度（调试 / 重置用） */
  reset: () => void;
  /** 供 e2e 断言的状态快照 */
  snapshot: () => Array<{
    id: string;
    title: string;
    giver: string;
    state: QuestState;
    steps: boolean[];
  }>;
}

const emptyProgress = (): QuestProgress => ({ state: 'available', steps: [] });

function loadProgress(defs: QuestDef[]): Map<string, QuestProgress> {
  const out = new Map<string, QuestProgress>();
  for (const def of defs) {
    out.set(def.id, { state: 'available', steps: new Array(def.steps.length).fill(false) });
  }
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(SAVE_KEY);
  } catch {
    // 隐私模式 / 禁用存储：不存档也能玩，只是刷新后从头开始
    return out;
  }
  if (!raw) {
    return out;
  }
  try {
    const parsed = JSON.parse(raw) as {
      v?: number;
      quests?: Record<string, { state?: string; steps?: boolean[] }>;
    };
    if (parsed.v !== SAVE_VERSION || !parsed.quests) {
      return out;
    }
    for (const def of defs) {
      const saved = parsed.quests[def.id];
      if (!saved) continue;
      const state = saved.state;
      const valid: QuestState[] =
        state === 'active' || state === 'ready' || state === 'done' ? [state] : [];
      if (valid.length === 0) continue;
      // 步骤数组必须补齐到当前定义长度：任务改过步数时（旧档 2 步、新档 3 步）
      // 直接沿用旧数组会让 HUD 永远显示"2/3"，补 false 才是正确语义
      const steps = new Array(def.steps.length).fill(false);
      for (let i = 0; i < Math.min(steps.length, saved.steps?.length ?? 0); i += 1) {
        steps[i] = Boolean(saved.steps?.[i]);
      }
      const progress = out.get(def.id);
      if (progress) {
        progress.state = valid[0];
        progress.steps = steps;
      }
    }
    return out;
  } catch {
    return out;
  }
}

export function createQuestSystem(defs: QuestDef[] = QUESTS): QuestSystem {
  const byId = new Map(defs.map((d) => [d.id, d]));
  const progress = loadProgress(defs);

  const save = (): void => {
    const quests: Record<string, { state: QuestState; steps: boolean[] }> = {};
    for (const [id, p] of progress) {
      if (p.state === 'available') continue;
      quests[id] = { state: p.state, steps: p.steps };
    }
    try {
      window.localStorage.setItem(SAVE_KEY, JSON.stringify({ v: SAVE_VERSION, quests }));
    } catch {
      // 写不进去就算了：本局的进度仍在内存里
    }
  };

  const stateOf = (id: string): QuestState => progress.get(id)?.state ?? 'available';

  /** 内部：某任务的视图 */
  const view = (def: QuestDef): QuestView => {
    const p = progress.get(def.id) ?? emptyProgress();
    const nextIndex = p.steps.findIndex((done) => !done);
    return {
      quest: def,
      progress: p,
      nextStep: nextIndex >= 0 ? def.steps[nextIndex] : null,
      done: p.steps.filter(Boolean).length,
      total: def.steps.length,
    };
  };

  /**
   * 内部：把满足条件的所有未完成步骤一起推进。
   *
   * <p>位置目标与事件目标共用这一段，避免「走到/进殿/开屏/交谈」各写一份
   * 状态迁移，出现某一类忘了改 ready 的情况。</p>
   */
  const advance = (match: (step: QuestStep) => boolean): QuestEvent[] => {
    const events: QuestEvent[] = [];
    for (const def of defs) {
      const p = progress.get(def.id);
      if (!p || p.state !== 'active') continue;
      let changed = false;
      for (let i = 0; i < def.steps.length; i += 1) {
        if (p.steps[i]) continue;
        const step = def.steps[i];
        if (!match(step)) continue;
        p.steps[i] = true;
        changed = true;
        events.push({ kind: 'step', quest: def, stepIndex: i, label: step.label });
      }
      if (changed && p.steps.every(Boolean)) {
        p.state = 'ready';
        events.push({
          kind: 'ready',
          quest: def,
          stepIndex: def.steps.length - 1,
          label: def.report,
        });
      }
    }
    if (events.length > 0) {
      save();
    }
    return events;
  };

  return {
    defs,
    stateOf,
    forGiver(npcId) {
      return defs.filter((def) => def.giver === npcId && stateOf(def.id) !== 'done');
    },
    active() {
      return defs
        .filter((def) => {
          const s = stateOf(def.id);
          return s === 'active' || s === 'ready';
        })
        .map(view);
    },
    accept(id) {
      const def = byId.get(id);
      if (!def) return;
      const p = progress.get(id);
      if (!p || p.state !== 'available') return;
      p.state = 'active';
      save();
    },
    complete(id) {
      const def = byId.get(id);
      if (!def) return;
      const p = progress.get(id);
      // 只有"全部走完"的才能交，否则回禀一次就把没走的路跳过了
      if (!p || p.state !== 'ready') return;
      p.state = 'done';
      save();
    },
    tick(x, z) {
      return advance(
        (step) => step.kind === 'visit' && Math.hypot(x - step.x, z - step.z) <= step.radius,
      );
    },
    enter(nodeKey) {
      return advance((step) => step.kind === 'enter' && step.nodeKey === nodeKey);
    },
    talk(npcId) {
      return advance((step) => step.kind === 'talk' && step.npc === npcId);
    },
    screen(nodeKey) {
      return advance((step) => step.kind === 'screen' && step.nodeKey === nodeKey);
    },
    farm(action) {
      return advance((step) => step.kind === 'farm' && step.action === action);
    },
    reset() {
      for (const def of defs) {
        progress.set(def.id, {
          state: 'available',
          steps: new Array(def.steps.length).fill(false),
        });
      }
      try {
        window.localStorage.removeItem(SAVE_KEY);
      } catch {
        // 同上：清不掉也不影响本局
      }
    },
    snapshot() {
      return defs.map((def) => {
        const p = progress.get(def.id) ?? emptyProgress();
        return {
          id: def.id,
          title: def.title,
          giver: def.giver,
          state: p.state,
          steps: [...p.steps],
        };
      });
    },
  };
}
