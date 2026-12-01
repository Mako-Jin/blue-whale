// 证据中心：按合同查看签署证据链与验签结果

import { useState } from 'react';
import { Alert, App, Button, Descriptions, Input, Space, Table, Tag, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  signApi,
  type Evidence,
  type SignRecord,
  type SignTask,
  type VerifyResult,
} from '../api/esign';
import { useI18n } from '../i18n';
import { formatTime, signTaskStatusColor, signTaskStatusLabel } from '../utils';

export default function EvidenceCenter() {
  const { t } = useI18n();
  const { message } = App.useApp();
  const [contractId, setContractId] = useState('');
  const [evidence, setEvidence] = useState<Evidence | null>(null);
  const [verify, setVerify] = useState<VerifyResult | null>(null);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    if (!contractId.trim()) {
      message.warning(t('runtime.enterContractId'));
      return;
    }
    setLoading(true);
    try {
      setEvidence(await signApi.evidence(contractId.trim()));
      setVerify(null);
    } catch (error) {
      message.error((error as Error).message);
      setEvidence(null);
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async () => {
    if (!contractId.trim()) {
      return;
    }
    try {
      setVerify(await signApi.verify(contractId.trim()));
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const recordColumns: ColumnsType<SignRecord> = [
    {
      title: t('common.evidenceNo'),
      dataIndex: 'evidenceNo',
      width: 200,
      render: (value) => value || '-',
    },
    {
      title: t('common.signerId'),
      dataIndex: 'signerUserId',
      width: 110,
      render: (value) => value || '-',
    },
    {
      title: t('common.algorithm'),
      dataIndex: 'algorithm',
      width: 140,
      render: (value) => value || '-',
    },
    {
      title: t('common.signTime'),
      dataIndex: 'signedAt',
      width: 170,
      render: (value) => formatTime(value),
    },
    {
      title: t('common.chainHash'),
      dataIndex: 'chainHash',
      render: (value: string | null) => (
        <Typography.Text copyable style={{ wordBreak: 'break-all' }}>
          {value || '-'}
        </Typography.Text>
      ),
    },
  ];

  const taskColumns: ColumnsType<SignTask> = [
    {
      title: t('common.seqNo'),
      dataIndex: 'seqNo',
      width: 80,
      render: (value) => value ?? '-',
    },
    {
      title: t('common.signParty'),
      dataIndex: 'signerParty',
      width: 90,
      render: (value) => value || '-',
    },
    {
      title: t('common.signer'),
      dataIndex: 'signerName',
      width: 120,
      render: (value) => value || '-',
    },
    {
      title: t('common.channel'),
      dataIndex: 'provider',
      width: 100,
      render: (value) => value || '-',
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      width: 100,
      render: (value: string) => (
        <Tag color={signTaskStatusColor(value)}>{signTaskStatusLabel(value)}</Tag>
      ),
    },
    {
      title: t('common.signTime'),
      dataIndex: 'signedAt',
      width: 170,
      render: (value) => formatTime(value),
    },
  ];

  return (
    <div style={{ padding: 16 }}>
      <Space direction="vertical" size={12} style={{ width: '100%' }}>
        <Space wrap>
          <Typography.Title level={4} style={{ margin: 0 }}>
            {t('evidence.title')}
          </Typography.Title>
          <Input
            placeholder={t('common.contractId')}
            value={contractId}
            onChange={(event) => setContractId(event.target.value)}
            style={{ width: 280 }}
          />
          <Button type="primary" loading={loading} onClick={() => void load()}>
            {t('evidence.query')}
          </Button>
          <Button onClick={() => void handleVerify()} disabled={!evidence}>
            {t('common.verify')}
          </Button>
        </Space>
        <Alert type="info" showIcon message={t('evidence.alert')} />
        {verify ? (
          <Alert
            type={
              verify.hashMatch && verify.chainValid && verify.signatureValid ? 'success' : 'error'
            }
            showIcon
            message={t('evidence.verifyMessage', {
              hash: verify.hashMatch ? t('common.yes') : t('common.no'),
              chain: verify.chainValid ? t('common.yes') : t('common.no'),
              signature: verify.signatureValid ? t('common.yes') : t('common.no'),
            })}
            description={verify.details?.join(t('common.listSeparator'))}
          />
        ) : null}
        {evidence ? (
          <Descriptions size="small" bordered column={3}>
            <Descriptions.Item label={t('common.contractId')}>
              {evidence.contractId}
            </Descriptions.Item>
            <Descriptions.Item label={t('common.contractCode')}>
              {evidence.contractCode || '-'}
            </Descriptions.Item>
            <Descriptions.Item label={t('common.contractStatus')}>
              {evidence.contractStatus || '-'}
            </Descriptions.Item>
            <Descriptions.Item label={t('common.chainContinuity')}>
              <Tag color={evidence.chainValid ? 'success' : 'error'}>
                {evidence.chainValid ? t('common.continuous') : t('common.broken')}
              </Tag>
            </Descriptions.Item>
            <Descriptions.Item label={t('common.signRecords')}>
              {evidence.records.length}
            </Descriptions.Item>
            <Descriptions.Item label={t('common.signTasks')}>
              {evidence.tasks.length}
            </Descriptions.Item>
          </Descriptions>
        ) : null}
        <Typography.Title level={5} style={{ margin: 0 }}>
          {t('common.signEvidence')}
        </Typography.Title>
        <Table
          rowKey="id"
          columns={recordColumns}
          dataSource={evidence?.records ?? []}
          pagination={false}
        />
        <Typography.Title level={5} style={{ margin: 0 }}>
          {t('common.signTasks')}
        </Typography.Title>
        <Table
          rowKey="id"
          columns={taskColumns}
          dataSource={evidence?.tasks ?? []}
          pagination={false}
        />
      </Space>
    </div>
  );
}
