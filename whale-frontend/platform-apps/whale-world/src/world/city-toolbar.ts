/**
 * 工具栏（P5.2 第三十七片，自 `city.ts` 抽出，纳入类型检查）。
 *
 * <p>工具栏是「React 留空按钮、城里写文案」的结构：四块牌子（天象 / 时节 / 时辰 / 声音）
 * 加一块视角，状态全在 3D 侧的 `world` 与音频里。原先这两件事（点击分派 + 文案刷新）
 * 混在 3,000 行的 `city.ts` 里，带来两个具体毛病：</p>
 * <ul>
 *   <li><b>文案口径不可测</b>：「天象：雪」到底是跟随现实、自动、还是刚手动点出来的，
 *       只靠三个 `if` 写在函数体里，截图脚本与玩家都分不清；语言切换时也容易漏掉某一块牌；</li>
 *   <li><b>点击分派是散落的 `if`</b>：十三个 `data-action` 各写一段，加一个动作要想
 *       「该不该先关别的面板」，顺序错了就是「点开喊话面板，传送面板还盖在上面」。</li>
 * </ul>
 *
 * <p>抽出后：文案由 `state()` 一次取齐（同一帧的四块牌子必须同源，不能分四次读
 * `world`——换季那一帧会写出「天象：雪 / 时节：夏」这种自相矛盾的组合），
 * 分派改成一张动作表，面板互斥由调用方在动作里决定（模块只保证「点谁调谁」）。</p>
 */

import { SEASONS, WEATHER } from './hud-text';

/** 工具栏位上的五种视角文案来源 */
export type ToolbarViewMode = 'first' | 'third';

/** 四块牌子 + 视角牌背后的全部状态，一次读齐 */
export interface ToolbarState {
  weather: number;
  /** 探针 / 玩家钉住的天象档位（null = 未钉） */
  weatherPin: number | null;
  /** 是否跟随现实天气（未钉住时才有意义） */
  weatherLive: boolean;
  season: number;
  seasonPin: number | null;
  realTime: boolean;
  muted: boolean;
  viewMode: ToolbarViewMode;
  /** 当前城池纪年（3D 场景主题） */
  sceneTheme: 'classic' | 'neon';
  /** 解锁霓虹纪还差几枚城印（0 = 已解锁） */
  themeMissing: number;
}

/** 十三种 `data-action` 对应的处理端，全部由调用方注入 */
export interface ToolbarActions {
  toggleLanguage: () => void;
  cycleWeather: () => void;
  cycleSeason: () => void;
  toggleTimeMode: () => void;
  togglePortal: () => void;
  callPet: () => void;
  toggleGuide: () => void;
  toggleSay: () => void;
  toggleChar: () => void;
  toggleMap: () => void;
  resetView: () => void;
  toggleView: () => void;
  toggleTheme: () => void;
  toggleSound: () => void;
}

export interface CityToolbarOptions {
  /** 工具栏容器（`#bww-scene` 内的 `uiRoot`） */
  root: ParentNode;
  state: () => ToolbarState;
  actions: ToolbarActions;
  /** 中文原文 → 当前语言 */
  text: (zh: string) => string;
  /** 带占位符的文案 */
  format: (zh: string, vars: Record<string, string | number>) => string;
}

export interface CityToolbar {
  /** 绑点击（幂等：重复调用不会叠加监听） */
  bind(): void;
  /** 按当前状态重写四块牌子与视角牌的文案 */
  refresh(): void;
}

/** `data-action` → 动作表键。加动作只改这张表与 `ToolbarActions` 一处。 */
const ACTION_MAP: Record<string, keyof ToolbarActions> = {
  lang: 'toggleLanguage',
  weather: 'cycleWeather',
  season: 'cycleSeason',
  speed: 'toggleTimeMode',
  portal: 'togglePortal',
  pet: 'callPet',
  guide: 'toggleGuide',
  say: 'toggleSay',
  char: 'toggleChar',
  map: 'toggleMap',
  reset: 'resetView',
  view: 'toggleView',
  theme: 'toggleTheme',
  sound: 'toggleSound',
};

/**
 * 四块牌子的文案规则。
 *
 * <p>天象与时节都必须标出**来源**：不标的话「天象：雪」无法区分「跟随现实」「自动换班」
 * 「我刚手动点的」——截图脚本按牌子断言时就分不清是天气真的换了，还是牌子没刷新。</p>
 */
function weatherText(state: ToolbarState, o: CityToolbarOptions): string {
  const value = o.text(WEATHER[state.weather]);
  if (state.weatherPin !== null) {
    return o.format('天象：{weather}', { weather: value });
  }
  return o.format(state.weatherLive ? '天象：{weather}（实时）' : '天象：{weather}（自动）', {
    weather: value,
  });
}

function seasonText(state: ToolbarState, o: CityToolbarOptions): string {
  const value = o.text(SEASONS[state.season]);
  return state.seasonPin === null
    ? o.format('时节：{season}（自动）', { season: value })
    : o.format('时节：{season}', { season: value });
}

/** 纪年牌：未解锁时写明还差几枚城印，已进霓虹写霓虹 */
function themeText(state: ToolbarState, o: CityToolbarOptions): string {
  if (state.sceneTheme === 'neon') return o.text('纪年：霓虹 · Y');
  return state.themeMissing > 0
    ? o.format('纪年：古韵 · 需 {n} 枚城印', { n: state.themeMissing })
    : o.text('纪年：古韵 · Y');
}

/** 建工具栏接线：绑点击 + 刷文案。 */
export function createCityToolbar(options: CityToolbarOptions): CityToolbar {
  let bound = false;

  const setText = (action: string, value: string): void => {
    options.root.querySelectorAll(`[data-action="${action}"]`).forEach((el) => {
      // 只写文本，不碰结构：按钮是 React 渲染的空壳，改 innerHTML 会把图标一起抹掉
      (el as HTMLElement).textContent = value;
    });
  };

  return {
    bind() {
      if (bound) return;
      bound = true;
      options.root.querySelectorAll<HTMLElement>('[data-action]').forEach((button) => {
        button.addEventListener('click', () => {
          const action = ACTION_MAP[button.dataset.action ?? ''];
          if (!action) return;
          options.actions[action]();
        });
      });
    },
    refresh() {
      const state = options.state();
      setText('weather', weatherText(state, options));
      setText('season', seasonText(state, options));
      setText('speed', options.text(state.realTime ? '时辰：实时' : '时辰：疾行'));
      setText('sound', options.text(state.muted ? '声：静' : '声：开'));
      setText(
        'view',
        options.text(state.viewMode === 'first' ? '视角：第一人称 · X' : '视角：第三人称 · X'),
      );
      /* 纪年牌：霓虹已解锁/进入写「Y」，未解锁写「还差几枚城印」——
         不写门槛的话，按 Y 没反应会被当成按键坏了 */
      setText('theme', themeText(state, options));
    },
  };
}
