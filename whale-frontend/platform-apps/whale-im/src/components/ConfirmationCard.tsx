// 平台写操作确认卡片：按卡片 permission + sys:im:chat 双判定，过期后禁用

import { useState } from 'react';
import { App, Button, Space, Tag, Typography } from 'antd';
import { CheckOutlined, CloseOutlined } from '@ant-design/icons';
import { usePermission } from '@bluewhale/whale-ui';
import { imApi, type ConfirmationCardData } from '../api/im';
import { useI18n } from '../i18n';
import { tt } from '../i18n/t';
import { formatTime } from '../utils/format';

const { Text } = Typography;

type SubmitState = 'pending' | 'approved' | 'rejected';

interface ConfirmationCardProps {
  card: ConfirmationCardData;
  runId?: string;
}

/** 判断过期时间是否已过；无法解析时不拦截 */
function isExpired(expiresAt?: string): boolean {
  if (!expiresAt) {
    return false;
  }
  const time = new Date(expiresAt).getTime();
  return Number.isNaN(time) ? false : time < Date.now();
}

export default function ConfirmationCard({ card, runId }: ConfirmationCardProps) {
  const { message } = App.useApp();
  const { t } = useI18n();
  const { has } = usePermission();
  const [state, setState] = useState<SubmitState>('pending');
  const [submitting, setSubmitting] = useState(false);

  const expired = isExpired(card.expiresAt);
  const allowed = has('sys:im:chat') && (card.permission ? has(card.permission) : true);
  const effectiveRunId = runId ?? card.runId;
  const finished = state !== 'pending';
  const disabled = submitting || finished || expired || !allowed || !effectiveRunId;

  const submit = async (approved: boolean) => {
    if (!effectiveRunId) {
      return;
    }
    setSubmitting(true);
    try {
      await imApi.confirmRun(effectiveRunId, approved);
      setState(approved ? 'approved' : 'rejected');
      message.success(tt(approved ? 'confirm.approved' : 'confirm.rejected'));
    } catch (error) {
      message.error(tt('confirm.error'));
      void error;
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="im-card">
      <Space size={6} wrap>
        <Tag color="orange">{t('confirm.pending')}</Tag>
        <Text strong>{card.operation || t('confirm.operation.fallback')}</Text>
      </Space>
      <div className="im-card-summary">{card.summary || t('confirm.summary.empty')}</div>
      <Space size={8} wrap>
        <Text type="secondary" style={{ fontSize: 12 }}>
          {t('confirm.permission', { permission: card.permission || '—' })}
        </Text>
        <Text type="secondary" style={{ fontSize: 12 }}>
          {t('confirm.expires', { time: formatTime(card.expiresAt) || '—' })}
        </Text>
      </Space>
      {!allowed && (
        <Text type="secondary" style={{ fontSize: 12 }}>
          {t('confirm.noPermission')}
        </Text>
      )}
      {!effectiveRunId && (
        <Text type="secondary" style={{ fontSize: 12 }}>
          {t('confirm.invalid')}
        </Text>
      )}
      {expired && (
        <Text type="secondary" style={{ fontSize: 12 }}>
          {t('confirm.expired')}
        </Text>
      )}
      <Space>
        <Button
          type="primary"
          size="small"
          icon={<CheckOutlined />}
          loading={submitting}
          disabled={disabled}
          onClick={() => {
            void submit(true);
          }}
        >
          {t('confirm.execute')}
        </Button>
        <Button
          danger
          size="small"
          icon={<CloseOutlined />}
          disabled={disabled}
          onClick={() => {
            void submit(false);
          }}
        >
          {t('confirm.reject')}
        </Button>
        {finished && (
          <Tag color={state === 'approved' ? 'green' : 'default'}>
            {state === 'approved' ? t('confirm.approved') : t('confirm.rejected')}
          </Tag>
        )}
      </Space>
    </div>
  );
}
