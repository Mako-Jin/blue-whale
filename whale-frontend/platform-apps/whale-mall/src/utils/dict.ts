// 商城子应用字典 / 金额与时间格式化
//
// 枚举取值以 `/mall/v1/meta` 为准（后端 MallMode / SettlementType / PriceType 等），
// 这里只做「取值 → 词条键」映射与颜色映射。文案在渲染时现翻（tt() 现读语言），
// 不存中文常量——模块级常量会把文案冻在首屏语言，切语言后表里还是旧语言。

import { detectLanguage } from '@bluewhale/whale-common-i18n';
import { tt } from '../i18n/t';
import { dictionary, type MessageKey } from '../i18n/messages';

/** 渠道形态（决定这一单按哪种价目计价） */
const MODE_KEYS: Record<string, MessageKey> = {
  RETAIL: 'enum.modeRetail',
  B2B: 'enum.modeB2b',
  WELFARE: 'enum.modeWelfare',
};

/** 渠道形态标签色 */
export const MODE_COLOR: Record<string, string> = {
  RETAIL: 'blue',
  B2B: 'gold',
  WELFARE: 'purple',
};

/** 结算方式 */
const SETTLEMENT_KEYS: Record<string, MessageKey> = {
  ONLINE: 'enum.settlementOnline',
  CREDIT: 'enum.settlementCredit',
  POINTS: 'enum.settlementPoints',
};

/** 币种 */
const CURRENCY_KEYS: Record<string, MessageKey> = {
  CASH: 'enum.currencyCash',
  POINTS: 'enum.currencyPoints',
};

/** 价目类型 */
const PRICE_TYPE_KEYS: Record<string, MessageKey> = {
  RETAIL: 'enum.priceRetail',
  B2B: 'enum.priceB2b',
  POINTS: 'enum.pricePoints',
};

/** 商品状态 */
const SPU_STATUS_KEYS: Record<string, MessageKey> = {
  DRAFT: 'enum.spuDraft',
  ON_SALE: 'enum.spuOnSale',
  OFF_SALE: 'enum.spuOffSale',
};

/** 商品状态标签色 */
export const SPU_STATUS_COLOR: Record<string, string> = {
  DRAFT: 'default',
  ON_SALE: 'green',
  OFF_SALE: 'orange',
};

/** 启用停用（类目 / SKU / 券模板共用） */
const ENABLE_STATUS_KEYS: Record<string, MessageKey> = {
  ACTIVE: 'enum.enabled',
  DISABLED: 'enum.disabled',
};

/** 启用停用标签色 */
export const ENABLE_STATUS_COLOR: Record<string, string> = {
  ACTIVE: 'green',
  DISABLED: 'red',
};

/** 渠道启停：停用是「停业」，与商品的「已下架」不是一回事 */
const CHANNEL_STATUS_KEYS: Record<string, MessageKey> = {
  ACTIVE: 'enum.enabled',
  DISABLED: 'enum.channelClosed',
};

/** 订单状态 */
const ORDER_STATUS_KEYS: Record<string, MessageKey> = {
  PENDING_PAYMENT: 'enum.orderPendingPayment',
  PAID: 'enum.orderPaid',
  SHIPPED: 'enum.orderShipped',
  COMPLETED: 'enum.orderCompleted',
  CANCELLED: 'enum.orderCancelled',
  REFUNDING: 'enum.orderRefunding',
  REFUNDED: 'enum.orderRefunded',
};

/** 订单状态标签色 */
export const ORDER_STATUS_COLOR: Record<string, string> = {
  PENDING_PAYMENT: 'gold',
  PAID: 'blue',
  SHIPPED: 'cyan',
  COMPLETED: 'green',
  CANCELLED: 'default',
  REFUNDING: 'orange',
  REFUNDED: 'purple',
};

/** 售后类型 */
const AFTER_SALE_TYPE_KEYS: Record<string, MessageKey> = {
  REFUND_ONLY: 'enum.afterSaleRefundOnly',
  RETURN_REFUND: 'enum.afterSaleReturnRefund',
};

/** 售后状态 */
const AFTER_SALE_STATUS_KEYS: Record<string, MessageKey> = {
  CREATED: 'enum.afterSaleCreated',
  APPROVED: 'enum.afterSaleApproved',
  REFUNDED: 'enum.afterSaleRefunded',
  REJECTED: 'enum.afterSaleRejected',
  CANCELLED: 'enum.afterSaleCancelled',
};

/** 售后状态标签色 */
export const AFTER_SALE_STATUS_COLOR: Record<string, string> = {
  CREATED: 'gold',
  APPROVED: 'orange',
  REFUNDED: 'purple',
  REJECTED: 'red',
  CANCELLED: 'default',
};

/**
 * 售后原因。
 *
 * <p>后端 `reason` 是自由文本，落库的就是提交上来的那串字，所以取值直接用中文原文，
 * 从中文词典里取而不是再抄一份——抄一份就会出现「选项被翻了、落库还是旧文案」。</p>
 */
const AFTER_SALE_REASON_KEYS = [
  'enum.reasonQuality',
  'enum.reasonWrongItem',
  'enum.reasonMissing',
  'enum.reasonNotAsDescribed',
  'enum.reasonNoLongerWanted',
  'enum.reasonOther',
] as const satisfies readonly MessageKey[];

/** 售后原因默认值（申请弹窗预填） */
export const DEFAULT_AFTER_SALE_REASON = dictionary['zh-CN']['enum.reasonQuality'];

/** 承运商（与后端 CarrierType 对齐） */
const CARRIER_KEYS: Record<string, MessageKey> = {
  SF: 'enum.carrierSf',
  YTO: 'enum.carrierYto',
  ZTO: 'enum.carrierZto',
  STO: 'enum.carrierSto',
  YD: 'enum.carrierYd',
  JD: 'enum.carrierJd',
  EMS: 'enum.carrierEms',
  DBL: 'enum.carrierDbl',
  SELF: 'enum.carrierSelf',
  OTHER: 'enum.carrierOther',
};

/** 发货单状态 */
const SHIPMENT_STATUS_KEYS: Record<string, MessageKey> = {
  SHIPPED: 'enum.shipmentShipped',
  DELIVERED: 'enum.shipmentDelivered',
  CANCELLED: 'enum.shipmentCancelled',
};

/** 发货单状态标签色 */
export const SHIPMENT_STATUS_COLOR: Record<string, string> = {
  SHIPPED: 'blue',
  DELIVERED: 'green',
  CANCELLED: 'default',
};

/** 运费计费方式 */
const FREIGHT_CHARGE_TYPE_KEYS: Record<string, MessageKey> = {
  FREE: 'enum.chargeFree',
  FIXED: 'enum.chargeFixed',
  THRESHOLD: 'enum.chargeThreshold',
};

/** 优惠券类型 */
const COUPON_TYPE_KEYS: Record<string, MessageKey> = {
  FULL_REDUCTION: 'enum.couponFullReduction',
  DISCOUNT: 'enum.couponDiscount',
};

/** 用户券状态 */
const COUPON_USER_STATUS_KEYS: Record<string, MessageKey> = {
  UNUSED: 'enum.couponUnused',
  USED: 'enum.couponUsed',
  EXPIRED: 'enum.couponExpired',
};

/** 用户券状态配色 */
export const COUPON_USER_STATUS_COLOR: Record<string, string> = {
  UNUSED: 'green',
  USED: 'default',
  EXPIRED: 'red',
};

/**
 * 按键取词条，取不到时原样返回后端取值（别把未知枚举吞成空白）。
 *
 * @param keys 取值 → 词条键
 * @param value 后端取值
 * @returns 文案
 */
function labelOf(keys: Record<string, MessageKey>, value?: string | null): string {
  if (!value) {
    return '';
  }
  const key = keys[value];
  return key ? tt(key) : value;
}

/** 渠道形态文案 */
export function modeLabel(value?: string | null): string {
  return labelOf(MODE_KEYS, value);
}

/** 结算方式文案 */
export function settlementLabel(value?: string | null): string {
  return labelOf(SETTLEMENT_KEYS, value);
}

/** 币种文案 */
export function currencyLabel(value?: string | null): string {
  return labelOf(CURRENCY_KEYS, value);
}

/** 价目类型文案 */
export function priceTypeLabel(value?: string | null): string {
  return labelOf(PRICE_TYPE_KEYS, value);
}

/** 商品状态文案 */
export function spuStatusLabel(value?: string | null): string {
  return labelOf(SPU_STATUS_KEYS, value);
}

/** 启用停用文案 */
export function enableStatusLabel(value?: string | null): string {
  return labelOf(ENABLE_STATUS_KEYS, value);
}

/** 渠道启停文案 */
export function channelStatusLabel(value?: string | null): string {
  return labelOf(CHANNEL_STATUS_KEYS, value);
}

/** 订单状态文案 */
export function orderStatusLabel(value?: string | null): string {
  return labelOf(ORDER_STATUS_KEYS, value);
}

/** 售后类型文案 */
export function afterSaleTypeLabel(value?: string | null): string {
  return labelOf(AFTER_SALE_TYPE_KEYS, value);
}

/** 售后状态文案 */
export function afterSaleStatusLabel(value?: string | null): string {
  return labelOf(AFTER_SALE_STATUS_KEYS, value);
}

/** 承运商文案 */
export function carrierLabel(value?: string | null): string {
  return labelOf(CARRIER_KEYS, value);
}

/** 发货单状态文案 */
export function shipmentStatusLabel(value?: string | null): string {
  return labelOf(SHIPMENT_STATUS_KEYS, value);
}

/** 运费计费方式文案 */
export function freightChargeTypeLabel(value?: string | null): string {
  return labelOf(FREIGHT_CHARGE_TYPE_KEYS, value);
}

/** 优惠券类型文案 */
export function couponTypeLabel(value?: string | null): string {
  return labelOf(COUPON_TYPE_KEYS, value);
}

/** 用户券状态文案 */
export function couponUserStatusLabel(value?: string | null): string {
  return labelOf(COUPON_USER_STATUS_KEYS, value);
}

/**
 * 下拉选项：只存取值与词条键的映射，调用时现翻。
 *
 * @param keys 取值 → 词条键
 * @returns 下拉项
 */
function optionsOf(keys: Record<string, MessageKey>): { value: string; label: string }[] {
  return Object.keys(keys).map((value) => ({ value, label: tt(keys[value]) }));
}

/** 商品状态下拉项 */
export function spuStatusOptions(): { value: string; label: string }[] {
  return optionsOf(SPU_STATUS_KEYS);
}

/** 渠道形态下拉项 */
export function modeOptions(): { value: string; label: string }[] {
  return optionsOf(MODE_KEYS);
}

/** 结算方式下拉项 */
export function settlementOptions(): { value: string; label: string }[] {
  return optionsOf(SETTLEMENT_KEYS);
}

/** 启用停用下拉项 */
export function enableStatusOptions(): { value: string; label: string }[] {
  return optionsOf(ENABLE_STATUS_KEYS);
}

/** 渠道启停下拉项 */
export function channelStatusOptions(): { value: string; label: string }[] {
  return optionsOf(CHANNEL_STATUS_KEYS);
}

/** 订单状态下拉项 */
export function orderStatusOptions(): { value: string; label: string }[] {
  return optionsOf(ORDER_STATUS_KEYS);
}

/** 售后类型下拉项 */
export function afterSaleTypeOptions(): { value: string; label: string }[] {
  return optionsOf(AFTER_SALE_TYPE_KEYS);
}

/** 售后状态下拉项 */
export function afterSaleStatusOptions(): { value: string; label: string }[] {
  return optionsOf(AFTER_SALE_STATUS_KEYS);
}

/** 售后原因下拉项（value 即落库文案） */
export function afterSaleReasonOptions(): { value: string; label: string }[] {
  return AFTER_SALE_REASON_KEYS.map((key) => ({ value: dictionary['zh-CN'][key], label: tt(key) }));
}

/** 承运商下拉项 */
export function carrierOptions(): { value: string; label: string }[] {
  return optionsOf(CARRIER_KEYS);
}

/** 发货单状态下拉项 */
export function shipmentStatusOptions(): { value: string; label: string }[] {
  return optionsOf(SHIPMENT_STATUS_KEYS);
}

/** 运费计费方式下拉项 */
export function freightChargeTypeOptions(): { value: string; label: string }[] {
  return optionsOf(FREIGHT_CHARGE_TYPE_KEYS);
}

/** 优惠券类型下拉项 */
export function couponTypeOptions(): { value: string; label: string }[] {
  return optionsOf(COUPON_TYPE_KEYS);
}

/** 用户券状态下拉项 */
export function couponUserStatusOptions(): { value: string; label: string }[] {
  return optionsOf(COUPON_USER_STATUS_KEYS);
}

/**
 * 金额格式化：按币种决定符号与小数位。
 *
 * <p>积分价后端强制整数，展示成 `120 积分` 而不是 `¥120.00`——
 * 把积分显示成人民币是这类系统最容易被截图吐槽的错误。</p>
 *
 * @param amount 金额
 * @param currencyType 币种（CASH / POINTS）
 * @returns 带符号的金额文本
 */
export function formatMoney(amount?: number | null, currencyType = 'CASH'): string {
  if (amount === undefined || amount === null) {
    return '-';
  }
  if (currencyType === 'POINTS') {
    return tt('format.pointsAmount', { amount: Math.round(Number(amount)) });
  }
  return `¥${Number(amount).toFixed(2)}`;
}

/** 格式化后端 LocalDateTime（兼容 ISO 与 yyyy-MM-dd HH:mm:ss） */
export function formatDateTime(value?: string | null): string {
  if (!value) {
    return '-';
  }
  return value.replace('T', ' ').slice(0, 19);
}

/** 规格 JSON 转展示文本（`{"颜色":"黑"}` → `颜色: 黑`），解析失败原样返回 */
export function formatSpec(specJson?: string | null): string {
  if (!specJson) {
    return '-';
  }
  try {
    const parsed = JSON.parse(specJson) as Record<string, unknown>;
    const entries = Object.entries(parsed);
    if (entries.length === 0) {
      return '-';
    }
    return entries.map(([key, value]) => `${key}: ${String(value)}`).join(' / ');
  } catch {
    return specJson;
  }
}

/**
 * 券面额的展示文案。
 *
 * <p>折扣率在库里存的是 0.85 这种小数，直接展示给买家会得到一个看不懂的数字，
 * 中文统一折算成「8.5 折」，英文用百分比表达（85% of list price）。</p>
 */
export function formatCouponValue(coupon: {
  couponType: string;
  faceAmount?: number;
  discountRate?: number;
  maxDiscountAmount?: number;
  currencyType?: string;
}): string {
  if (coupon.couponType === 'DISCOUNT') {
    const rate = coupon.discountRate ?? 1;
    // 中文说「8.5 折」，英文说「85% of list price」：同一个折扣率两种数量级，
    // 换算放在这里按当前语言做，词条只做拼接
    const value =
      detectLanguage() === 'zh-CN'
        ? (rate * 10).toFixed(1).replace(/\.0$/, '')
        : `${Math.round(rate * 100)}%`;
    const discount = tt('format.discount', { value });
    return coupon.maxDiscountAmount
      ? tt('format.discountWithCap', {
          discount,
          max: formatMoney(coupon.maxDiscountAmount, coupon.currencyType),
        })
      : discount;
  }
  return formatMoney(coupon.faceAmount ?? 0, coupon.currencyType);
}

/**
 * 拆包进度文案。
 *
 * <p>「已发货 2/3」比单独一个「已发货」有用：买家看到只发了两件，
 * 就知道还有一件在路上，不用来问客服。</p>
 *
 * @param shipped 已发件数
 * @param total 订单总件数
 * @returns 文案
 */
export function formatShipProgress(shipped?: number, total?: number): string {
  const shippedCount = shipped ?? 0;
  const totalCount = total ?? 0;
  if (totalCount <= 0 || shippedCount <= 0) {
    return tt('format.notShipped');
  }
  if (shippedCount >= totalCount) {
    return tt('format.shipAll', { shipped: shippedCount, total: totalCount });
  }
  return tt('format.shipPartial', { shipped: shippedCount, total: totalCount });
}
