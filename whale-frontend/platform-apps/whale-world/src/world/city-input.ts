/**
 * 键盘输入的执行端（从 `city.ts` 整块搬出）。
 *
 * <p>为什么拆出来：`input-keys` 只负责「按了哪个键 → 该走哪个意图」（纯判定，
 * 有单测），真正把 26 个意图接到场景对象上的那张 `KeyHandlers` 表却一直留在
 * 主场景里——它引用十几个子系统句柄，既让 `city.ts` 越滚越长，也让「某个键
 * 到底动了谁」难以核对。这里把「表 + 五个监听器」收成一个模块，句柄全部由
 * `options` 注入。</p>
 *
 * <p>监听器注册的先后顺序与搬出前一致；本模块不 import `city.ts`。</p>
 */

import type { CharPanelHandle } from './charpanel';
import type { ClassicPanelHandle } from './classic-panel';
import type { HallEntry } from './city-hall-entries';
import type { CityHint } from './city-hint';
import type { IndoorSessionHandle } from './city-indoor-session';
import type { CityMinimapHandle } from './city-minimap';
import type { DataHallHandle } from './datahall';
import type { FarmVisitPanelHandle } from './farm-visit-panel';
import type { GuideHandle } from './guide';
import { dispatchKeyIntents, resolveKeyIntents, type KeyHandlers } from './input-keys';
import type { InteriorHandle } from './interior';
import type { MailPanelHandle } from './mail-panel';
import type { NpcChatHandle } from './npcchat';
import type { PortalEntry } from './city-portals';
import type { QuestSystem } from './quests';
import type { QuestUi } from './quest-ui';
import type { SayPanelHandle } from './saypanel';
import type { ScreenLayerHandle } from './screen';
import { isTypingTarget } from './proximity';
import { ct, ctf } from './city-terms';

export interface CityInputOptions {
  /** 按住的键集合（移动与「按了哪些方向键」共用同一份） */
  keys: Set<string>;
  /** 注册监听并登记回收（`city.ts` 的 `on` 助手） */
  on: (target: EventTarget, type: string, listener: EventListener) => void;
  /** 走近件裁决者：E / Enter 读它的 state() */
  hint: CityHint;
  indoorSession: IndoorSessionHandle;
  interior: InteriorHandle;
  quests: QuestSystem;
  questUi: QuestUi;
  npcChat: NpcChatHandle | null;
  /** 角色面板会被拆除置空，所以走 getter 现取 */
  getCharPanel: () => CharPanelHandle | null;
  sayPanel: SayPanelHandle | null;
  classicPanel: ClassicPanelHandle;
  mailPanel: MailPanelHandle;
  farmPanel: FarmVisitPanelHandle;
  dataHall: DataHallHandle | null;
  minimap: CityMinimapHandle;
  screens: ScreenLayerHandle;
  guide: GuideHandle;
  renderGuideHud: () => void;
  portals: readonly PortalEntry[];
  teleportTo: (portal: PortalEntry) => void;
  closePortalPanel: () => void;
  togglePortalPanel: () => void;
  enterHall: (entry: HallEntry) => void;
  exitHall: () => void;
  openNearestDataHall: () => void;
  toggleGuide: () => void;
  talkToNearestNpc: () => void;
  talkToPet: () => void;
  toggleView: () => void;
  toggleTheme: () => void;
  toggleSound: () => void;
  /** 复位镜头（入殿态 / 玩家朝向 / 视角模式都由调用方现取） */
  resetView: () => void;
  cancelAutoWalk: (reason: string) => void;
  /** 农事 E（菜畦动作在 city-farm.ts） */
  farmAct: () => void;
  /** 回到前台补拉农庄（自家 + 参观中的邻居家） */
  refreshFarm: () => void;
  /** 任何按键都算用户手势，顺手解锁音频 */
  kickAudio: () => void;
  toast: (title: string, sub?: string) => void;
}

/**
 * 装上键盘 / 焦点监听并把 26 个动作接到具体对象上。
 *
 * <p>只在 `createWorld` 里调用一次；句柄全部现取或现调（状态缓存成常量会让
 * 殿内外的互斥判定过期）。</p>
 */
export function installCityInput(options: CityInputOptions): void {
  const {
    keys,
    on,
    hint,
    indoorSession,
    interior,
    quests,
    questUi,
    npcChat,
    getCharPanel,
    sayPanel,
    classicPanel,
    mailPanel,
    farmPanel,
    dataHall,
    minimap,
    screens,
    guide,
    renderGuideHud,
    portals,
    teleportTo,
    closePortalPanel,
    togglePortalPanel,
    enterHall,
    exitHall,
    openNearestDataHall,
    toggleGuide,
    talkToNearestNpc,
    talkToPet,
    toggleView,
    toggleTheme,
    toggleSound,
    resetView,
    cancelAutoWalk,
    farmAct,
    refreshFarm,
    kickAudio,
    toast,
  } = options;

  /* 键盘意图的执行端：判定（优先级 / 互斥）与分发都在 ./input-keys，这里只把 26 个动作接到具体对象上 */
  const keyHandlers: KeyHandlers = {
    walk: (code) => keys.add(code),
    blur: (target) => {
      if (target instanceof HTMLElement) target.blur();
    },
    closeNpcChat: () => npcChat?.close(),
    closeSayPanel: () => sayPanel?.close(),
    dataHallKey: (code) => dataHall?.handleKey(code),
    exitHall: () => exitHall(),
    openDataHall: () => openNearestDataHall(),
    enterScreen: () => {
      // 殿内开屏：推进「在某殿翻开公案屏风」这类事件型委托目标
      const hallKey = indoorSession.nodeKey();
      if (indoorSession.active() && hallKey) {
        questUi.applyEvents(quests.screen(hallKey));
      }
      hint.state().screen?.enter();
    },
    readClassic: () => {
      closePortalPanel();
      getCharPanel()?.close();
      npcChat?.close();
      sayPanel?.close();
      mailPanel.close();
      classicPanel.toggle();
    },
    openMail: () => {
      closePortalPanel();
      getCharPanel()?.close();
      npcChat?.close();
      sayPanel?.close();
      classicPanel.close();
      mailPanel.toggle();
    },
    drinkTea: () => {
      toast(ct('一盏新茶'), ct('临风坐下，看半城檐角'));
    },
    farmAct: () => {
      farmAct();
    },
    readFarmLedger: () => {
      closePortalPanel();
      getCharPanel()?.close();
      npcChat?.close();
      sayPanel?.close();
      classicPanel.close();
      mailPanel.close();
      farmPanel.toggle();
    },
    readDesk: () => {
      toast(ct('耳房旧档'), ct('案上摊着一册未归档的旧抄，翻两页又合上。'));
    },
    toggleLamp: () => {
      const on = indoorSession.toggleLights();
      interior.setLights(on);
      toast(on ? ct('灯已拨亮') : ct('灯已拨暗'), ct('按 E 再拨一次'));
    },
    toggleIncense: () => {
      const on = indoorSession.toggleIncense();
      interior.setIncense(on);
      toast(on ? ct('香已添上') : ct('香已熄灭'), ct('按 E 再点一次'));
    },
    gateToastAndPortalPanel: () => {
      /* 城门楼（S5/T5.10）：E 在这里是"过门"（开传送门列表），但先补一句解释——
         否则站在门洞里按 E 弹出一张殿宇清单，会被读成"门楼里还藏着一座殿"，而它其实只是通道。 */
      const gate = hint.state().gate;
      if (gate) {
        toast(ctf('城门楼 · {name}', { name: ct(gate.spec.name) }), ct(gate.spec.duty));
      }
      togglePortalPanel();
    },
    togglePortalPanel: () => togglePortalPanel(),
    enterHall: () => {
      const entry = hint.state().hallEntry;
      if (entry) enterHall(entry);
    },
    talkNpc: () => talkToNearestNpc(),
    talkPet: () => talkToPet(),
    toggleGuide: () => toggleGuide(),
    toggleSay: () => {
      closePortalPanel();
      getCharPanel()?.close();
      npcChat?.close();
      sayPanel?.toggle();
    },
    closePanels: () => {
      closePortalPanel();
      getCharPanel()?.close();
      npcChat?.close();
      sayPanel?.close();
      classicPanel.close();
      mailPanel.close();
      farmPanel.close();
      // Esc 也是"停步"：自动寻路中按一下就停在原地（标记会跟着淡出）
      cancelAutoWalk('已停止寻路');
      // 导览中按 Esc 直接收工（不弹提示，HUD 消失本身就是反馈）
      if (guide.isActive()) {
        guide.stop();
        renderGuideHud();
      }
    },
    resetView: () => resetView(),
    toggleView: () => toggleView(),
    toggleTheme: () => toggleTheme(),
    toggleChar: () => {
      closePortalPanel();
      getCharPanel()?.toggle();
    },
    toggleMap: () => minimap.toggle(),
    toggleSound: () => toggleSound(),
    teleport: (idx) => {
      if (portals[idx]) teleportTo(portals[idx]);
    },
  };

  on(window, 'keydown', (e) => {
    const ke = e as KeyboardEvent;
    // 任何按键都算用户手势，顺手解锁音频（否则第一次听到声音要等到拖拽）
    kickAudio();
    /* 状态全部现取：这里每读一次都是"此刻"的值，缓存成常量会让殿内外的互斥判定过期 */
    const near = hint.state();
    const intents = resolveKeyIntents(
      {
        npcChatOpen: Boolean(npcChat?.isOpen()),
        sayPanelOpen: Boolean(sayPanel?.isOpen()),
        typing: isTypingTarget(ke.target),
        indoor: indoorSession.active(),
        indoorBusy: indoorSession.busy(),
        screensControlling: screens.isControlling(),
        hasNearbyScreen: Boolean(near.screen),
        hasNearbyClassic: near.classic,
        hasNearbyMail: near.mail,
        hasNearbyTea: near.tea,
        hasNearbyFarm: near.farm !== null,
        hasNearbyFarmBoard: near.farmBoard,
        hasNearbyDesk: near.desk,
        hasNearbyLamp: near.lamp,
        hasNearbyIncense: near.incense,
        hasNearbyGate: Boolean(near.gate),
        hasNearbyHallEntry: Boolean(near.hallEntry),
        portalCount: portals.length,
        dataHallHandlesKey: (code) => Boolean(dataHall?.isActive() && dataHall.handleKey(code)),
      },
      ke.code,
    );
    dispatchKeyIntents(intents, keyHandlers, ke);
  });
  on(window, 'keyup', (e) => keys.delete((e as KeyboardEvent).code));
  on(window, 'blur', () => keys.clear());
  // 回到前台/窗口获得焦点时补拉一次农庄，避免隐藏期间错过作物成熟
  on(document, 'visibilitychange', () => {
    if (document.hidden) return;
    refreshFarm();
  });
  on(window, 'focus', () => {
    refreshFarm();
  });
}
