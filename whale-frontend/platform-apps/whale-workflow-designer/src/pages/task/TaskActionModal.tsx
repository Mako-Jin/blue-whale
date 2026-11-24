// 任务办理弹窗：按动作类型渲染转办 / 委派 / 回退 / 处理完成 / 加签的入参表单。

import { AutoComplete, Form, Input, Modal, type FormInstance } from 'antd';
import { useI18n } from '../../i18n';
import { ACTION_TITLE_KEYS, type ActionFormValues, type TaskAction } from './constants';

interface TaskActionModalProps {
  action: TaskAction | null;
  form: FormInstance<ActionFormValues>;
  submitting: boolean;
  /** 回退目标节点候选 */
  rollbackOptions: { value: string; label: string }[];
  rollbackLoading: boolean;
  onCancel: () => void;
  onSubmit: () => void;
}

export default function TaskActionModal({
  action,
  form,
  submitting,
  rollbackOptions,
  rollbackLoading,
  onCancel,
  onSubmit,
}: TaskActionModalProps) {
  const { t } = useI18n();
  return (
    <Modal
      title={action ? t(ACTION_TITLE_KEYS[action]) : ''}
      open={action !== null}
      onCancel={onCancel}
      onOk={onSubmit}
      confirmLoading={submitting}
      okText={t('common.confirm')}
      cancelText={t('common.cancel')}
      forceRender
    >
      <Form<ActionFormValues> form={form} layout="vertical" preserve={false}>
        {action === 'transfer' || action === 'delegate' ? (
          <Form.Item
            name="targetUser"
            label={t('task.targetUser')}
            rules={[{ required: true, message: t('task.targetUserRequired') }]}
          >
            <Input placeholder={t('task.targetUserPlaceholder')} maxLength={64} />
          </Form.Item>
        ) : null}

        {action === 'rollback' ? (
          <Form.Item
            name="targetNodeKey"
            label={t('task.targetNode')}
            rules={[{ required: true, message: t('task.targetNodeRequired') }]}
            extra={
              rollbackLoading
                ? t('task.loadingNodes')
                : t('task.nodeExtra')
            }
          >
            <AutoComplete
              options={rollbackOptions}
              optionFilterProp="label"
              placeholder={t('task.nodePlaceholder')}
            >
              <Input maxLength={64} />
            </AutoComplete>
          </Form.Item>
        ) : null}

        {action === 'resolve' ? (
          <Form.Item name="comment" label={t('task.resolveComment')}>
            <Input.TextArea rows={3} placeholder={t('task.optional')} maxLength={255} />
          </Form.Item>
        ) : null}

        {action === 'addSign' ? (
          <Form.Item
            name="assignees"
            label={t('task.signAssignees')}
            rules={[{ required: true, message: t('task.signAssigneesRequired') }]}
            extra={t('task.signExtra')}
          >
            <Input.TextArea rows={3} placeholder={t('task.signPlaceholder')} maxLength={700} />
          </Form.Item>
        ) : null}
      </Form>
    </Modal>
  );
}
