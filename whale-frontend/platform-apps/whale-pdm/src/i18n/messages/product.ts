// 产品结构（占位页）：列表状态与新增/编辑表单。

import { defineMessages } from '@bluewhale/whale-common-i18n';

export const productMessages = defineMessages(
  {
    'product.statusEnabled': '启用',
    'product.statusDisabled': '禁用',
    'product.saved': '保存成功',
    'product.codeRequired': '请输入编码',
    'product.codePlaceholder': '如 PDM-001',
    'product.nameRequired': '请输入名称',
    'product.namePlaceholder': '请输入名称',
    'product.statusRequired': '请选择状态',
    'product.optionalPlaceholder': '选填',
  },
  {
    'product.statusEnabled': 'Enabled',
    'product.statusDisabled': 'Disabled',
    'product.saved': 'Saved',
    'product.codeRequired': 'Enter a code',
    'product.codePlaceholder': 'e.g. PDM-001',
    'product.nameRequired': 'Enter a name',
    'product.namePlaceholder': 'Enter a name',
    'product.statusRequired': 'Select a status',
    'product.optionalPlaceholder': 'Optional',
  },
);
