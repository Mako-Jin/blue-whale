/**
 * 城池 HUD（Phase 5.2 拆分首片）。
 *
 * <p>从 `city.ts` 抽出的第一块：时辰 / 日期 / 在线人数三槽位缓存、toast 与
 * 小鲸宝气泡。这里只认一份状态快照和页面根节点，不碰世界、NPC 或网络对象，
 * 所以可以独立演进，也是移除 `@ts-nocheck` 的第一块干净地。</p>
 *
 * <p>为什么保留三槽位缓存：时间串每模拟分钟才变一次，天气/季候只在天象切换时
 * 变，在线人数只在人手进出时变；每帧拼串再写 `textContent` 纯属浪费。</p>
 */

import { hudClockText, hudDateText, hudOnlineText } from './hud-text';

/** 每帧喂给 HUD 的状态快照 */
export interface HudState {
  /** 0..1 的一天 */
  time: number;
  /** 0..3 季候 */
  season: number;
  /** 0..3 天象 */
  weather: number;
  /** 同屏人数（含自己） */
  online: number;
  /** 城内 NPC 数 */
  npcCount: number;
  /** 联机通道模式 */
  mode: 'local' | 'ws';
}

export interface CityHudHandle {
  /** 底部提示条 */
  showToast: (title: string, sub?: string) => void;
  /** 小鲸宝气泡 */
  petSay: (text: string) => void;
  /** 每帧刷新（内部按槽位缓存，实际只在变化时写 DOM） */
  update: (state: HudState) => void;
  dispose: () => void;
}

const TOAST_MS = 2600;
const PET_MS = 5200;

/**
 * @param root 页面根节点（`.bww-page`，不是 3D 宿主）
 */
export function createCityHud(root: ParentNode): CityHudHandle {
  const hudTime = root.querySelector<HTMLElement>('#bww-hud-time');
  const hudDate = root.querySelector<HTMLElement>('#bww-hud-date');
  const hudOnline = root.querySelector<HTMLElement>('#bww-hud-online');
  const toast = root.querySelector<HTMLElement>('#bww-toast');
  const toastTitle = root.querySelector<HTMLElement>('#bww-toast-title');
  const toastSub = root.querySelector<HTMLElement>('#bww-toast-sub');
  const petBubble = root.querySelector<HTMLElement>('#bww-pet-bubble');
  const petText = root.querySelector<HTMLElement>('#bww-pet-text');

  let timeCache = '';
  let dateCache = '';
  let onlineCache = '';
  let modeCache: 'local' | 'ws' | '' = '';
  let toastTimer: ReturnType<typeof setTimeout> | undefined;
  let petTimer: ReturnType<typeof setTimeout> | undefined;

  const showToast = (title: string, sub = ''): void => {
    if (!toast || !toastTitle || !toastSub) {
      return;
    }
    toastTitle.textContent = title;
    toastSub.textContent = sub;
    toast.classList.add('bww-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('bww-show'), TOAST_MS);
  };

  const petSay = (text: string): void => {
    if (!petBubble || !petText) {
      return;
    }
    petText.textContent = text;
    petBubble.classList.add('bww-show');
    clearTimeout(petTimer);
    petTimer = setTimeout(() => petBubble.classList.remove('bww-show'), PET_MS);
  };

  const update = (state: HudState): void => {
    const timeText = hudClockText(state.time);
    if (hudTime && timeText !== timeCache) {
      hudTime.textContent = timeText;
      timeCache = timeText;
    }
    const dateText = hudDateText(state.season, state.weather);
    if (hudDate && dateText !== dateCache) {
      hudDate.textContent = dateText;
      dateCache = dateText;
    }
    if (hudOnline) {
      const onlineText = hudOnlineText(state.online, state.npcCount, state.mode);
      if (onlineText !== onlineCache) {
        hudOnline.textContent = onlineText;
        onlineCache = onlineText;
      }
      // 模式切换要单独跟：人数不变（如 1 人）时单机↔联机也得变色
      if (state.mode !== modeCache) {
        hudOnline.classList.toggle('is-online', state.mode === 'ws');
        modeCache = state.mode;
      }
    }
  };

  return {
    showToast,
    petSay,
    update,
    dispose() {
      clearTimeout(toastTimer);
      clearTimeout(petTimer);
    },
  };
}
