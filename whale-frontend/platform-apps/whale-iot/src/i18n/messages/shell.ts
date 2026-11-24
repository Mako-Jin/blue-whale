// 左侧导航与页面标题：PAGES 是模块级常量，只存词条键，渲染时现翻。

import { defineMessages } from '@bluewhale/whale-common-i18n';

/** 导航与品牌文案 */
export const shellMessages = defineMessages(
  {
    'shell.brand': '设备联网',
    'shell.navProduct': '产品与物模型',
    'shell.navDevice': '设备管理',
    'shell.navTelemetry': '遥测与影子',
    'shell.navRule': '规则引擎',
  },
  {
    'shell.brand': 'IoT Platform',
    'shell.navProduct': 'Products & Thing Model',
    'shell.navDevice': 'Device Management',
    'shell.navTelemetry': 'Telemetry & Shadow',
    'shell.navRule': 'Rule Engine',
  },
);
