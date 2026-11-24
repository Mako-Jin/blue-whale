// 数值与文案的拼接：金额单位、折扣、拆包进度、门槛。
// 折扣的「8.5 折」与「85% of list price」数值不同（8.5 vs 85%），换算在调用处按语言做，
// 词条只负责拼接——占位符必须两侧一致，否则门禁判为「漏传参数」。

import { defineMessages } from '@bluewhale/whale-common-i18n';

export const formatMessages = defineMessages(
  {
    'format.pointsAmount': '{amount} 积分',
    'format.discount': '{value} 折',
    'format.discountWithCap': '{discount}（最高减 {max}）',
    'format.threshold': '满 {amount}',
    'format.noThreshold': '无门槛',
    'format.unlimited': '不限量',
    'format.notShipped': '未发货',
    'format.shipAll': '已发完 {shipped}/{total}',
    'format.shipPartial': '部分发货 {shipped}/{total}',
    'format.pieces': '{count} 件',
    'format.piecesAndLines': '{count} 件 / {lines} 行',
    'format.freeShipping': '免运费',
    'format.noPrice': '未配置价格',
    'format.netShare': '分摊后实付 {amount}',
    'format.discountShare': '优惠 -{discount} / 运费 +{freight}',
    'format.validRange': '{from} ~ {to}',
  },
  {
    'format.pointsAmount': '{amount} pts',
    'format.discount': '{value} of list price',
    'format.discountWithCap': '{discount} (up to {max} off)',
    'format.threshold': 'over {amount}',
    'format.noThreshold': 'No minimum',
    'format.unlimited': 'Unlimited',
    'format.notShipped': 'Not shipped',
    'format.shipAll': 'Fully shipped {shipped}/{total}',
    'format.shipPartial': 'Partially shipped {shipped}/{total}',
    'format.pieces': '{count} items',
    'format.piecesAndLines': '{count} items / {lines} lines',
    'format.freeShipping': 'Free shipping',
    'format.noPrice': 'No price',
    'format.netShare': 'Net after allocation {amount}',
    'format.discountShare': 'Discount -{discount} / Freight +{freight}',
    'format.validRange': '{from} ~ {to}',
  },
);
