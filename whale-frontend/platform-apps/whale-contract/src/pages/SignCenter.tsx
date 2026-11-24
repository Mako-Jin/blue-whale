// 签署中心：当前用户待签署任务、本地盖章签署与拒签

import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  App,
  Button,
  Checkbox,
  Descriptions,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Space,
  Switch,
  Table,
  Tag,
  Typography,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { sealApi, signApi, type Seal, type SignExecuteInput, type SignTask } from '../api/esign';
import { useI18n } from '../i18n';
import {
  categoryLabel,
  formatTime,
  hasPermission,
  signTaskStatusColor,
  signTaskStatusLabel,
} from '../utils';

/** 签署表单值 */
interface SignFormValues {
  sealId: number;
  page?: number;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  rotation?: number;
  crossPage?: boolean;
  confirmWillingness?: boolean;
}

export default function SignCenter() {
  const { t } = useI18n();
  const { message, modal } = App.useApp();
  const [form] = Form.useForm<SignFormValues>();
  const [refuseForm] = Form.useForm<{ reason: string }>();
  const [tasks, setTasks] = useState<SignTask[]>([]);
  const [seals, setSeals] = useState<Seal[]>([]);
  const [loading, setLoading] = useState(false);
  const [signTarget, setSignTarget] = useState<SignTask | null>(null);
  const [signOpen, setSignOpen] = useState(false);
  const [refuseTarget, setRefuseTarget] = useState<SignTask | null>(null);
  const [refuseOpen, setRefuseOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setTasks(await signApi.pending());
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setLoading(false);
    }
  }, [message]);

  useEffect(() => {
    void load();
  }, [load]);

  const loadSeals = async () => {
    try {
      const result = await sealApi.page({ current: 1, size: 200, status: 'ENABLED' });
      setSeals(result.records);
    } catch (error) {
      message.error((error as Error).message);
      setSeals([]);
    }
  };

  const openSign = (record: SignTask) => {
    setSignTarget(record);
    form.resetFields();
    form.setFieldsValue({
      page: 1,
      x: 20,
      y: 20,
      width: 120,
      height: 120,
      rotation: 0,
      crossPage: false,
      confirmWillingness: false,
    });
    setSignOpen(true);
    void loadSeals();
  };

  const handleSign = async () => {
    if (!signTarget) {
      return;
    }
    const values = await form.validateFields();
    const payload: SignExecuteInput = {
      sealId: values.sealId,
      page: values.page,
      x: values.x,
      y: values.y,
      width: values.width,
      height: values.height,
      rotation: values.rotation,
      crossPage: values.crossPage,
      confirmWillingness: values.confirmWillingness === true,
    };
    try {
      const result = await signApi.sign(signTarget.id, payload);
      setSignOpen(false);
      setSignTarget(null);
      modal.success({
        title: t('common.signComplete'),
        content: (
          <Descriptions size="small" column={1} bordered>
            <Descriptions.Item label={t('common.evidenceNo')}>{result.evidenceNo}</Descriptions.Item>
            <Descriptions.Item label={t('common.stampedPages')}>
              {result.stampedPages ?? '-'}
            </Descriptions.Item>
            <Descriptions.Item label={t('common.algorithm')}>{result.algorithm}</Descriptions.Item>
            <Descriptions.Item label={t('common.signedSha')}>
              <Typography.Text copyable style={{ wordBreak: 'break-all' }}>
                {result.signedSha256}
              </Typography.Text>
            </Descriptions.Item>
            <Descriptions.Item label={t('common.contractStatus')}>
              {result.contractStatus}
            </Descriptions.Item>
          </Descriptions>
        ),
      });
      await load();
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const openRefuse = (record: SignTask) => {
    setRefuseTarget(record);
    refuseForm.resetFields();
    setRefuseOpen(true);
  };

  const handleRefuse = async () => {
    if (!refuseTarget) {
      return;
    }
    const values = await refuseForm.validateFields();
    try {
      await signApi.refuse(refuseTarget.id, values.reason);
      message.success(t('runtime.refused'));
      setRefuseOpen(false);
      setRefuseTarget(null);
      await load();
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const columns: ColumnsType<SignTask> = [
    {
      title: t('common.contractCode'),
      dataIndex: 'contractCode',
      width: 180,
      render: (value) => value || '-',
    },
    {
      title: t('common.contractTitle'),
      dataIndex: 'contractTitle',
      ellipsis: true,
      render: (value) => value || '-',
    },
    {
      title: t('common.category'),
      dataIndex: 'contractCategory',
      width: 110,
      render: (value: string | null) => categoryLabel(value ?? undefined),
    },
    {
      title: t('common.amount'),
      dataIndex: 'contractAmount',
      width: 130,
      align: 'right',
      render: (value: number | null) => (value == null ? '-' : value.toLocaleString()),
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
      width: 110,
      render: (value) => value || '-',
    },
    {
      title: t('common.channel'),
      dataIndex: 'provider',
      width: 100,
      render: (value: string | null) => value || '-',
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
      title: t('common.createTime'),
      dataIndex: 'createTime',
      width: 160,
      render: (value) => formatTime(value),
    },
    {
      title: t('common.actions'),
      key: 'actions',
      width: 180,
      render: (_, record) =>
        record.signUrl ? (
          <Typography.Link href={record.signUrl} target="_blank" rel="noreferrer">
            {t('common.thirdPartySign')}
          </Typography.Link>
        ) : (
          <Space size={0}>
            {hasPermission('sys:contract:sign:execute') ? (
              <>
                <Button type="link" size="small" onClick={() => openSign(record)}>
                  {t('common.sign')}
                </Button>
                <Button type="link" size="small" danger onClick={() => openRefuse(record)}>
                  {t('common.refuse')}
                </Button>
              </>
            ) : null}
          </Space>
        ),
    },
  ];

  return (
    <div style={{ padding: 16 }}>
      <Space direction="vertical" size={12} style={{ width: '100%' }}>
        <Space wrap>
          <Typography.Title level={4} style={{ margin: 0 }}>
            {t('sign.title')}
          </Typography.Title>
          <Button size="small" onClick={() => void load()}>
            {t('common.refresh')}
          </Button>
        </Space>
        <Alert type="info" showIcon message={t('sign.alert')} />
        <Table
          rowKey="id"
          loading={loading}
          columns={columns}
          dataSource={tasks}
          pagination={{ pageSize: 10, showTotal: (count) => t('common.total', { count }) }}
        />
      </Space>

      <Modal
        title={
          signTarget
            ? t('sign.localTitleFor', { code: signTarget.contractCode ?? '' })
            : t('sign.localTitle')
        }
        open={signOpen}
        width={640}
        onCancel={() => setSignOpen(false)}
        onOk={() => void handleSign()}
        destroyOnClose
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="sealId"
            label={t('common.useSeal')}
            rules={[{ required: true, message: t('runtime.sealRequired') }]}
          >
            <Select
              placeholder={t('sign.sealPlaceholder')}
              options={seals.map((seal) => ({ value: Number(seal.id), label: seal.name }))}
            />
          </Form.Item>
          <Form.Item
            name="crossPage"
            label={t('sign.crossPage')}
            valuePropName="checked"
          >
            <Switch />
          </Form.Item>
          <Space size={12} style={{ width: '100%' }} wrap>
            <Form.Item name="page" label={t('common.pageNo')}>
              <InputNumber min={1} style={{ width: 120 }} />
            </Form.Item>
            <Form.Item name="x" label={t('common.xCoord')}>
              <InputNumber style={{ width: 120 }} />
            </Form.Item>
            <Form.Item name="y" label={t('common.yCoord')}>
              <InputNumber style={{ width: 120 }} />
            </Form.Item>
            <Form.Item name="rotation" label={t('common.rotation')}>
              <InputNumber style={{ width: 120 }} />
            </Form.Item>
          </Space>
          <Space size={12} style={{ width: '100%' }}>
            <Form.Item name="width" label={t('common.width')}>
              <InputNumber min={1} style={{ width: 140 }} />
            </Form.Item>
            <Form.Item name="height" label={t('common.height')}>
              <InputNumber min={1} style={{ width: 140 }} />
            </Form.Item>
          </Space>
          <Form.Item
            name="confirmWillingness"
            valuePropName="checked"
            rules={[
              {
                validator: (_, value) =>
                  value === true
                    ? Promise.resolve()
                    : Promise.reject(new Error(t('runtime.signWillingnessRequired'))),
              },
            ]}
          >
            <Checkbox>{t('sign.willingness')}</Checkbox>
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={
          refuseTarget
            ? t('sign.refuseTitleFor', { code: refuseTarget.contractCode ?? '' })
            : t('sign.refuseTitle')
        }
        open={refuseOpen}
        onCancel={() => setRefuseOpen(false)}
        onOk={() => void handleRefuse()}
        destroyOnClose
      >
        <Form form={refuseForm} layout="vertical">
          <Form.Item
            name="reason"
            label={t('common.refuseReason')}
            rules={[{ required: true, message: t('runtime.refuseReasonRequired') }]}
          >
            <Input.TextArea rows={3} maxLength={255} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
