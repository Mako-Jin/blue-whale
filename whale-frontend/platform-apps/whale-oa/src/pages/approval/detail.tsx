// 审批详情抽屉：流程时间线、业务白名单详情与审批动作（同意/驳回/转办/加签/退回/催办/撤销）
//
// 动作按钮仅在 Workflow 返回 canOperate / canCancel / canUrge 时展示；
// monitor 模式全部只读。

import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Descriptions,
  Drawer,
  Empty,
  Input,
  Modal,
  Space,
  Spin,
  Tag,
  Timeline,
  message,
} from 'antd';
import type { ApprovalDetail, ApprovalTimelineTask } from '../../api/approval';
import {
  addSign,
  approveTask,
  cancelInstance,
  getDetail,
  getMonitorDetail,
  rejectTask,
  rollbackTask,
  transferTask,
  urgeInstance,
} from '../../api/approval';
import { useI18n } from '../../i18n';
import type { MessageKey } from '../../i18n/messages';
import { tt } from '../../i18n/t';
import { APPROVAL_STATUS_LABEL_KEYS, INSTANCE_STATUS_LABEL_KEYS, labelOf } from '../../utils/dict';

/** 动作类型 */
type ActionKind = 'approve' | 'reject' | 'transfer' | 'add-sign' | 'rollback' | 'urge';

/** 动作弹窗标题 */
const ACTION_TITLES: Record<ActionKind, MessageKey> = {
  approve: 'approval.action.approve',
  reject: 'approval.action.reject',
  transfer: 'approval.action.transfer',
  'add-sign': 'approval.action.addSign',
  rollback: 'approval.action.rollback',
  urge: 'approval.action.urge',
};

/** 任务状态文案 */
const TASK_STATUS: Record<number, { textKey: MessageKey; color: string }> = {
  0: { textKey: 'approval.taskStatus.todo', color: 'processing' },
  1: { textKey: 'approval.taskStatus.approved', color: 'success' },
  2: { textKey: 'approval.taskStatus.rejected', color: 'error' },
  3: { textKey: 'approval.taskStatus.cancelled', color: 'default' },
};

/** 时间展示 */
function formatTime(value?: string): string {
  return value ? value.replace('T', ' ').slice(0, 19) : '-';
}

/** 状态标签 */
function StatusTag({ status, statusName }: { status?: number; statusName?: string }) {
  const { t } = useI18n();
  const text =
    statusName ?? (status === undefined ? '-' : labelOf(INSTANCE_STATUS_LABEL_KEYS, status, t));
  const color =
    status === 1 ? 'success' : status === 2 ? 'error' : status === 3 ? 'default' : 'processing';
  return <Tag color={color}>{text}</Tag>;
}

interface ApprovalDetailDrawerProps {
  workflowInstanceId: number | null;
  open: boolean;
  monitor?: boolean;
  onClose: () => void;
  onChanged?: () => void;
}

export default function ApprovalDetailDrawer({
  workflowInstanceId,
  open,
  monitor = false,
  onClose,
  onChanged,
}: ApprovalDetailDrawerProps) {
  const { t } = useI18n();
  const [detail, setDetail] = useState<ApprovalDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [action, setAction] = useState<{ kind: ActionKind; task?: ApprovalTimelineTask } | null>(
    null,
  );
  const [submitting, setSubmitting] = useState(false);
  const [comment, setComment] = useState('');
  const [targetUser, setTargetUser] = useState('');
  const [assignees, setAssignees] = useState('');
  const [targetNodeKey, setTargetNodeKey] = useState('');

  const load = useCallback(async () => {
    if (!workflowInstanceId) {
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = monitor
        ? await getMonitorDetail(workflowInstanceId)
        : await getDetail(workflowInstanceId);
      setDetail(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : tt('approval.detailLoadFailed'));
    } finally {
      setLoading(false);
    }
  }, [monitor, workflowInstanceId]);

  useEffect(() => {
    if (open && workflowInstanceId) {
      setDetail(null);
      void load();
    }
  }, [load, open, workflowInstanceId]);

  /** 打开动作弹窗并重置表单 */
  const openAction = (kind: ActionKind, task?: ApprovalTimelineTask) => {
    setComment('');
    setTargetUser('');
    setAssignees('');
    setTargetNodeKey(detail?.instance.currentNodeKey ?? '');
    setAction({ kind, task });
  };

  /** 提交动作 */
  const submitAction = async () => {
    if (!action || !detail) {
      return;
    }
    const instanceId = detail.instance.workflowInstanceId;
    setSubmitting(true);
    try {
      if (action.kind === 'urge') {
        await urgeInstance(instanceId, targetUser || undefined, comment || undefined);
      } else if (action.kind === 'transfer') {
        if (!targetUser.trim()) {
          message.warning(tt('approval.transferTargetRequired'));
          return;
        }
        await transferTask(instanceId, action.task!.id, targetUser.trim());
      } else if (action.kind === 'add-sign') {
        const list = assignees
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean);
        if (list.length === 0) {
          message.warning(tt('approval.addSignAccountsRequired'));
          return;
        }
        await addSign(instanceId, action.task!.id, list);
      } else if (action.kind === 'rollback') {
        if (!targetNodeKey.trim()) {
          message.warning(tt('approval.rollbackNodeRequired'));
          return;
        }
        await rollbackTask(instanceId, action.task!.id, targetNodeKey.trim());
      } else if (action.kind === 'approve') {
        await approveTask(instanceId, action.task!.id, comment || undefined);
      } else {
        await rejectTask(instanceId, action.task!.id, comment || undefined);
      }
      message.success(tt('approval.action.success', { action: tt(ACTION_TITLES[action.kind]) }));
      setAction(null);
      await load();
      onChanged?.();
    } catch (err) {
      message.error(
        err instanceof Error
          ? err.message
          : tt('approval.action.failed', { action: tt(ACTION_TITLES[action.kind]) }),
      );
    } finally {
      setSubmitting(false);
    }
  };

  /** 撤销当前流程 */
  const submitCancel = () => {
    if (!detail) {
      return;
    }
    Modal.confirm({
      title: tt('approval.cancelTitle'),
      content: tt('approval.cancelConfirm'),
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          await cancelInstance(detail.instance.workflowInstanceId);
          message.success(tt('approval.cancelSuccess'));
          await load();
          onChanged?.();
        } catch (err) {
          message.error(err instanceof Error ? err.message : tt('approval.cancelFailed'));
        }
      },
    });
  };

  const operableTasks = (detail?.tasks ?? []).filter((task) => task.canOperate);
  const primaryTask = operableTasks[0];

  return (
    <Drawer
      title={detail?.instance.title ?? t('approval.detailTitle')}
      width="min(760px, 94vw)"
      open={open}
      onClose={onClose}
      destroyOnClose
    >
      {loading ? (
        <Spin />
      ) : error ? (
        <Alert type="error" message={error} showIcon />
      ) : detail ? (
        <Space direction="vertical" size={16} style={{ width: '100%' }}>
          <Descriptions column={{ xs: 1, sm: 2 }} size="small" bordered>
            <Descriptions.Item label={t('approval.status')}>
              <StatusTag status={detail.instance.status} statusName={detail.instance.statusName} />
            </Descriptions.Item>
            <Descriptions.Item label={t('approval.definition')}>
              {detail.instance.definitionCode ?? '-'}
            </Descriptions.Item>
            <Descriptions.Item label={t('approval.initiator')}>
              {detail.instance.initiator ?? '-'}
            </Descriptions.Item>
            <Descriptions.Item label={t('approval.node.current')}>
              {detail.instance.currentNodeKey ?? '-'}
            </Descriptions.Item>
            <Descriptions.Item label={t('approval.startTime')}>
              {formatTime(detail.instance.createTime)}
            </Descriptions.Item>
            <Descriptions.Item label={t('common.updateTime')}>
              {formatTime(detail.instance.updateTime)}
            </Descriptions.Item>
            {detail.instance.businessCode ? (
              <Descriptions.Item label={t('approval.businessCode')}>
                {detail.instance.businessCode}
              </Descriptions.Item>
            ) : null}
            {detail.instance.businessType ? (
              <Descriptions.Item label={t('approval.businessType')}>
                {detail.instance.businessType}
              </Descriptions.Item>
            ) : null}
          </Descriptions>

          {detail.businessDetail ? (
            <Card size="small" title={t('approval.businessInfo')}>
              {detail.businessDetail.summary ? (
                <div style={{ marginBottom: 8, fontWeight: 500 }}>
                  {detail.businessDetail.summary}
                </div>
              ) : null}
              <Descriptions column={2} size="small">
                {(detail.businessDetail.fields ?? []).map((field, index) => (
                  <Descriptions.Item key={`${field.label}-${index}`} label={field.label}>
                    {field.value || '-'}
                  </Descriptions.Item>
                ))}
              </Descriptions>
            </Card>
          ) : null}

          {!monitor && (primaryTask || detail.canUrge || detail.canCancel) ? (
            <Card size="small" title={t('approval.actions')}>
              <Space wrap>
                {primaryTask ? (
                  <>
                    <Button type="primary" onClick={() => openAction('approve', primaryTask)}>
                      {t('approval.approve')}
                    </Button>
                    <Button danger onClick={() => openAction('reject', primaryTask)}>
                      {t('approval.reject')}
                    </Button>
                    <Button onClick={() => openAction('transfer', primaryTask)}>
                      {t('approval.transfer')}
                    </Button>
                    <Button onClick={() => openAction('add-sign', primaryTask)}>
                      {t('approval.addSign')}
                    </Button>
                    <Button onClick={() => openAction('rollback', primaryTask)}>
                      {t('approval.rollback')}
                    </Button>
                  </>
                ) : null}
                {detail.canUrge ? (
                  <Button onClick={() => openAction('urge')}>{t('approval.urge')}</Button>
                ) : null}
                {detail.canCancel ? (
                  <Button danger onClick={submitCancel}>
                    {t('approval.withdraw')}
                  </Button>
                ) : null}
              </Space>
            </Card>
          ) : null}

          <Card size="small" title={t('approval.timeline')}>
            {(detail.tasks ?? []).length === 0 ? (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('approval.emptyTasks')} />
            ) : (
              <Timeline
                items={(detail.tasks ?? []).map((task) => {
                  const status = task.status === undefined ? undefined : TASK_STATUS[task.status];
                  return {
                    color: status?.color,
                    children: (
                      <Space direction="vertical" size={2}>
                        <Space>
                          <strong>
                            {task.nodeName ?? task.nodeKey ?? t('approval.node.label')}
                          </strong>
                          {status ? <Tag color={status.color}>{t(status.textKey)}</Tag> : null}
                        </Space>
                        <span>
                          {t('approval.timeline.assignee', { name: task.assignee ?? '-' })}
                        </span>
                        {task.ownerId && task.ownerId !== task.assignee ? (
                          <span>{t('approval.timeline.owner', { name: task.ownerId })}</span>
                        ) : null}
                        {task.delegateFrom ? (
                          <span>
                            {t('approval.timeline.delegateFrom', { name: task.delegateFrom })}
                          </span>
                        ) : null}
                        {task.comment ? (
                          <span>{t('approval.timeline.comment', { comment: task.comment })}</span>
                        ) : null}
                        <span>
                          {t('approval.timeline.time', {
                            create: formatTime(task.createTime),
                            update: formatTime(task.updateTime),
                          })}
                        </span>
                      </Space>
                    ),
                  };
                })}
              />
            )}
          </Card>

          {(detail.ccs ?? []).length > 0 ? (
            <Card size="small" title={t('approval.ccRecords')}>
              <Space direction="vertical" size={4}>
                {(detail.ccs ?? []).map((cc) => (
                  <span key={cc.id}>
                    {t('approval.cc.line', {
                      node: cc.nodeName ?? cc.nodeKey ?? t('approval.cc'),
                      state: cc.readFlag === 1 ? t('approval.read') : t('approval.unread'),
                    })}
                    {cc.readTime
                      ? t('approval.cc.readTime', { time: formatTime(cc.readTime) })
                      : ''}
                  </span>
                ))}
              </Space>
            </Card>
          ) : (
            <span style={{ color: '#999' }}>
              {t('approval.businessStatus', {
                status: detail.businessDetail?.status
                  ? labelOf(APPROVAL_STATUS_LABEL_KEYS, detail.businessDetail.status, t)
                  : '-',
              })}
            </span>
          )}

          {detail.instance.businessUrl ? (
            <Button
              type="link"
              onClick={() => {
                message.info(t('approval.businessRoute', { url: detail.instance.businessUrl! }));
              }}
            >
              {t('approval.viewBusinessDoc', { url: detail.instance.businessUrl })}
            </Button>
          ) : null}
        </Space>
      ) : null}

      <Modal
        title={action ? t(ACTION_TITLES[action.kind]) : ''}
        width="min(520px, 92vw)"
        open={action !== null}
        confirmLoading={submitting}
        onOk={submitAction}
        onCancel={() => setAction(null)}
        destroyOnClose
      >
        {action?.kind === 'transfer' ? (
          <Input
            placeholder={t('approval.transferTarget')}
            value={targetUser}
            onChange={(event) => setTargetUser(event.target.value)}
          />
        ) : null}
        {action?.kind === 'add-sign' ? (
          <Input
            placeholder={t('approval.addSignAccounts')}
            value={assignees}
            onChange={(event) => setAssignees(event.target.value)}
          />
        ) : null}
        {action?.kind === 'rollback' ? (
          <Input
            placeholder={t('approval.rollbackNode')}
            value={targetNodeKey}
            onChange={(event) => setTargetNodeKey(event.target.value)}
          />
        ) : null}
        {action?.kind === 'urge' ? (
          <Space direction="vertical" style={{ width: '100%' }}>
            <Input
              placeholder={t('approval.urgeTarget')}
              value={targetUser}
              onChange={(event) => setTargetUser(event.target.value)}
            />
            <Input.TextArea
              rows={3}
              placeholder={t('approval.urgeComment')}
              value={comment}
              onChange={(event) => setComment(event.target.value)}
            />
          </Space>
        ) : null}
        {action?.kind === 'approve' || action?.kind === 'reject' ? (
          <Input.TextArea
            rows={3}
            placeholder={t('approval.commentOptional')}
            value={comment}
            onChange={(event) => setComment(event.target.value)}
          />
        ) : null}
      </Modal>
    </Drawer>
  );
}
