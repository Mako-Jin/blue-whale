// 客户应收对账页：ERP 应收快照与账龄分桶。

import { defineMessages } from '@bluewhale/whale-common-i18n';

export const arMessages = defineMessages(
  {
    'ar.title': '客户应收对账',
    'ar.syncNow': '同步当日快照',
    'ar.syncDone': '同步完成：成功 {synced}，跳过 {skipped}，失败 {failed}',
    'ar.customerCode': '客户编码',
    'ar.customerName': '客户名称',
    'ar.snapshotDate': '快照日期',
    'ar.currency': '币种',
    'ar.openCount': '未结单数',
    'ar.remaining': '未结余额',
    'ar.notDue': '未到期',
    'ar.overdue1To30': '逾期 1-30',
    'ar.overdue31To60': '逾期 31-60',
    'ar.overdue61To90': '逾期 61-90',
    'ar.overdueOver90': '逾期 90+',
    'ar.source': '来源',
    'ar.lastSync': '最近同步',
    'ar.keywordPlaceholder': '客户编码 / 名称',
    'ar.customerIdPlaceholder': '客户 ID',
    'ar.snapshotDatePlaceholder': '快照日期 yyyy-MM-dd',
    'ar.footnote':
      '应收余额与账龄以 ERP 为准，CRM 仅保留按客户快照；同步失败时逐客户降级，不影响其余客户。',
  },
  {
    'ar.title': 'Customer receivable reconciliation',
    'ar.syncNow': "Sync today's snapshot",
    'ar.syncDone': 'Sync finished: {synced} succeeded, {skipped} skipped, {failed} failed',
    'ar.customerCode': 'Customer code',
    'ar.customerName': 'Customer name',
    'ar.snapshotDate': 'Snapshot date',
    'ar.currency': 'Currency',
    'ar.openCount': 'Open items',
    'ar.remaining': 'Outstanding balance',
    'ar.notDue': 'Not due',
    'ar.overdue1To30': 'Overdue 1-30',
    'ar.overdue31To60': 'Overdue 31-60',
    'ar.overdue61To90': 'Overdue 61-90',
    'ar.overdueOver90': 'Overdue 90+',
    'ar.source': 'Source',
    'ar.lastSync': 'Last synced',
    'ar.keywordPlaceholder': 'Customer code / name',
    'ar.customerIdPlaceholder': 'Customer ID',
    'ar.snapshotDatePlaceholder': 'Snapshot date yyyy-MM-dd',
    'ar.footnote':
      'Receivable balances and aging come from ERP; CRM keeps per-customer snapshots only. A failed sync degrades per customer and does not affect the others.',
  },
);
