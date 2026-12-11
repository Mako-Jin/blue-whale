/**
 * 城池的操作外壳：导览 / 传送面板 / 传送门标签 / 工具栏（从 `city.ts` 整块搬出）。
 *
 * <p>为什么拆出来：这四样其实是同一件事的四个面——「玩家从哪儿打开什么面板、
 * 面板之间谁压谁、牌子上的字怎么写」。它们原先夹在 `city.ts` 的 HUD 段里，
 * 夹在中间还隔着 `showToast`、角色面板、语音面板这些无关的东西，既读不出
 * 互斥规则，也让主场景越过技术债行数门禁。</p>
 *
 * <p>依赖全部由 `options` 注入（宿主根节点、传送门数据、说话与提示通道、
 * 工具栏要读的世界状态与十个动作）。本模块不 import `city.ts`，也不碰
 * three.js 场景图——面板互斥仍由调用方在动作里决定（见 `closePanels` 的注释）。</p>
 */

import type * as THREE from 'three';
import { buildGuideStopSources, createGuideHud } from './city-guide-hud';
import { createPortalLabels } from './city-portal-labels';
import { createPortalUi } from './city-portal-ui';
import { createCityToolbar, type ToolbarViewMode } from './city-toolbar';
import { cityName, citySub, ct, ctf, guideLine } from './city-terms';
import { eraToggleTarget, neonUnlock } from './scene-theme-unlock';
import { writeStoredSceneTheme, type SceneThemeSwitch } from './scene-theme-apply';
import type { EraFade } from './city-era-fade';
import { getUiLanguage, setUiLanguage } from './uiLang';
import { MAIN_PORTAL, PALACES } from './layout';
import { projectLabelToScreen } from './label-projection';
import type { GuideHandle, GuideStop } from './guide';
import type { PortalEntry } from './city-portals';
import type { PortalLabelHandle } from './city-portal-labels';
import type { PortalUiHandle } from './city-portal-ui';
import type { CharPanelHandle } from './charpanel';
import type { NpcChatHandle } from './npcchat';
import type { SayPanelHandle } from './saypanel';

/** 工具栏读数用的世界状态（四块牌子同源） */
export interface ToolbarWorld {
  weather: number;
  weatherPin: number | null;
  weatherLive: boolean;
  season: number;
  seasonPin: number | null;
  realTime: boolean;
  /** 调试探针钉住的相位（切「实时 / 疾行」时清掉） */
  pin: number | null;
}

export interface CityTopbarOptions {
  /** 工具栏容器（`#bww-scene` 内的 uiRoot） */
  root: ParentNode;
  /** 传送面板与其列表容器 */
  portalPanel: HTMLElement;
  portalList: HTMLElement;
  /** 导览 HUD 容器；页面上没有这个元素时为 null（导览照跑，只是不显示面板） */
  guideHud: HTMLElement | null;
  portals: readonly PortalEntry[];
  teleportTo: (portal: PortalEntry) => void;
  /** 传送门标签投影用的相机与视口尺寸（CSS 像素，随窗口变化现取） */
  camera: THREE.PerspectiveCamera;
  viewport: () => { w: number; h: number };
  /** 传送门「进入」跳转 2D 子应用 */
  navigate: (route: string) => void;
  poweredByQiankun: boolean;
  /** 小鲸宝说话通道（导览念站） */
  say: (text: string) => void;
  toast: (title: string, sub?: string) => void;
  world: ToolbarWorld;
  muted: () => boolean;
  viewMode: () => ToolbarViewMode;
  sceneTheme: () => 'classic' | 'neon';
  /** 解锁霓虹纪还差几枚城印（0 = 已解锁） */
  themeMissing: () => number;
  cycleWeather: () => void;
  cycleSeason: () => void;
  callPet: () => void;
  /** 角色面板会被拆除置空，所以走 getter 现取 */
  getCharPanel: () => CharPanelHandle | null;
  npcChat: NpcChatHandle | null;
  sayPanel: SayPanelHandle | null;
  toggleMap: () => void;
  resetView: () => void;
  toggleView: () => void;
  /** 换纪用的场景主题开关与过场层 */
  themeSwitch: SceneThemeSwitch;
  eraFade: EraFade;
  /** 换纪那一下的传送音（"启动"那一套，不是开关音） */
  portalSound: () => void;
  /** 已收城印数（换纪门槛） */
  stampsNow: () => number;
  toggleSound: () => void;
}

export interface CityTopbarHandle {
  /** 导览状态机（场景侧每帧要拿它推演） */
  guide: GuideHandle;
  /** 站点表本体：鲸鱼层与 e2e 探针拿的是同一个数组，切语言就地改 */
  guideStops: GuideStop[];
  relabelGuideStops: () => void;
  renderGuideHud: () => void;
  toggleGuide: () => void;
  portalUi: PortalUiHandle;
  togglePortalPanel: () => void;
  closePortalPanel: () => void;
  portalLabels: PortalLabelHandle;
  /** 四块牌子 / 视角牌文案刷新（换季、静音、换纪、城印变化都要调） */
  refreshToolbarLabels: () => void;
  /** 古韵 ↔ 霓虹：过门槛、写偏好、换表面、弹一句说明 */
  toggleTheme: () => void;
}

export function createCityTopbar(options: CityTopbarOptions): CityTopbarHandle {
  const {
    root,
    portalPanel,
    portalList,
    guideHud,
    portals,
    teleportTo,
    camera,
    viewport,
    navigate,
    poweredByQiankun,
    say,
    toast,
    world,
    muted,
    viewMode,
    sceneTheme,
    themeMissing,
    cycleWeather,
    cycleSeason,
    callPet,
    getCharPanel,
    npcChat,
    sayPanel,
    toggleMap,
    resetView,
    toggleView,
    themeSwitch,
    eraFade,
    portalSound,
    stampsNow,
    toggleSound,
  } = options;

  /* ---- 带路导览（P5.2 第五十片）：站点表构建、按语言重写、HUD 文案与 G 键开合
     全在 city-guide-hud.ts（有单测）。这里只递三样东西进去：站点原文、HUD 容器、
     说话通道——路线顺序（八方宫署 → 数枢殿）与「切语言只改文本不动进度」的口径
     在那边注释里。 ---- */
  const guideLayer = createGuideHud({
    stopsZh: buildGuideStopSources(PALACES, MAIN_PORTAL),
    hud: guideHud,
    i18n: { name: cityName, sub: citySub, line: guideLine, t: ct, tf: ctf },
    say,
  });
  const guide = guideLayer.guide;
  const relabelGuideStops = guideLayer.relabel;
  const renderGuideHud = guideLayer.render;
  const toggleGuide = guideLayer.toggle;

  // 传送面板（P5.2：列表与开合已拆到 city-portal-ui.ts）
  const portalUi = createPortalUi({
    panel: portalPanel,
    list: portalList,
    portals,
    teleport: (p) => teleportTo(p),
    navigate: (route) => navigate(route),
    poweredByQiankun,
    notify: (title, sub) => toast(title, sub),
  });
  function togglePortalPanel() {
    portalUi.toggle();
  }
  function closePortalPanel() {
    portalUi.close();
  }

  // 传送门世界坐标标签（P5.2：投影与 DOM 已拆到 city-portal-labels.ts）
  const portalLabels = createPortalLabels({
    layer: document.getElementById('bww-labels')!,
    portals,
    labelFor: (p) => cityName(p.nodeKey, p.name),
    project: (pos, o) => projectLabelToScreen(pos, camera, viewport().w, viewport().h, o),
  });

  /* 工具栏（P5.2 第三十七片）：点击分派与四块牌子 / 视角牌的文案规则都在 city-toolbar.ts。
     面板互斥写在各动作里——模块只保证「点谁调谁」，谁先关谁由这里决定。 */
  const toolbar = createCityToolbar({
    root,
    state: () => ({
      weather: world.weather,
      weatherPin: world.weatherPin,
      weatherLive: world.weatherLive,
      season: world.season,
      seasonPin: world.seasonPin,
      realTime: world.realTime,
      muted: muted(),
      viewMode: viewMode(),
      sceneTheme: sceneTheme(),
      themeMissing: themeMissing(),
    }),
    actions: {
      /* 切换只写共享偏好并广播；刷新统一由语言订阅完成，避免两处重复拉接口 */
      toggleLanguage: () => setUiLanguage(getUiLanguage() === 'en-US' ? 'zh-CN' : 'en-US'),
      cycleWeather: () => cycleWeather(),
      cycleSeason: () => cycleSeason(),
      /* 实时 ↔ 疾行。默认实时（与现实时钟同步）；疾行给需要快速看昼夜的人，
         切档时清掉探针钉的相位，否则表停在那儿不动。 */
      toggleTimeMode: () => {
        world.realTime = !world.realTime;
        world.pin = null;
        toast(ct(world.realTime ? '时辰 · 实时' : '时辰 · 疾行'));
        refreshToolbarLabels();
      },
      togglePortal: () => togglePortalPanel(),
      callPet: () => callPet(),
      toggleGuide: () => {
        closePortalPanel();
        toggleGuide();
      },
      toggleSay: () => {
        closePortalPanel();
        getCharPanel()?.close();
        npcChat?.close();
        sayPanel?.toggle();
      },
      toggleChar: () => {
        closePortalPanel();
        sayPanel?.close();
        getCharPanel()?.toggle();
      },
      toggleMap: () => toggleMap(),
      resetView: () => resetView(),
      toggleView: () => toggleView(),
      toggleTheme: () => toggleTheme(),
      toggleSound: () => toggleSound(),
    },
    text: ct,
    format: ctf,
  });
  toolbar.bind();

  /* 工具栏四块牌子（天象 / 时节 / 时辰 / 声音）的状态文案由城里托管：
     React 只留空按钮，避免语言切换重渲染时把"天象：雨"刷回 JSX 里的"天象：晴"。
     静音偏好存在 localStorage，重进页面时按钮也得跟上，否则写着"声：开"其实还是静音。 */
  function refreshToolbarLabels(): void {
    toolbar.refresh();
  }
  refreshToolbarLabels();

  /** 古韵 ↔ 霓虹：过门槛、写偏好、换表面、弹一句说明。 */
  function toggleTheme(): void {
    const { next, locked } = eraToggleTarget(themeSwitch.current().id, stampsNow());
    if (locked) {
      toast(
        ct('霓虹纪未启'),
        ctf('再集 {missing} 枚城印解锁', { missing: neonUnlock(stampsNow()).missing }),
      );
      return;
    }
    themeSwitch.apply(next);
    writeStoredSceneTheme(next);
    // 过场与音效走"启动"那一套：换纪是一次世界切换，不是点了个开关
    eraFade.play(themeSwitch.current());
    portalSound();
    toast(
      ct(next === 'neon' ? '城池纪年 · 霓虹' : '城池纪年 · 古韵'),
      ct(next === 'neon' ? '古建轮廓已换霓虹光语言 · 按 Y 返回' : '砖瓦木石已复原 · 按 Y 入霓虹纪'),
    );
  }

  return {
    guide,
    guideStops: guideLayer.stops,
    relabelGuideStops,
    renderGuideHud,
    toggleGuide,
    portalUi,
    togglePortalPanel,
    closePortalPanel,
    portalLabels,
    refreshToolbarLabels,
    toggleTheme,
  };
}
