// 新建会话：单聊（1 位成员）/ 群聊（标题 + 成员）

import { useState } from 'react';
import { Form, Input, Modal, Segmented } from 'antd';
import { useI18n } from '../i18n';

interface NewConversationModalProps {
  open: boolean;
  onCancel: () => void;
  onCreate: (payload: {
    type: 'SINGLE' | 'GROUP';
    title?: string;
    memberIds: number[];
  }) => Promise<boolean>;
}

/** 解析用户ID输入：支持逗号/空格/中文逗号分隔 */
function parseMemberIds(text: string): number[] {
  return text
    .split(/[\s,，;；]+/)
    .map((item) => item.trim())
    .filter(Boolean)
    .map((item) => Number(item))
    .filter((value) => Number.isInteger(value) && value > 0);
}

export default function NewConversationModal({
  open,
  onCancel,
  onCreate,
}: NewConversationModalProps) {
  const { t } = useI18n();
  const [type, setType] = useState<'SINGLE' | 'GROUP'>('SINGLE');
  const [title, setTitle] = useState('');
  const [members, setMembers] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const reset = () => {
    setType('SINGLE');
    setTitle('');
    setMembers('');
  };

  const handleOk = async () => {
    const memberIds = parseMemberIds(members);
    setSubmitting(true);
    const created = await onCreate({
      type,
      title: type === 'GROUP' ? title.trim() : undefined,
      memberIds,
    });
    setSubmitting(false);
    if (created) {
      reset();
      onCancel();
    }
  };

  const memberIds = parseMemberIds(members);
  const invalid =
    memberIds.length === 0 ||
    (type === 'SINGLE' && memberIds.length !== 1) ||
    (type === 'GROUP' && !title.trim());

  return (
    <Modal
      open={open}
      title={t('conv.new')}
      okText={t('common.create')}
      cancelText={t('common.cancel')}
      confirmLoading={submitting}
      okButtonProps={{ disabled: invalid }}
      onOk={() => {
        void handleOk();
      }}
      onCancel={() => {
        reset();
        onCancel();
      }}
      destroyOnClose
    >
      <Form layout="vertical">
        <Form.Item label={t('conv.type.label')}>
          <Segmented
            value={type}
            onChange={(value) => setType(value as 'SINGLE' | 'GROUP')}
            options={[
              { label: t('shell.type.single'), value: 'SINGLE' },
              { label: t('shell.type.group'), value: 'GROUP' },
            ]}
          />
        </Form.Item>
        {type === 'GROUP' && (
          <Form.Item label={t('conv.groupName')} required>
            <Input
              maxLength={128}
              placeholder={t('conv.groupName.placeholder')}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
          </Form.Item>
        )}
        <Form.Item
          label={t('conv.memberIds')}
          required
          extra={
            type === 'SINGLE' ? t('conv.memberIds.hintSingle') : t('conv.memberIds.hintGroup')
          }
        >
          <Input
            placeholder={t('conv.memberIds.placeholder')}
            value={members}
            onChange={(event) => setMembers(event.target.value)}
          />
        </Form.Item>
      </Form>
    </Modal>
  );
}
