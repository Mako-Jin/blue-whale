// 商城库存页：按 SKU 维度看可售 / 已卖未发 / 总量，增量调整。

import { defineMessages } from '@bluewhale/whale-common-i18n';

export const stockMessages = defineMessages(
  {
    'stock.title': '商城库存',
    'stock.searchPlaceholder': 'SKU 编码 / 商品名称',
    'stock.colSkuCode': 'SKU 编码',
    'stock.colProduct': '商品',
    'stock.colSpec': '规格',
    'stock.colSpuStatus': '商品状态',
    'stock.colAvailable': '可售',
    'stock.colReserved': '已卖未发',
    'stock.colTotal': '总库存',
    'stock.adjust': '调整',
    'stock.adjustTitle': '调整库存',
    'stock.adjustTitleWithSku': '调整库存 · {sku}',
    'stock.adjustHint':
      '当前可售 {available}，已卖未发 {reserved}。填写增量：正数入库、负数出库；出库不能超过可售量。',
    'stock.delta': '增量',
    'stock.deltaRequired': '请填写增量',
    'stock.remarkPlaceholder': '如：补货入库 / 盘亏',
    'stock.adjusted': '调整成功，当前可售 {available}',
  },
  {
    'stock.title': 'Mall inventory',
    'stock.searchPlaceholder': 'SKU code / product name',
    'stock.colSkuCode': 'SKU code',
    'stock.colProduct': 'Product',
    'stock.colSpec': 'Spec',
    'stock.colSpuStatus': 'Product status',
    'stock.colAvailable': 'Available',
    'stock.colReserved': 'Sold not shipped',
    'stock.colTotal': 'Total stock',
    'stock.adjust': 'Adjust',
    'stock.adjustTitle': 'Adjust stock',
    'stock.adjustTitleWithSku': 'Adjust stock · {sku}',
    'stock.adjustHint':
      'Available {available}, sold not shipped {reserved}. Enter a delta: positive to stock in, negative to stock out; stock out cannot exceed availability.',
    'stock.delta': 'Delta',
    'stock.deltaRequired': 'Please enter a delta',
    'stock.remarkPlaceholder': 'e.g. restock / inventory loss',
    'stock.adjusted': 'Adjusted, available is now {available}',
  },
);
