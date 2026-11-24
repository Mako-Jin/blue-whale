// 播放器控制条：无障碍标签与提示（aria-label / title 不进 textContent）。

import { defineMessages } from '@bluewhale/whale-common-i18n';

export const playerMessages = defineMessages(
  {
    'player.play': '播放',
    'player.pause': '暂停',
    'player.unmute': '取消静音',
    'player.mute': '静音',
    'player.exitFullscreen': '退出全屏',
    'player.fullscreen': '全屏',
    'player.exitFullscreenHint': '退出全屏（F）',
    'player.fullscreenHint': '全屏（F）',
  },
  {
    'player.play': 'Play',
    'player.pause': 'Pause',
    'player.unmute': 'Unmute',
    'player.mute': 'Mute',
    'player.exitFullscreen': 'Exit fullscreen',
    'player.fullscreen': 'Fullscreen',
    'player.exitFullscreenHint': 'Exit fullscreen (F)',
    'player.fullscreenHint': 'Fullscreen (F)',
  },
);
