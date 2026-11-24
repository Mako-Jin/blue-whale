// 印章管理页：台账、授权与预览弹窗。

import { defineMessages } from '@bluewhale/whale-common-i18n';

export const sealMessages = defineMessages(
  {
    'seal.namePlaceholder': '印章名称关键字',
    'seal.new': '新建印章',
    'seal.editTitle': '编辑印章 {name}',
    'seal.deleteConfirm': '删除该印章？',
    'seal.imagePlaceholder': 'whale-file 文件ID',
    'seal.grantTitle': '用章授权',
    'seal.grantTitleFor': '用章授权 · {name}',
    'seal.grantCategoryLabel': '适用合同类别（空表示全类别）',
    'seal.maxAmountLabel': '单份合同金额上限（空表示不限）',
    'seal.grantHint':
      '仅授权范围内的签署人可在金额/类别限制内使用该印章；未授权用章返回 403 并写入审计日志。',
    'seal.grantRecordsTitle': '授权记录',
    'seal.grantRecordsTitleFor': '授权记录 · {name}',
    'seal.previewTitle': '印章预览',
    'seal.previewTitleFor': '印章预览 · {name}',
    'seal.previewHint':
      '预览图为低分辨率并带半透明水印，仅用于识别；原图导出需单独授权并留审计。',
  },
  {
    'seal.namePlaceholder': 'Seal name keyword',
    'seal.new': 'New seal',
    'seal.editTitle': 'Edit seal {name}',
    'seal.deleteConfirm': 'Delete this seal?',
    'seal.imagePlaceholder': 'whale-file file ID',
    'seal.grantTitle': 'Seal grant',
    'seal.grantTitleFor': 'Seal grant - {name}',
    'seal.grantCategoryLabel': 'Applicable contract category (empty means all)',
    'seal.maxAmountLabel': 'Per-contract amount limit (empty means unlimited)',
    'seal.grantHint':
      'Only authorized signers may use this seal within the amount/category limits; unauthorized use returns 403 and is audited.',
    'seal.grantRecordsTitle': 'Grant records',
    'seal.grantRecordsTitleFor': 'Grant records - {name}',
    'seal.previewTitle': 'Seal preview',
    'seal.previewTitleFor': 'Seal preview - {name}',
    'seal.previewHint':
      'The preview is low-resolution with a translucent watermark for identification only; exporting the original requires separate authorization and is audited.',
  },
);
