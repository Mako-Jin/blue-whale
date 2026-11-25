// HUD 控制文案：时段 / 画质 / 机位预设 / 统计牌。
// 键只存词条键（MessageKey），渲染时 t() 现翻——模块级常量存中文会冻住首屏语言。

import { defineMessages } from '@bluewhale/whale-common-i18n';

export const hudMessages = defineMessages(
  {
    'hud.stat.triangles': '三角面',
    'hud.qualityLabel': '画质',
    'hud.time.dusk': '黄昏',
    'hud.time.day': '白天',
    'hud.time.blue': '蓝调',
    'hud.time.night': '夜晚',
    'hud.quality.high': '高',
    'hud.quality.mid': '中',
    'hud.quality.low': '低',
    'hud.preset.overview': '全景',
    'hud.preset.bridge': '桥头',
    'hud.preset.street': '街景',
    'hud.preset.dock': '码头',
    'hud.preset.shop': '铺面',
    'hud.preset.alley': '巷口',
    'hud.preset.roofs': '俯视',
    'hud.preset.bank': '河岸',
    'hud.preset.gate': '城门',
    'hud.preset.moon': '月夜',
  },
  {
    'hud.stat.triangles': 'Triangles',
    'hud.qualityLabel': 'Quality',
    'hud.time.dusk': 'Dusk',
    'hud.time.day': 'Day',
    'hud.time.blue': 'Blue hour',
    'hud.time.night': 'Night',
    'hud.quality.high': 'High',
    'hud.quality.mid': 'Mid',
    'hud.quality.low': 'Low',
    'hud.preset.overview': 'Overview',
    'hud.preset.bridge': 'Bridge',
    'hud.preset.street': 'Street',
    'hud.preset.dock': 'Dock',
    'hud.preset.shop': 'Shopfront',
    'hud.preset.alley': 'Alley',
    'hud.preset.roofs': 'Roofline',
    'hud.preset.bank': 'Riverbank',
    'hud.preset.gate': 'Gate',
    'hud.preset.moon': 'Moonlight',
  },
);
