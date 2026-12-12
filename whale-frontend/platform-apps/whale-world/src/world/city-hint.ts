/**
 * 交互提示条的唯一裁决者（Phase 5.2 第二十七片，自 city.ts 主循环抽出，纳入类型检查）。
 *
 * <p>这条提示条只有一块 DOM（`#bww-portal-hint`），但排队想占它的有八样东西：屏风、
 * 殿门槛、传送门、城门楼、学园阅读案、驿馆信匣、茶桌、殿内灯架 / 香炉 / 耳房旧档。
 * 旧写法是各处 if 自己写，靠"后调用的赢"——加第三条时必然打起来；现在是"先找最近，
 * 再按 interaction-hint.ts 的优先级合成一条"。</p>
 *
 * <p>抽取的第二个理由是**状态复用**：每帧算出的「脚下最近的屏风 / 城门楼 / 殿门槛」
 * 同时是 E 键与 Enter 键的输入，必须与提示条同一份数据。原先这些变量散在 `createWorld`
 * 里，谁都改得动；现在只在 {@link CityHint.state} 里出，键位处理只读不写。</p>
 *
 * <p>两条性能口径跟着搬过来：状态不变就不碰 `classList`，HTML 不变就不碰
 * `innerHTML`（贴着屏风走时以前是每帧重写一次 innerHTML，等于每帧重解析）。</p>
 */
import type { ScreenHandle } from './screen';
import type { HallEntry } from './city-hall-entries';
import type { PortalEntry } from './city-portals';
import type { NearestGate } from './landmarks';
import { entryNear } from './city-hall-entries';
import { gateHintText, nearestGate } from './landmarks';
import { findIndoorFocus, stepDoorOpen, type IndoorSpot } from './city-indoor-session';
import { pickInteractionHint } from './interaction-hint';
import { BLUE_WHALE_CHRONICLE } from './classic';
import { cityName, ct } from './city-terms';
import { teaSpot } from './tea-house';

/** 提示条元素只需要这三样（单测不必造 DOM） */
export interface HintElement {
  innerHTML: string;
  classList: { toggle(token: string, force: boolean): unknown };
}

/** 平面锚点（学园阅读案 / 驿馆信匣 / 茶桌） */
export interface HintAnchor {
  x: number;
  z: number;
  radius: number;
}

/** 每帧算出的接近状态：提示条与 E / Enter 键共用这一份 */
export interface HintState {
  screen: ScreenHandle | null;
  gate: NearestGate | null;
  hallEntry: HallEntry | null;
  classic: boolean;
  mail: boolean;
  tea: boolean;
  desk: boolean;
  lamp: boolean;
  incense: boolean;
  /** 脚下的菜畦下标（城外农庄；不在农庄为 null） */
  farm: number | null;
  /** 站在农事册木牌前（城外农庄院门内侧） */
  farmBoard: boolean;
}

export interface CityHintDeps {
  hintEl: HintElement;
  player: { pos: { x: number; y: number; z: number } };
  /** 屏风层：接管相机时提示条与接近判定全部清零 */
  screens: {
    isControlling(): boolean;
    nearest(x: number, z: number, radius: number): ScreenHandle | null;
  };
  /** 殿内：灯架 / 香炉 / 耳房旧档的落点与殿门开合写入口 */
  interior: {
    lampSpot(): IndoorSpot;
    incenseSpot(): IndoorSpot;
    deskSpot(): IndoorSpot;
    doorSpot(): { x: number; z: number };
    setDoorOpen(open: number): void;
  };
  indoor: () => boolean;
  /** 殿内灯架 / 香炉当前状态（提示条据此说"拨亮"还是"拨暗"） */
  lightsOn: () => boolean;
  incenseOn: () => boolean;
  /** 面板开着也算"在案前"：E 用来合上 */
  classicOpen: () => boolean;
  mailOpen: () => boolean;
  academyReading: () => HintAnchor;
  postMail: () => HintAnchor;
  /** 最近传送门与距离（portalFocus 每帧算好；这里只按提示条的 7 米口径取用） */
  portal: () => { entry: PortalEntry | null; dist: number };
  /** 屏风题头：题头文字由屏风页写，取不到就退回通名（要读 DOM，故注入） */
  screenTitleOf: (screen: ScreenHandle | null) => string | null;
  /** 最近的菜畦下标（城外农庄；可选，单测可不给） */
  farmNearest?: (x: number, z: number) => number | null;
  /** 菜畦提示文案（题名 + 动作，已过词表；可选） */
  farmHint?: (index: number) => { title: string; action: string } | null;
  /** 农事册木牌的落点（城外农庄；可选） */
  farmBoard?: HintAnchor;
}

export interface CityHint {
  /** 每帧推进：重算接近状态并写提示条 */
  update(dt: number): void;
  /** 当前接近状态（只读快照，键位处理每帧现取） */
  state(): HintState;
}

/** 传送门提示半径（米）：比 E 键的 9 米窄，站得够近才提示 */
export const PORTAL_HINT_RADIUS = 7;

/** 屏风提示半径（米）：与屏风可进入半径一致 */
export const SCREEN_HINT_RADIUS = 4.6;

/** 殿门槛提示半径（米） */
export const HALL_HINT_RADIUS = 6.5;

/** 茶桌在二层：脚高超过这个值才算"站在楼上" */
export const TEA_FLOOR_HEIGHT = 2.6;

/**
 * 建提示条裁决者。
 *
 * <p>殿门开度 `doorOpen` 也留在这里：它唯一的消费者就是 `interior.setDoorOpen`，
 * 搬出去没有意义，留在模块内还省一次暴露。</p>
 */
export function createCityHint(deps: CityHintDeps): CityHint {
  const state: HintState = {
    screen: null,
    gate: null,
    hallEntry: null,
    classic: false,
    mail: false,
    tea: false,
    desk: false,
    lamp: false,
    incense: false,
    farm: null,
    farmBoard: false,
  };

  /** 殿门当前开度（P4.1 自动开合，按玩家距离平滑） */
  let doorOpen = 0;
  let shownCache: boolean | null = null;
  let htmlCache = '';

  /** 唯一写入口：状态与 HTML 都不变就不碰 DOM */
  const write = (show: boolean, html: string): void => {
    if (show !== shownCache) {
      deps.hintEl.classList.toggle('bww-show', show);
      shownCache = show;
    }
    if (show && html !== htmlCache) {
      deps.hintEl.innerHTML = html;
      htmlCache = html;
    }
  };

  const clear = (): void => {
    state.screen = null;
    state.gate = null;
    state.hallEntry = null;
    state.classic = false;
    state.mail = false;
    state.tea = false;
    state.desk = false;
    state.lamp = false;
    state.incense = false;
    state.farm = null;
    state.farmBoard = false;
  };

  const update = (dt: number): void => {
    const pos = deps.player.pos;

    // 屏风接管相机：所有接近判定失效，提示条收起
    if (deps.screens.isControlling()) {
      clear();
      write(false, '');
      return;
    }

    if (deps.indoor()) {
      state.screen = deps.screens.nearest(pos.x, pos.z, SCREEN_HINT_RADIUS);
      // 灯架 / 香炉 / 耳房小案的接近判定（P5.2：已拆到 city-indoor-session.ts）
      const focus = findIndoorFocus(pos, {
        lamp: deps.interior.lampSpot(),
        incense: deps.interior.incenseSpot(),
        desk: deps.interior.deskSpot(),
      });
      state.lamp = focus.lamp;
      state.incense = focus.incense;
      state.desk = focus.desk;
      // 殿门随距离自动开合：5 米内全开、9 米外全关，平滑过渡
      const door = deps.interior.doorSpot();
      const doorDist = Math.hypot(door.x - pos.x, door.z - pos.z);
      doorOpen = stepDoorOpen(doorOpen, doorDist, dt);
      deps.interior.setDoorOpen(doorOpen);
      state.hallEntry = null;
      state.gate = null;
      state.classic = false;
      state.mail = false;
      state.tea = false;
      state.farm = null;
      state.farmBoard = false;
    } else {
      state.lamp = false;
      state.incense = false;
      state.desk = false;
      state.hallEntry = entryNear(pos.x, pos.z, HALL_HINT_RADIUS);
      state.screen = deps.screens.nearest(pos.x, pos.z, SCREEN_HINT_RADIUS);
      // 面板已打开时也算"在阅读案前"，E 用来合上；否则按距离判定
      const reading = deps.academyReading();
      state.classic =
        deps.classicOpen() || Math.hypot(reading.x - pos.x, reading.z - pos.z) <= reading.radius;
      const mail = deps.postMail();
      state.mail = deps.mailOpen() || Math.hypot(mail.x - pos.x, mail.z - pos.z) <= mail.radius;
      // 茶桌在二层：脚高接近露台才算，站在楼下不会误触发
      const tea = teaSpot();
      state.tea =
        pos.y > TEA_FLOOR_HEIGHT && Math.hypot(tea.x - pos.x, tea.z - pos.z) <= tea.radius;
      // 城外农庄：菜畦与城内提示分处两个区域，不会同点
      state.farm = deps.farmNearest ? deps.farmNearest(pos.x, pos.z) : null;
      const board = deps.farmBoard;
      state.farmBoard = board
        ? Math.hypot(board.x - pos.x, board.z - pos.z) <= board.radius
        : false;
    }

    const near = deps.portal();
    const portal =
      !deps.indoor() && near.entry && near.dist < PORTAL_HINT_RADIUS ? near.entry : null;
    // 城门楼只在没有更近的内页时提示：屏风 / 殿门槛 / 传送门都优先
    if (!deps.indoor() && !state.screen && !state.hallEntry && !portal) {
      state.gate = nearestGate(pos.x, pos.z);
    }

    /* 优先级表见 interaction-hint.ts：屏风 > 殿门槛 > 传送门 > 城门楼，
       同层次命中就合并成一条，所以这里只负责"找最近"，不判顺序。 */
    const farm = state.farm !== null ? (deps.farmHint?.(state.farm) ?? null) : null;
    const hint = pickInteractionHint({
      controlling: false,
      indoor: deps.indoor(),
      screenTitle: deps.screenTitleOf(state.screen),
      classicTitle: state.classic ? ct(BLUE_WHALE_CHRONICLE.title.zh) : null,
      classicOpen: state.classic && deps.classicOpen(),
      mailTitle: state.mail ? ct('驿馆信匣') : null,
      mailOpen: state.mail && deps.mailOpen(),
      teaTitle: state.tea ? ct('茶桌') : null,
      farmTitle: farm?.title ?? null,
      farmAction: farm?.action ?? null,
      farmBoardTitle: state.farmBoard ? ct('农庄') : null,
      deskTitle: state.desk ? ct('耳房旧档') : null,
      lampTitle: state.lamp ? ct('灯架') : null,
      lampOn: deps.lightsOn(),
      incenseTitle: state.incense ? ct('香炉') : null,
      incenseOn: deps.incenseOn(),
      hallName:
        state.hallEntry && !deps.indoor()
          ? cityName(state.hallEntry.nodeKey, state.hallEntry.name)
          : null,
      portalName: portal ? cityName(portal.nodeKey, portal.name) : null,
      gate: state.gate ? gateHintText(state.gate.spec) : null,
    });
    write(hint.show, hint.html);
  };

  return { update, state: () => state };
}
