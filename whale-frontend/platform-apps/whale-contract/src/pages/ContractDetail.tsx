// 合同详情：基本信息、相对方、版本历史、审批流程记录与状态流转操作

import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  App,
  Button,
  Descriptions,
  Form,
  Input,
  Modal,
  Popconfirm,
  Space,
  Table,
  Tabs,
  Tag,
  Typography,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useNavigate, useParams } from 'react-router-dom';
import {
  contractApi,
  type Contract,
  type ContractFlow,
  type ContractParty,
  type ContractVersion,
} from '../api/contract';
import {
  signApi,
  type Evidence,
  type SignRecord,
  type SignTask,
  type VerifyResult,
} from '../api/esign';
import { useI18n } from '../i18n';
import {
  categoryLabel,
  formatDate,
  formatTime,
  hasPermission,
  partyTypeLabel,
  signTaskStatusColor,
  signTaskStatusLabel,
  statusColor,
  statusLabel,
} from '../utils';

/** 可提交审批的状态 */
const SUBMITTABLE = ['DRAFT', 'REJECTED', 'WITHDRAWN'];

/** 可发起修订的状态 */
const REVISABLE = ['DRAFT', 'REJECTED', 'WITHDRAWN'];

export default function ContractDetail() {
  const { t } = useI18n();
  const { message } = App.useApp();
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [contract, setContract] = useState<Contract | null>(null);
  const [loading, setLoading] = useState(false);
  const [versionForm] = Form.useForm<{ changeNote?: string }>();
  const [versionModalOpen, setVersionModalOpen] = useState(false);
  const [signTasks, setSignTasks] = useState<SignTask[]>([]);
  const [evidence, setEvidence] = useState<Evidence | null>(null);
  const [verifyResult, setVerifyResult] = useState<VerifyResult | null>(null);
  const [verifyOpen, setVerifyOpen] = useState(false);

  const load = useCallback(async () => {
    if (!id) {
      return;
    }
    setLoading(true);
    try {
      const detail = await contractApi.detail(id);
      setContract(detail);
      try {
        setSignTasks(await signApi.tasks(id));
      } catch {
        setSignTasks([]);
      }
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setLoading(false);
    }
  }, [id, message]);

  useEffect(() => {
    void load();
  }, [load]);

  const runAction = async (action: 'submit' | 'withdraw' | 'terminate' | 'archive') => {
    if (!id) {
      return;
    }
    try {
      await contractApi[action](id);
      message.success(t('runtime.actionSuccess'));
      await load();
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const handleCreateVersion = async () => {
    if (!id) {
      return;
    }
    const values = await versionForm.validateFields();
    try {
      await contractApi.createVersion(id, { changeNote: values.changeNote });
      message.success(t('runtime.versionCreated'));
      setVersionModalOpen(false);
      versionForm.resetFields();
      await load();
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const handleStartSign = async () => {
    if (!id) {
      return;
    }
    try {
      await signApi.start(id, { provider: 'LOCAL' });
      message.success(t('runtime.signStarted'));
      await load();
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const handleVerify = async () => {
    if (!id) {
      return;
    }
    try {
      setVerifyResult(await signApi.verify(id));
      setVerifyOpen(true);
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const handleVoid = async () => {
    if (!id) {
      return;
    }
    try {
      await signApi.void(id);
      message.success(t('runtime.contractVoided'));
      await load();
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const handleLoadEvidence = async () => {
    if (!id) {
      return;
    }
    try {
      setEvidence(await signApi.evidence(id));
    } catch (error) {
      message.error((error as Error).message);
      setEvidence(null);
    }
  };

  const versionStatusText = (value: string) =>
    t(
      value === 'EFFECTIVE'
        ? 'enum.versionStatus.effective'
        : value === 'SUPERSEDED'
          ? 'enum.versionStatus.superseded'
          : 'enum.versionStatus.draft',
    );

  const flowStageText = (value: string) =>
    t(value === 'SIGN' ? 'enum.flowStage.sign' : 'enum.flowStage.approve');

  const flowStatusText = (value: string) =>
    t(
      value === 'RUNNING'
        ? 'enum.flowStatus.running'
        : value === 'APPROVED'
          ? 'enum.flowStatus.approved'
          : value === 'REJECTED'
            ? 'enum.flowStatus.rejected'
            : 'enum.flowStatus.withdrawn',
    );

  const partyColumns: ColumnsType<ContractParty> = [
    {
      title: t('common.type'),
      dataIndex: 'partyType',
      width: 90,
      render: (value: string) => partyTypeLabel(value),
    },
    { title: t('common.name'), dataIndex: 'name' },
    {
      title: t('common.creditCode'),
      dataIndex: 'creditCode',
      width: 200,
      render: (value) => value || '-',
    },
    {
      title: t('common.contact'),
      dataIndex: 'contact',
      width: 110,
      render: (value) => value || '-',
    },
    { title: t('common.phone'), dataIndex: 'phone', width: 140, render: (value) => value || '-' },
    {
      title: t('common.signer'),
      dataIndex: 'signerName',
      width: 110,
      render: (value) => value || '-',
    },
  ];

  const versionColumns: ColumnsType<ContractVersion> = [
    {
      title: t('common.version'),
      dataIndex: 'versionNo',
      width: 80,
      render: (value: number) => `v${value}`,
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      width: 110,
      render: (value: string) => (
        <Tag color={value === 'EFFECTIVE' ? 'green' : value === 'SUPERSEDED' ? 'default' : 'blue'}>
          {versionStatusText(value)}
        </Tag>
      ),
    },
    {
      title: t('common.changeNote'),
      dataIndex: 'changeNote',
      render: (value) => value || '-',
    },
    {
      title: t('common.createTime'),
      dataIndex: 'createTime',
      width: 160,
      render: (value) => formatTime(value),
    },
  ];

  const flowColumns: ColumnsType<ContractFlow> = [
    {
      title: t('common.stage'),
      dataIndex: 'stage',
      width: 100,
      render: (value: string) => flowStageText(value),
    },
    {
      title: t('common.processInstanceId'),
      dataIndex: 'processInstanceId',
      width: 200,
      render: (value) => value || '-',
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      width: 100,
      render: (value: string) => (
        <Tag
          color={
            value === 'APPROVED'
              ? 'green'
              : value === 'REJECTED'
                ? 'red'
                : value === 'RUNNING'
                  ? 'processing'
                  : 'default'
          }
        >
          {flowStatusText(value)}
        </Tag>
      ),
    },
    {
      title: t('common.createTime'),
      dataIndex: 'createTime',
      width: 160,
      render: (value) => formatTime(value),
    },
    {
      title: t('common.updateTime'),
      dataIndex: 'updateTime',
      width: 160,
      render: (value) => formatTime(value),
    },
  ];

  const signTaskColumns: ColumnsType<SignTask> = [
    {
      title: t('common.seqNo'),
      dataIndex: 'seqNo',
      width: 70,
      align: 'center',
      render: (value) => value ?? '-',
    },
    {
      title: t('common.signParty'),
      dataIndex: 'signerParty',
      width: 90,
      render: (value) => partyTypeLabel(value),
    },
    {
      title: t('common.signer'),
      dataIndex: 'signerName',
      width: 110,
      render: (value) => value || '-',
    },
    {
      title: t('common.channel'),
      dataIndex: 'provider',
      width: 90,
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
      width: 160,
      render: (value) => formatTime(value),
    },
    {
      title: t('common.signedFileId'),
      dataIndex: 'signedFileId',
      width: 180,
      render: (value) => value || '-',
    },
    {
      title: t('common.refuseReason'),
      dataIndex: 'refuseReason',
      render: (value) => value || '-',
    },
  ];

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
      width: 130,
      render: (value) => value || '-',
    },
    {
      title: t('common.sealId'),
      dataIndex: 'sealId',
      width: 160,
      render: (value) => value || '-',
    },
    {
      title: t('common.algorithm'),
      dataIndex: 'algorithm',
      width: 120,
      render: (value) => value || '-',
    },
    {
      title: t('common.signTime'),
      dataIndex: 'signedAt',
      width: 160,
      render: (value) => formatTime(value),
    },
    {
      title: t('common.signedSha'),
      dataIndex: 'signedSha256',
      width: 220,
      render: (value: string | null) =>
        value ? (
          <Typography.Text copyable style={{ fontFamily: 'monospace' }}>
            {value.slice(0, 16)}…
          </Typography.Text>
        ) : (
          '-'
        ),
    },
    {
      title: t('common.chainHash'),
      dataIndex: 'chainHash',
      width: 180,
      render: (value: string | null) =>
        value ? (
          <Typography.Text copyable style={{ fontFamily: 'monospace' }}>
            {value.slice(0, 16)}…
          </Typography.Text>
        ) : (
          '-'
        ),
    },
    {
      title: t('common.clientIp'),
      dataIndex: 'clientIp',
      width: 130,
      render: (value) => value || '-',
    },
  ];

  if (!contract) {
    return (
      <div style={{ padding: 16 }}>
        <Button onClick={() => navigate('/')}>{t('common.back')}</Button>
        <div style={{ marginTop: 16 }}>{loading ? t('detail.loading') : t('detail.notFound')}</div>
      </div>
    );
  }

  return (
    <div style={{ padding: 16 }}>
      <Space direction="vertical" size={16} style={{ width: '100%' }}>
        <Space wrap>
          <Button onClick={() => navigate('/')}>{t('common.back')}</Button>
          <Typography.Title level={4} style={{ margin: 0 }}>
            {contract.code} · {contract.title}
          </Typography.Title>
          <Tag color={statusColor(contract.status)}>{statusLabel(contract.status)}</Tag>
          <Button size="small" onClick={() => void load()}>
            {t('common.refresh')}
          </Button>
          {SUBMITTABLE.includes(contract.status) && hasPermission('sys:contract:submit') ? (
            <Button type="primary" size="small" onClick={() => void runAction('submit')}>
              {t('common.submitApproval')}
            </Button>
          ) : null}
          {contract.status === 'APPROVING' && hasPermission('sys:contract:withdraw') ? (
            <Popconfirm
              title={t('list.withdrawConfirm')}
              onConfirm={() => void runAction('withdraw')}
            >
              <Button size="small">{t('common.withdraw')}</Button>
            </Popconfirm>
          ) : null}
          {['APPROVED', 'SIGNING', 'SIGNED', 'EFFECTIVE'].includes(contract.status) &&
          hasPermission('sys:contract:terminate') ? (
            <Popconfirm
              title={t('list.terminateConfirm')}
              onConfirm={() => void runAction('terminate')}
            >
              <Button size="small" danger>
                {t('common.terminate')}
              </Button>
            </Popconfirm>
          ) : null}
          {contract.status === 'EFFECTIVE' && hasPermission('sys:contract:archive') ? (
            <Popconfirm
              title={t('list.archiveConfirm')}
              onConfirm={() => void runAction('archive')}
            >
              <Button size="small">{t('common.archive')}</Button>
            </Popconfirm>
          ) : null}
          {REVISABLE.includes(contract.status) && hasPermission('sys:contract:edit') ? (
            <Button size="small" onClick={() => setVersionModalOpen(true)}>
              {t('common.revision')}
            </Button>
          ) : null}
          {['APPROVED', 'SIGNING'].includes(contract.status) &&
          hasPermission('sys:contract:sign:start') ? (
            <Button size="small" type="primary" onClick={() => void handleStartSign()}>
              {t('common.startSign')}
            </Button>
          ) : null}
          {signTasks.some((task) => task.status === 'SIGNED') &&
          hasPermission('sys:contract:evidence:read') ? (
            <Button size="small" onClick={() => void handleVerify()}>
              {t('common.verify')}
            </Button>
          ) : null}
          {['SIGNING', 'SIGNED', 'EFFECTIVE'].includes(contract.status) &&
          hasPermission('sys:contract:sign:void') ? (
            <Popconfirm title={t('detail.voidConfirm')} onConfirm={() => void handleVoid()}>
              <Button size="small" danger>
                {t('common.void')}
              </Button>
            </Popconfirm>
          ) : null}
        </Space>

        {contract.status === 'APPROVING' ? (
          <Alert type="info" showIcon message={t('detail.approvingAlert')} />
        ) : null}

        <Descriptions bordered size="small" column={3}>
          <Descriptions.Item label={t('common.contractCode')}>{contract.code}</Descriptions.Item>
          <Descriptions.Item label={t('common.contractCategory')}>
            {categoryLabel(contract.category)}
          </Descriptions.Item>
          <Descriptions.Item label={t('common.currentVersion')}>
            v{contract.currentVersion}
          </Descriptions.Item>
          <Descriptions.Item label={t('common.amount')}>
            {contract.amount == null
              ? '-'
              : `${contract.currency ?? 'CNY'} ${contract.amount.toLocaleString()}`}
          </Descriptions.Item>
          <Descriptions.Item label={t('common.effectiveDate')}>
            {formatDate(contract.effectiveDate)}
          </Descriptions.Item>
          <Descriptions.Item label={t('common.expireDate')}>
            {formatDate(contract.expireDate)}
            {contract.daysToExpire != null &&
            contract.daysToExpire >= 0 &&
            contract.daysToExpire <= 30 ? (
              <Tag color="orange" style={{ marginLeft: 8 }}>
                {t('common.remainingDays', { count: contract.daysToExpire })}
              </Tag>
            ) : null}
          </Descriptions.Item>
          <Descriptions.Item label={t('common.ownerId')}>
            {contract.ownerId || '-'}
          </Descriptions.Item>
          <Descriptions.Item label={t('common.deptId')}>{contract.deptId || '-'}</Descriptions.Item>
          <Descriptions.Item label={t('common.archiveItemId')}>
            {contract.archiveItemId || '-'}
          </Descriptions.Item>
          <Descriptions.Item label={t('common.relatedBiz')} span={2}>
            {contract.bizType ? `${contract.bizType} / ${contract.bizId ?? '-'}` : '-'}
          </Descriptions.Item>
          <Descriptions.Item label={t('common.createTime')}>
            {formatTime(contract.createTime)}
          </Descriptions.Item>
          <Descriptions.Item label={t('common.remark')} span={3}>
            {contract.remark || '-'}
          </Descriptions.Item>
        </Descriptions>

        <Tabs
          items={[
            {
              key: 'parties',
              label: t('detail.partiesTab', { count: contract.parties?.length ?? 0 }),
              children: (
                <Table
                  rowKey={(record) => record.id ?? `${record.partyType}-${record.name}`}
                  size="small"
                  columns={partyColumns}
                  dataSource={contract.parties ?? []}
                  pagination={false}
                />
              ),
            },
            {
              key: 'versions',
              label: t('detail.versionsTab', { count: contract.versions?.length ?? 0 }),
              children: (
                <Table
                  rowKey="id"
                  size="small"
                  columns={versionColumns}
                  dataSource={contract.versions ?? []}
                  pagination={false}
                />
              ),
            },
            {
              key: 'flows',
              label: t('detail.flowsTab', { count: contract.flows?.length ?? 0 }),
              children: (
                <Table
                  rowKey="id"
                  size="small"
                  columns={flowColumns}
                  dataSource={contract.flows ?? []}
                  pagination={false}
                />
              ),
            },
            {
              key: 'sign',
              label: t('detail.signTasksTab', { count: signTasks.length }),
              children: (
                <Table
                  rowKey="id"
                  size="small"
                  columns={signTaskColumns}
                  dataSource={signTasks}
                  pagination={false}
                />
              ),
            },
            {
              key: 'evidence',
              label: t('common.evidenceChain'),
              children: (
                <Space direction="vertical" size={12} style={{ width: '100%' }}>
                  <Space wrap>
                    <Button size="small" onClick={() => void handleLoadEvidence()}>
                      {t('detail.refreshEvidence')}
                    </Button>
                    {evidence?.chainValid != null ? (
                      <Tag color={evidence.chainValid ? 'green' : 'red'}>
                        {evidence.chainValid ? t('detail.chainOk') : t('detail.chainBroken')}
                      </Tag>
                    ) : null}
                    <Typography.Text type="secondary">
                      {t('detail.evidenceReadonly')}
                    </Typography.Text>
                  </Space>
                  <Table
                    rowKey="id"
                    size="small"
                    columns={recordColumns}
                    dataSource={evidence?.records ?? []}
                    pagination={false}
                  />
                </Space>
              ),
            },
          ]}
          onChange={(key) => {
            if (key === 'evidence') {
              void handleLoadEvidence();
            }
          }}
        />
      </Space>

      <Modal
        title={t('detail.revisionTitle')}
        open={versionModalOpen}
        onCancel={() => setVersionModalOpen(false)}
        onOk={() => void handleCreateVersion()}
        destroyOnClose
      >
        <Form form={versionForm} layout="vertical">
          <Form.Item name="changeNote" label={t('common.changeNote')}>
            <Input.TextArea
              rows={3}
              maxLength={255}
              placeholder={t('detail.revisionPlaceholder')}
            />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={t('common.verifyResult')}
        open={verifyOpen}
        footer={null}
        width={640}
        onCancel={() => setVerifyOpen(false)}
      >
        {verifyResult ? (
          <Space direction="vertical" size={12} style={{ width: '100%' }}>
            <Space wrap>
              <Tag color={verifyResult.hashMatch ? 'green' : 'red'}>
                {t('detail.verifyHash', {
                  value: t(verifyResult.hashMatch ? 'common.yes' : 'common.no'),
                })}
              </Tag>
              <Tag color={verifyResult.chainValid ? 'green' : 'red'}>
                {t('detail.verifyChain', {
                  value: t(verifyResult.chainValid ? 'common.yes' : 'common.no'),
                })}
              </Tag>
              <Tag color={verifyResult.signatureValid ? 'green' : 'red'}>
                {t('detail.verifySignature', {
                  value: t(verifyResult.signatureValid ? 'common.yes' : 'common.no'),
                })}
              </Tag>
              <Tag>{t('common.algorithmValue', { value: verifyResult.algorithm || 'NONE' })}</Tag>
            </Space>
            <Descriptions size="small" column={1} bordered>
              <Descriptions.Item label={t('common.signedFileId')}>
                {verifyResult.signedFileId || '-'}
              </Descriptions.Item>
              <Descriptions.Item label={t('common.expectedSha')}>
                <Typography.Text copyable style={{ wordBreak: 'break-all' }}>
                  {verifyResult.expectedSha256 || '-'}
                </Typography.Text>
              </Descriptions.Item>
              <Descriptions.Item label={t('common.actualSha')}>
                <Typography.Text copyable style={{ wordBreak: 'break-all' }}>
                  {verifyResult.actualSha256 || '-'}
                </Typography.Text>
              </Descriptions.Item>
            </Descriptions>
            {(verifyResult.details ?? []).length > 0 ? (
              <Typography.Text type="secondary">
                {(verifyResult.details ?? []).join(t('common.listSeparator'))}
              </Typography.Text>
            ) : null}
          </Space>
        ) : null}
      </Modal>
    </div>
  );
}
