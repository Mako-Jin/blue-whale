// 实例 / 任务状态标签（F5 实例监控子组件）：状态码 → 展示文案与颜色
// 状态码口径见 api/workflow.ts 的 ProcessInstance / ProcessTask 注释。

import { Tag } from 'antd';
import { useI18n } from '../../i18n';
import type { MessageKey } from '../../i18n/messages';

/** 实例状态：0 运行中 / 1 已通过 / 2 已驳回 / 3 已撤销 */
const INSTANCE_STATUS: Record<number, { key: MessageKey; color: string } | undefined> = {
  0: { key: 'enum.instanceStatus.running', color: 'processing' },
  1: { key: 'enum.instanceStatus.approved', color: 'success' },
  2: { key: 'enum.instanceStatus.rejected', color: 'error' },
  3: { key: 'enum.instanceStatus.cancelled', color: 'default' },
};

/** 任务状态：0 待办 / 1 已同意 / 2 已驳回 / 3 已取消 */
const TASK_STATUS: Record<number, { key: MessageKey; color: string } | undefined> = {
  0: { key: 'enum.taskStatus.pending', color: 'processing' },
  1: { key: 'enum.taskStatus.approved', color: 'success' },
  2: { key: 'enum.taskStatus.rejected', color: 'error' },
  3: { key: 'enum.taskStatus.cancelled', color: 'default' },
};

/** 实例状态标签；未知状态回退灰色「未知」 */
export function InstanceStatusTag({ status }: { status: number }) {
  const { t } = useI18n();
  const meta = INSTANCE_STATUS[status];
  return <Tag color={meta?.color ?? 'default'}>{t(meta?.key ?? 'common.unknown')}</Tag>;
}

/** 任务状态标签；未知/缺失状态回退灰色「未知」 */
export function TaskStatusTag({ status }: { status?: number }) {
  const { t } = useI18n();
  const meta = status === undefined ? undefined : TASK_STATUS[status];
  return <Tag color={meta?.color ?? 'default'}>{t(meta?.key ?? 'common.unknown')}</Tag>;
}
