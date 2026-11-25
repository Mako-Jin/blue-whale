// 零件库与 ERP 回显：库存明细、物料状态。

import { defineMessages } from '@bluewhale/whale-common-i18n';

export const partMessages = defineMessages(
  {
    'part.erpStock': 'ERP 库存',
    'part.erpStockOf': 'ERP 库存 - {code}',
    'part.erpUnavailable': 'ERP 暂不可用，库存信息未获取',
    'part.warehouseId': '仓库ID',
    'part.warehouseCode': '仓库编码',
    'part.warehouseName': '仓库名称',
    'part.quantity': '数量',
    'part.erpItemCode': 'ERP 物料编码',
    'part.itemStatus': '物料状态',
    'part.itemExists': '存在',
    'part.notSynced': '未同步',
    'part.itemName': '物料名称',
    'part.totalQuantity': '库存合计',
    'part.noStock': '暂无库存分布',
  },
  {
    'part.erpStock': 'ERP stock',
    'part.erpStockOf': 'ERP stock - {code}',
    'part.erpUnavailable': 'ERP is unavailable; stock information could not be loaded',
    'part.warehouseId': 'Warehouse ID',
    'part.warehouseCode': 'Warehouse code',
    'part.warehouseName': 'Warehouse name',
    'part.quantity': 'Quantity',
    'part.erpItemCode': 'ERP item code',
    'part.itemStatus': 'Item status',
    'part.itemExists': 'Exists',
    'part.notSynced': 'Not synced',
    'part.itemName': 'Item name',
    'part.totalQuantity': 'Total stock',
    'part.noStock': 'No stock distribution',
  },
);
