// 审批代理设置：本人可将指定流程在时段内委托给代理人
//
// 委托人与租户由后端强制取当前登录用户；前端只维护流程编码、代理人、时段与启用状态。

import { useCallback, useEffect, useState } from 'react';
import {
  Button,
  Card,
  DatePicker,
  Form,
  Input,
  Modal,
  Popconfirm,
  Space,
  Switch,
  Table,
  Tag,
  message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import dayjs, { type Dayjs } from 'dayjs';
import {
  createDelegateRule,
  deleteDelegateRule,
  pageDelegateRules,
  updateDelegateRule,
} from '../../api/approval';
import type { ApprovalDelegateRule, ApprovalDelegateRuleInput } from '../../api/approval';
import { useI18n } from '../../i18n';
import { tt } from '../../i18n/t';

/** 表单字段 */
interface DelegateFormValues {
  definitionCode: string;
  toAccount: string;
  period: [Dayjs, Dayjs];
  enabled: boolean;
  remark?: string;
}

/** 时间展示 */
function formatTime(value?: string): string {
  return value ? value.replace('T', ' ').slice(0, 19) : '-';
}

export default function ApprovalDelegate() {
  const { t } = useI18n();
  const [records, setRecords] = useState<ApprovalDelegateRule[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [size, setSize] = useState(10);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ApprovalDelegateRule | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [form] = Form.useForm<DelegateFormValues>();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await pageDelegateRules(current, size);
      setRecords(result.records);
      setTotal(result.total);
    } catch (err) {
      message.error(err instanceof Error ? err.message : tt('approval.delegate.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [current, size]);

  useEffect(() => {
    void load();
  }, [load]);

  /** 打开新建/编辑弹窗 */
  const openModal = (rule?: ApprovalDelegateRule) => {
    setEditing(rule ?? null);
    form.resetFields();
    if (rule) {
      form.setFieldsValue({
        definitionCode: rule.definitionCode,
        toAccount: rule.toAccount,
        period: [dayjs(rule.startTime), dayjs(rule.endTime)],
        enabled: rule.enabled === 1,
        remark: rule.remark,
      });
    } else {
      form.setFieldsValue({ enabled: true });
    }
    setModalOpen(true);
  };

  /** 提交表单 */
  const submit = async () => {
    const values = await form.validateFields();
    const input: ApprovalDelegateRuleInput = {
      definitionCode: values.definitionCode.trim(),
      toAccount: values.toAccount.trim(),
      startTime: values.period[0].format('YYYY-MM-DDTHH:mm:ss'),
      endTime: values.period[1].format('YYYY-MM-DDTHH:mm:ss'),
      enabled: values.enabled,
      remark: values.remark?.trim() || undefined,
    };
    setSubmitting(true);
    try {
      if (editing) {
        await updateDelegateRule(editing.id, input);
        message.success(tt('approval.delegate.updated'));
      } else {
        await createDelegateRule(input);
        message.success(tt('approval.delegate.created'));
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      message.error(err instanceof Error ? err.message : tt('approval.delegate.saveFailed'));
    } finally {
      setSubmitting(false);
    }
  };

  /** 删除规则 */
  const remove = async (id: number) => {
    try {
      await deleteDelegateRule(id);
      message.success(tt('approval.delegate.deleted'));
      await load();
    } catch (err) {
      message.error(err instanceof Error ? err.message : tt('approval.delegate.deleteFailed'));
    }
  };

  const columns: ColumnsType<ApprovalDelegateRule> = [
    {
      title: t('approval.delegate.definitionCode'),
      dataIndex: 'definitionCode',
      width: 170,
    },
    {
      title: t('approval.delegate.toAccount'),
      dataIndex: 'toAccount',
      width: 140,
    },
    {
      title: t('approval.delegate.period'),
      key: 'period',
      render: (_, row) => `${formatTime(row.startTime)} ~ ${formatTime(row.endTime)}`,
    },
    {
      title: t('common.status'),
      dataIndex: 'enabled',
      width: 90,
      render: (value: number | undefined) =>
        value === 1 ? (
          <Tag color="success">{t('common.enabled')}</Tag>
        ) : (
          <Tag>{t('common.disabled')}</Tag>
        ),
    },
    {
      title: t('common.remark'),
      dataIndex: 'remark',
      ellipsis: true,
      render: (value: string | undefined) => value || '-',
    },
    {
      title: t('common.actions'),
      key: 'actions',
      width: 140,
      render: (_, row) => (
        <Space>
          <Button type="link" onClick={() => openModal(row)}>
            {t('common.edit')}
          </Button>
          <Popconfirm
            title={t('approval.delegate.confirmDelete')}
            onConfirm={() => void remove(row.id)}
          >
            <Button type="link" danger>
              {t('common.delete')}
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <Card
      title={t('approval.delegate.title')}
      extra={
        <Space>
          <Button onClick={() => void load()}>{t('common.refresh')}</Button>
          <Button type="primary" onClick={() => openModal()}>
            {t('approval.delegate.create')}
          </Button>
        </Space>
      }
    >
      <Table<ApprovalDelegateRule>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={records}
        scroll={{ x: 'max-content' }}
        pagination={{
          current,
          pageSize: size,
          total,
          showSizeChanger: true,
          showTotal: (count) => t('common.total', { count }),
          onChange: (page, pageSize) => {
            setCurrent(page);
            setSize(pageSize);
          },
        }}
      />

      <Modal
        title={editing ? t('approval.delegate.edit') : t('approval.delegate.create')}
        width="min(520px, 92vw)"
        open={modalOpen}
        confirmLoading={submitting}
        onOk={() => void submit()}
        onCancel={() => setModalOpen(false)}
        destroyOnClose
      >
        <Form form={form} layout="vertical">
          <Form.Item
            label={t('approval.delegate.definitionCode')}
            name="definitionCode"
            rules={[{ required: true, message: t('approval.delegate.definitionCodeRequired') }]}
          >
            <Input maxLength={64} placeholder={t('approval.delegate.definitionCodePlaceholder')} />
          </Form.Item>
          <Form.Item
            label={t('approval.delegate.toAccountLabel')}
            name="toAccount"
            rules={[{ required: true, message: t('approval.delegate.toAccountRequired') }]}
          >
            <Input maxLength={64} placeholder={t('approval.delegate.toAccountPlaceholder')} />
          </Form.Item>
          <Form.Item
            label={t('approval.delegate.periodLabel')}
            name="period"
            rules={[{ required: true, message: t('approval.delegate.periodRequired') }]}
          >
            <DatePicker.RangePicker showTime style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item label={t('common.enabled')} name="enabled" valuePropName="checked">
            <Switch />
          </Form.Item>
          <Form.Item label={t('common.remark')} name="remark">
            <Input.TextArea rows={2} maxLength={200} />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
