/**
 * 键盘意图：把 `keydown` 的一长串 `if` 变成可单测的决策函数（自 city.ts 抽出）。
 *
 * <p>这块逻辑的难点不在「按 E 干什么」，而在<b>优先级</b>与<b>互斥</b>，而两者错了都不报错：</p>
 * <ul>
 *   <li>在问话/喊话的输入框里打字，按键还会驱动角色走路（不判 typing target）；</li>
 *   <li>殿内按 Esc 该出殿，却先把自动寻路标记擦掉了（判定顺序反了）；</li>
 *   <li>贴着屏风按 E，先开了传送门列表（屏风没优先），玩家以为屏风打不开；</li>
 *   <li>殿内按 Enter 进第二座殿，两套室内场景叠在一起；</li>
 *   <li>殿内按数字键传送，落到 400 米外的地面，回来时人已在城外。</li>
 * </ul>
 *
 * <p>所以这里不碰任何 DOM 与场景状态：调用方（city.ts）把「现在是什么状态」作为
 * {@link KeyContext} 传进来，函数只回答「这一下该触发哪些意图」。意图的执行、以及
 * 「按住的键要记进 keys 集合」（{@link walk}）都留给调用方。</p>
 */

/** 一次按键触发的意图。按数组顺序执行。 */
export type KeyIntent =
  /** 焦点在输入类控件上按 Esc：让控件失焦 */
  | { type: 'blur' }
  | { type: 'close-npc-chat' }
  | { type: 'close-say-panel' }
  /** 数据厅自己消费这个键（方向键切厅 / Esc 出厅） */
  | { type: 'data-hall-key'; code: string }
  /** 出殿（殿内 Esc） */
  | { type: 'exit-hall' }
  /** 开数据厅（V）：落到玩家最近的那一厅 */
  | { type: 'open-data-hall' }
  /** 走进眼前这块屏风（E，屏风优先于传送门） */
  | { type: 'enter-screen' }
  /** 学园阅读案前翻开典籍（E，屏风之后、传送门之前） */
  | { type: 'read-classic' }
  /** 驿馆信匣前展开寄信面板（E，典籍之后、传送门之前） */
  | { type: 'compose-mail' }
  /** 外城茶楼二层茶桌前喝一盏茶（E，信匣之后、传送门之前） */
  | { type: 'drink-tea' }
  /** 城外农庄菜畦播种 / 浇水 / 收获（E，茶桌之后、传送门之前） */
  | { type: 'farm-act' }
  /** 城外农庄农事册木牌前查看粮仓与农事册（E，菜畦之后） */
  | { type: 'read-farm-ledger' }
  /** 殿内耳房小案前翻旧档（E，屏风之后、灯架之前） */
  | { type: 'read-desk' }
  /** 殿内灯架前拨亮 / 拨暗（E，屏风之后） */
  | { type: 'toggle-lamp' }
  /** 殿内香炉前添香 / 熄香（E，灯架之后） */
  | { type: 'toggle-incense' }
  /** 城门楼里按 E：先解释「这是通道」再开传送门列表 */
  | { type: 'gate-toast-and-portal-panel' }
  | { type: 'toggle-portal-panel' }
  /** 推门入殿（Enter） */
  | { type: 'enter-hall' }
  | { type: 'talk-npc' }
  | { type: 'talk-pet' }
  | { type: 'toggle-guide' }
  /** 喊话面板（Q） */
  | { type: 'toggle-say' }
  /** 通用 Esc：收所有面板 + 停步 + 停导览 */
  | { type: 'close-panels' }
  | { type: 'reset-view' }
  /** 第一人称 / 第三人称切换（X） */
  | { type: 'toggle-view' }
  /** 城池纪年切换：古韵 ↔ 霓虹（Y） */
  | { type: 'toggle-theme' }
  | { type: 'toggle-char' }
  | { type: 'toggle-map' }
  | { type: 'toggle-sound' }
  | { type: 'teleport'; portalIndex: number }
  /** 把键记进 keys 集合（方向键供 updatePlayer 读） */
  | { type: 'walk' };

/** 判定当时的城市状态。全部由调用方现取，别缓存——这些值每帧都在变。 */
export interface KeyContext {
  /** 问话面板开着：Esc 要整块收起，而不是只让输入框失焦 */
  npcChatOpen: boolean;
  /** 喊话面板开着（同上） */
  sayPanelOpen: boolean;
  /** 焦点在 INPUT / TEXTAREA / SELECT / contentEditable 上 */
  typing: boolean;
  /** 数据厅内（厅在 y=400，是另一套场景） */
  indoor: boolean;
  /** 进出殿遮罩期：不接受二次入殿 */
  indoorBusy: boolean;
  /** 屏风接管相机期间：Esc / 滚轮都要让路（屏风层在捕获阶段就截走了） */
  screensControlling: boolean;
  hasNearbyScreen: boolean;
  /** 站在学园阅读案前（或典籍面板已打开，E 用来合上） */
  hasNearbyClassic?: boolean;
  /** 站在驿馆信匣前（或寄信面板已打开，E 用来合上） */
  hasNearbyMail?: boolean;
  /** 站在茶楼二层茶桌前（E 用来喝一盏茶） */
  hasNearbyTea?: boolean;
  /** 站在城外农庄菜畦前（E 用来播种 / 浇水 / 收获） */
  hasNearbyFarm?: boolean;
  /** 站在农庄院门内侧的农事册木牌前（E 用来查看粮仓与农事册） */
  hasNearbyFarmBoard?: boolean;
  /** 站在殿内耳房小案前（E 用来翻旧档） */
  hasNearbyDesk?: boolean;
  /** 站在殿内灯架前（E 用来拨亮 / 拨暗） */
  hasNearbyLamp?: boolean;
  /** 站在殿内香炉前（E 用来添香 / 熄香） */
  hasNearbyIncense?: boolean;
  hasNearbyGate: boolean;
  hasNearbyHallEntry: boolean;
  /** 城内传送门数量（数字键 1-9 的合法上限） */
  portalCount: number;
  /** 数据厅是否消费这个键（它内部还有一套方向键/Esc 语义） */
  dataHallHandlesKey: (code: string) => boolean;
}

/**
 * 判定一次按键该触发哪些意图。
 *
 * @param ctx 当前城市状态
 * @param code 键盘事件的 `code`（`KeyE` / `Enter` / `Digit3` …）
 * @returns 待执行意图；空数组表示「这一下不管」——注意按住的键此时<b>也不该</b>记进 keys，
 *          否则在输入框里打字会顺带驱动角色
 */
export function resolveKeyIntents(ctx: KeyContext, code: string): KeyIntent[] {
  // 1) 面板开着时 Esc 先收面板：这一步必须在 typing 判定之前——输入框有焦点时也要能整块收起
  if (code === 'Escape' && ctx.npcChatOpen) {
    return [{ type: 'close-npc-chat' }];
  }
  if (code === 'Escape' && ctx.sayPanelOpen) {
    return [{ type: 'close-say-panel' }];
  }

  // 2) 在输入类控件里打字：一律不劫持，否则姓名框里敲 W 会让角色往前走
  if (ctx.typing) {
    return code === 'Escape' ? [{ type: 'blur' }] : [];
  }

  // 3) 数据厅优先：它有自己的一套方向键语义，抢在行走之前消费
  if (ctx.dataHallHandlesKey(code)) {
    return [{ type: 'data-hall-key', code }];
  }

  // 4) 殿内 Esc = 出殿。必须在「停步 / 收面板」之前判定：站在厅里按 Esc，
  //    玩家要的是出去，不是把自动寻路的标记擦掉。贴脸看屏风时 Esc 由屏风层截走。
  if (code === 'Escape' && ctx.indoor && !ctx.screensControlling) {
    return [{ type: 'exit-hall' }];
  }

  // 5) 从这类键起，按键要进 keys 集合（方向键靠它驱动行走）
  const intents: KeyIntent[] = [{ type: 'walk' }];

  if (code === 'KeyV') {
    // 殿内不开数据厅：两者都是"室内场景"，同时激活会出现两间厅叠在一起
    if (!ctx.indoor) {
      intents.push({ type: 'open-data-hall' });
    }
    return intents;
  }

  if (code === 'KeyE') {
    if (ctx.hasNearbyScreen) {
      // 屏风优先于传送门：玩家既然已经站到屏风前，想做的就是看这块屏风
      intents.push({ type: 'enter-screen' });
    } else if (!ctx.indoor && ctx.hasNearbyClassic) {
      // 学园阅读案：翻开/合上典籍；仍然让位给屏风与殿内场景
      intents.push({ type: 'read-classic' });
    } else if (!ctx.indoor && ctx.hasNearbyMail) {
      // 驿馆信匣：展开/合上寄信面板；排在典籍之后，两者不会同处一区
      intents.push({ type: 'compose-mail' });
    } else if (!ctx.indoor && ctx.hasNearbyTea) {
      // 茶楼二层茶桌：喝一盏茶；与信匣分处两区，仍然让位给屏风与典籍
      intents.push({ type: 'drink-tea' });
    } else if (!ctx.indoor && ctx.hasNearbyFarmBoard) {
      // 农事册木牌：查看粮仓与农事册；与菜畦分处院门与田中两处
      // 与 interaction-hint 的优先级保持一致：两者都在半径内时，提示写的是木牌
      intents.push({ type: 'read-farm-ledger' });
    } else if (!ctx.indoor && ctx.hasNearbyFarm) {
      // 城外农庄菜畦：播种 / 浇水 / 收获；在城门外，与城内交互不重叠
      intents.push({ type: 'farm-act' });
    } else if (ctx.indoor && ctx.hasNearbyDesk) {
      // 耳房小案：翻看旧档；与灯架 / 香炉分处一室，不会同点
      intents.push({ type: 'read-desk' });
    } else if (ctx.indoor && ctx.hasNearbyLamp) {
      // 殿内灯架：拨亮/拨暗；屏风在前，站到公案前仍先开屏风
      intents.push({ type: 'toggle-lamp' });
    } else if (ctx.indoor && ctx.hasNearbyIncense) {
      // 殿内香炉：添香/熄香；与灯架分处两侧，灯架优先
      intents.push({ type: 'toggle-incense' });
    } else if (!ctx.indoor) {
      // 城门楼里按 E 是"过门"（开传送门列表），但先补一句解释，
      // 否则站在门洞里弹出一张殿宇清单，会被读成"门楼里还藏着一座殿"
      intents.push(
        ctx.hasNearbyGate
          ? { type: 'gate-toast-and-portal-panel' }
          : { type: 'toggle-portal-panel' },
      );
    }
    return intents;
  }

  // 6) Enter 是"推门而入"，与 E（阅卷）分开，两者在屏风前可以并存
  if (code === 'Enter') {
    if (!ctx.indoor && !ctx.indoorBusy && ctx.hasNearbyHallEntry) {
      intents.push({ type: 'enter-hall' });
    }
    return intents;
  }

  if (code === 'KeyF') intents.push({ type: 'talk-npc' });
  if (code === 'KeyT') intents.push({ type: 'talk-pet' });
  if (code === 'KeyG' && !ctx.indoor) intents.push({ type: 'toggle-guide' });
  if (code === 'KeyQ' && !ctx.indoor) intents.push({ type: 'toggle-say' });
  if (code === 'Escape') intents.push({ type: 'close-panels' });
  if (code === 'KeyR') intents.push({ type: 'reset-view' });
  if (code === 'KeyX') intents.push({ type: 'toggle-view' });
  if (code === 'KeyY') intents.push({ type: 'toggle-theme' });
  if (code === 'KeyC') intents.push({ type: 'toggle-char' });
  if (code === 'KeyM') intents.push({ type: 'toggle-map' });
  if (code === 'KeyN') intents.push({ type: 'toggle-sound' });

  const num = /^Digit([1-9])$/.exec(code);
  if (num && !ctx.indoor) {
    const portalIndex = Number(num[1]) - 1;
    // 门不存在时不做动作：按 9 却没有第 9 道门，不该把玩家送去 undefined
    if (portalIndex < ctx.portalCount) {
      intents.push({ type: 'teleport', portalIndex });
    }
  }

  return intents;
}

/**
 * 意图的执行入口：调用方只需按名字提供 29 个动作，判定与分发都在本模块。
 *
 * <p>之所以把 switch 也搬过来：这段分发原本是 city.ts 里 100 多行的内联处理器，
 * 它唯一的价值就是「意图名 → 某个调用」，留在城里既占篇幅又容易被顺手改动；
 * 放在这里，新增意图时 TypeScript 会因为 {@link KeyHandlers} 缺字段直接报错。</p>
 */
export interface KeyHandlers {
  walk(code: string): void;
  blur(target: EventTarget | null): void;
  closeNpcChat(): void;
  closeSayPanel(): void;
  dataHallKey(code: string): void;
  exitHall(): void;
  openDataHall(): void;
  enterScreen(): void;
  readClassic(): void;
  openMail(): void;
  drinkTea(): void;
  farmAct(): void;
  readFarmLedger(): void;
  readDesk(): void;
  toggleLamp(): void;
  toggleIncense(): void;
  gateToastAndPortalPanel(): void;
  togglePortalPanel(): void;
  enterHall(): void;
  talkNpc(): void;
  talkPet(): void;
  toggleGuide(): void;
  toggleSay(): void;
  closePanels(): void;
  resetView(): void;
  toggleView(): void;
  toggleTheme(): void;
  toggleChar(): void;
  toggleMap(): void;
  toggleSound(): void;
  teleport(portalIndex: number): void;
}

/**
 * 按顺序执行意图。
 *
 * @param intents {@link resolveKeyIntents} 的结果
 * @param handlers 各意图对应的动作
 * @param ev 原始事件（`walk` 要 code，`blur` 要 target）
 */
export function dispatchKeyIntents(
  intents: KeyIntent[],
  handlers: KeyHandlers,
  ev: { code: string; target: EventTarget | null },
): void {
  for (const intent of intents) {
    switch (intent.type) {
      case 'walk':
        handlers.walk(ev.code);
        break;
      case 'blur':
        handlers.blur(ev.target);
        break;
      case 'close-npc-chat':
        handlers.closeNpcChat();
        break;
      case 'close-say-panel':
        handlers.closeSayPanel();
        break;
      case 'data-hall-key':
        handlers.dataHallKey(ev.code);
        break;
      case 'exit-hall':
        handlers.exitHall();
        break;
      case 'open-data-hall':
        handlers.openDataHall();
        break;
      case 'enter-screen':
        handlers.enterScreen();
        break;
      case 'read-classic':
        handlers.readClassic();
        break;
      case 'compose-mail':
        handlers.openMail();
        break;
      case 'drink-tea':
        handlers.drinkTea();
        break;
      case 'farm-act':
        handlers.farmAct();
        break;
      case 'read-farm-ledger':
        handlers.readFarmLedger();
        break;
      case 'read-desk':
        handlers.readDesk();
        break;
      case 'toggle-lamp':
        handlers.toggleLamp();
        break;
      case 'toggle-incense':
        handlers.toggleIncense();
        break;
      case 'gate-toast-and-portal-panel':
        handlers.gateToastAndPortalPanel();
        break;
      case 'toggle-portal-panel':
        handlers.togglePortalPanel();
        break;
      case 'enter-hall':
        handlers.enterHall();
        break;
      case 'talk-npc':
        handlers.talkNpc();
        break;
      case 'talk-pet':
        handlers.talkPet();
        break;
      case 'toggle-guide':
        handlers.toggleGuide();
        break;
      case 'toggle-say':
        handlers.toggleSay();
        break;
      case 'close-panels':
        handlers.closePanels();
        break;
      case 'reset-view':
        handlers.resetView();
        break;
      case 'toggle-view':
        handlers.toggleView();
        break;
      case 'toggle-theme':
        handlers.toggleTheme();
        break;
      case 'toggle-char':
        handlers.toggleChar();
        break;
      case 'toggle-map':
        handlers.toggleMap();
        break;
      case 'toggle-sound':
        handlers.toggleSound();
        break;
      case 'teleport':
        handlers.teleport(intent.portalIndex);
        break;
    }
  }
}
