// 合同详情页：状态流转、页签、证据链与验签弹窗。

import { defineMessages } from '@bluewhale/whale-common-i18n';

export const detailMessages = defineMessages(
  {
    'detail.notFound': '合同不存在',
    'detail.loading': '加载中…',
    'detail.approvingAlert':
      '审批中：请到待办中心处理审批任务，返回本页点击「刷新」可同步审批结果。',
    'detail.voidConfirm': '作废该合同？（签署证据保留）',
    'detail.partiesTab': '相对方（{count}）',
    'detail.versionsTab': '版本（{count}）',
    'detail.flowsTab': '流程记录（{count}）',
    'detail.signTasksTab': '签署任务（{count}）',
    'detail.refreshEvidence': '刷新证据链',
    'detail.evidenceReadonly': '签署证据只读留痕：哈希、证据编号与链式哈希均不可修改。',
    'detail.chainOk': '链式哈希连续',
    'detail.chainBroken': '链式哈希断裂',
    'detail.revisionTitle': '发起修订（版本号 +1，合同回到草稿）',
    'detail.revisionPlaceholder': '本次修订的原因与内容',
    'detail.verifyHash': '文件哈希 {value}',
    'detail.verifyChain': '链式哈希 {value}',
    'detail.verifySignature': '签名 {value}',
  },
  {
    'detail.notFound': 'Contract not found',
    'detail.loading': 'Loading…',
    'detail.approvingAlert':
      'Approving: process the task in the to-do center; return here and refresh to sync the approval result.',
    'detail.voidConfirm': 'Void this contract? Signing evidence will be retained.',
    'detail.partiesTab': 'Counterparties ({count})',
    'detail.versionsTab': 'Versions ({count})',
    'detail.flowsTab': 'Workflow records ({count})',
    'detail.signTasksTab': 'Signing tasks ({count})',
    'detail.refreshEvidence': 'Refresh evidence chain',
    'detail.evidenceReadonly':
      'Signing evidence is read-only: hashes, evidence numbers and chain hashes cannot be changed.',
    'detail.chainOk': 'Chain hash continuous',
    'detail.chainBroken': 'Chain hash broken',
    'detail.revisionTitle': 'Create revision (version +1; contract returns to draft)',
    'detail.revisionPlaceholder': 'Reason and content of this revision',
    'detail.verifyHash': 'File hash {value}',
    'detail.verifyChain': 'Chain hash {value}',
    'detail.verifySignature': 'Signature {value}',
  },
);
