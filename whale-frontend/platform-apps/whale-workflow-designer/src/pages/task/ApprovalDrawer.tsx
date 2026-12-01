// 审批抽屉：任务信息 + 关联表单（可编辑保存）+ 审批意见 + 办理动作入口与同意 / 驳回。
// 非待办任务只读展示。

import { Button, Descriptions, Drawer, Empty, Input, Space, Spin, Tag, Typography } from 'antd';
import { FormRenderer } from '@bluewhale/whale-ui';
import { getToken } from '../../api/token';
import { useI18n } from '../../i18n';
import type { ApprovalController } from './useApprovalDrawer';
import type { TaskAction } from './constants';

interface ApprovalDrawerProps {
  approval: ApprovalController;
  /** 打开办理动作弹窗（转办 / 委派 / 回退 / 处理完成 / 加签） */
  onOpenTaskAction: (action: TaskAction) => void;
}

export default function ApprovalDrawer({ approval, onOpenTaskAction }: ApprovalDrawerProps) {
  const { t } = useI18n();
  const {
    drawerOpen,
    activeTask,
    drawerLoading,
    formReady,
    formFields,
    formValues,
    formError,
    formDataId,
    formDirty,
    savingForm,
    comment,
    setComment,
    submitting,
    closeDrawer,
    handleFormChange,
    saveForm,
    handleApproval,
  } = approval;

  const readOnly = activeTask !== null && activeTask.status !== 0;

  return (
    <Drawer
      title={t('task.drawerTitle')}
      width={720}
      open={drawerOpen}
      onClose={closeDrawer}
      footer={
        readOnly ? null : (
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 8,
              flexWrap: 'wrap',
            }}
          >
            <Space wrap>
              <Button onClick={() => onOpenTaskAction('transfer')}>{t('task.transfer')}</Button>
              <Button onClick={() => onOpenTaskAction('delegate')}>{t('task.delegate')}</Button>
              <Button onClick={() => onOpenTaskAction('rollback')}>{t('task.rollback')}</Button>
              <Button onClick={() => onOpenTaskAction('addSign')}>{t('task.addSign')}</Button>
              {activeTask?.delegateFrom ? (
                <Button type="primary" ghost onClick={() => onOpenTaskAction('resolve')}>
                  {t('task.resolve')}
                </Button>
              ) : null}
            </Space>
            <Space>
              <Button onClick={() => void handleApproval('reject')} loading={submitting}>
                {t('task.reject')}
              </Button>
              <Button
                type="primary"
                onClick={() => void handleApproval('approve')}
                loading={submitting}
              >
                {t('task.agree')}
              </Button>
            </Space>
          </div>
        )
      }
    >
      <Descriptions
        column={1}
        bordered
        size="small"
        style={{ marginBottom: 16 }}
        items={[
          { key: 'nodeName', label: t('common.nodeName'), children: activeTask?.nodeName || '-' },
          { key: 'assignee', label: t('common.assignee'), children: activeTask?.assignee || '-' },
          {
            key: 'createTime',
            label: t('common.createTime'),
            children: activeTask?.createTime || '-',
          },
          {
            key: 'comment',
            label: t('task.existingComment'),
            children: activeTask?.comment || '-',
          },
          ...(activeTask?.signType === 'COUNTER_SIGN'
            ? [
                {
                  key: 'signPolicy',
                  label: t('task.signPolicy'),
                  children: activeTask?.signPolicy || 'ALL',
                },
              ]
            : []),
          ...(activeTask?.signType === 'ADD_SIGN'
            ? [{ key: 'signType', label: t('task.taskType'), children: t('enum.addSign') }]
            : []),
          ...(activeTask?.ownerId && activeTask.ownerId !== activeTask.assignee
            ? [{ key: 'ownerId', label: t('task.owner'), children: activeTask.ownerId }]
            : []),
          ...(activeTask?.delegateFrom
            ? [
                {
                  key: 'delegateFrom',
                  label: t('task.delegateFrom'),
                  children: activeTask.delegateFrom,
                },
              ]
            : []),
        ]}
      />

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 8,
          gap: 8,
        }}
      >
        <Typography.Title level={5} style={{ margin: 0 }}>
          {t('common.formInfo')}
        </Typography.Title>
        {readOnly || !formReady || !formDataId ? null : (
          <Space>
            {formDirty ? <Tag color="orange">{t('common.pendingChanges')}</Tag> : null}
            <Button size="small" loading={savingForm} onClick={() => void saveForm()}>
              {t('common.saveForm')}
            </Button>
          </Space>
        )}
      </div>
      <Spin spinning={drawerLoading}>
        {formReady ? (
          <FormRenderer
            fields={formFields}
            value={formValues}
            disabled={readOnly}
            onChange={readOnly ? undefined : handleFormChange}
            authToken={getToken() ?? undefined}
            apiBaseUrl={import.meta.env.VITE_API_BASE_URL ?? ''}
          />
        ) : drawerLoading ? null : (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={formError ?? t('common.noFormData')}
          />
        )}
      </Spin>

      {readOnly ? null : (
        <>
          <Typography.Title level={5} style={{ marginTop: 16 }}>
            {t('task.commentTitle')}
          </Typography.Title>
          <Input.TextArea
            rows={3}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={t('task.commentPlaceholder')}
          />
        </>
      )}
    </Drawer>
  );
}
