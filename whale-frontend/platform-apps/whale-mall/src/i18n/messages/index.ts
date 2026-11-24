// 文案字典聚合：中文为键集合基线，英文必须覆盖全部键。
// 新增模块时 import 与 .zh/.en 展开都不能漏，否则运行期静默回落中文。

import type { Dictionary } from '@bluewhale/whale-common-i18n';

import { aftersaleMessages } from './aftersale';
import { cartMessages } from './cart';
import { categoryMessages } from './category';
import { channelMessages } from './channel';
import { commonMessages } from './common';
import { couponMessages } from './coupon';
import { enumMessages } from './enum';
import { formatMessages } from './format';
import { freightMessages } from './freight';
import { orderMessages } from './order';
import { productMessages } from './product';
import { runtimeMessages } from './runtime';
import { shellMessages } from './shell';
import { shipmentMessages } from './shipment';
import { stockMessages } from './stock';

const zhCN = {
  ...commonMessages.zh,
  ...shellMessages.zh,
  ...enumMessages.zh,
  ...formatMessages.zh,
  ...runtimeMessages.zh,
  ...categoryMessages.zh,
  ...productMessages.zh,
  ...stockMessages.zh,
  ...channelMessages.zh,
  ...cartMessages.zh,
  ...orderMessages.zh,
  ...aftersaleMessages.zh,
  ...couponMessages.zh,
  ...freightMessages.zh,
  ...shipmentMessages.zh,
};

const enUS = {
  ...commonMessages.en,
  ...shellMessages.en,
  ...enumMessages.en,
  ...formatMessages.en,
  ...runtimeMessages.en,
  ...categoryMessages.en,
  ...productMessages.en,
  ...stockMessages.en,
  ...channelMessages.en,
  ...cartMessages.en,
  ...orderMessages.en,
  ...aftersaleMessages.en,
  ...couponMessages.en,
  ...freightMessages.en,
  ...shipmentMessages.en,
};

/** 商城应用词典 */
export const dictionary = {
  'zh-CN': zhCN,
  'en-US': enUS,
} satisfies Dictionary<typeof zhCN>;

/** 文案键 */
export type MessageKey = keyof typeof zhCN;
