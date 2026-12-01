// CRM 行动计划（M6）：规则化行动项生成、分页、手工关闭与规则查看
import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Form,
  Input,
  InputNumber,
  List,
  Modal,
  Select,
  Space,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import type { TableProps } from 'antd';
import { hasPermission } from '../../utils/permission';
import {
  closeActionItem,
  generateActionItems,
  listActionRules,
  pageActionItems,
  type ActionItem,
  type ActionRule,
} from '../../api/analytics';
import { useI18n } from '../../i18n';
import { tt } from '../../i18n/t';

/**
 * 读取错误文案。
 *
 * @param error 异常对象
 * @returns 可展示的错误信息
 */
function errorText(error: unknown): string {
  return error instanceof Error ? error.message : tt('common.failed');
}

/** 优先级颜色 */
const PRIORITY_COLOR: Record<string, string> = { P1: 'red', P2: 'orange', P3: 'blue' };

/** 行动计划页 */
export default function ActionPlanPage() {
  const { t } = useI18n();
  const [rows, setRows] = useState<ActionItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState<Record<string, unknown>>({});
  const [page, setPage] = useState({ current: 1, size: 10 });
  const [rules, setRules] = useState<ActionRule[]>([]);
  const [target, setTarget] = useState<ActionItem | null>(null);
  const [form] = Form.useForm();

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const result = await pageActionItems({ ...filters, ...page });
      setRows(result.records);
      setTotal(Number(result.total));
    } catch (error) {
      message.error(errorText(error));
    } finally {
      setLoading(false);
    }
  }, [filters, page]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    listActionRules()
      .then(setRules)
      .catch(() => {
        // 规则加载失败不阻断行动项列表
      });
  }, []);

  const handleGenerate = async () => {
    try {
      const count = await generateActionItems();
      message.success(t('ap.generateDone', { count }));
      void loadData();
    } catch (error) {
      message.error(errorText(error));
    }
  };

  const handleClose = async () => {
    if (!target) {
      return;
    }
    try {
      const values = await form.validateFields();
      await closeActionItem(target.id, values.reason);
      message.success(t('ap.closed'));
      setTarget(null);
      void loadData();
    } catch (error) {
      if (error instanceof Error) {
        message.error(errorText(error));
      }
    }
  };

  const columns: TableProps<ActionItem>['columns'] = [
    { title: t('ap.rule'), dataIndex: 'ruleCode', width: 170 },
    {
      title: t('common.priority'),
      dataIndex: 'priority',
      width: 90,
      render: (value?: string) => <Tag color={PRIORITY_COLOR[value ?? '']}>{value ?? '-'}</Tag>,
    },
    { title: t('ap.heading'), dataIndex: 'title', width: 240, ellipsis: true },
    {
      title: t('common.customer'),
      dataIndex: 'customerName',
      width: 160,
      render: (value?: string, row?: ActionItem) => value || row?.customerId || '-',
    },
    {
      title: t('ap.suggestion'),
      dataIndex: 'suggestion',
      width: 240,
      ellipsis: true,
      render: (value?: string) => value || '-',
    },
    {
      title: t('ap.dueDate'),
      dataIndex: 'dueDate',
      width: 120,
      render: (value?: string) => value || '-',
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      width: 100,
      render: (value?: string) => (
        <Tag color={value === 'OPEN' ? 'processing' : 'default'}>
          {value === 'OPEN' ? t('ap.open') : t('ap.closedStatus')}
        </Tag>
      ),
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 100,
      render: (_, row) => (
        <Space size={0}>
          {row.status === 'OPEN' && hasPermission('sys:crm:action:plan') && (
            <Button
              size="small"
              type="link"
              onClick={() => {
                setTarget(row);
                form.resetFields();
              }}
            >
              {t('ap.close')}
            </Button>
          )}
        </Space>
      ),
    },
  ];

  return (
    <Card
      title={t('ap.title')}
      extra={
        hasPermission('sys:crm:action:plan') && (
          <Space>
            <Button onClick={() => void handleGenerate()}>{t('ap.generate')}</Button>
          </Space>
        )
      }
    >
      <Alert type="info" showIcon style={{ marginBottom: 16 }} message={t('ap.notice')} />
      <Form
        layout="inline"
        style={{ marginBottom: 16, rowGap: 12 }}
        onFinish={(values) => {
          setFilters({
            ruleCode: values.ruleCode || undefined,
            status: values.status || undefined,
            priority: values.priority || undefined,
            customerId: values.customerId ?? null,
          });
          setPage((prev) => ({ ...prev, current: 1 }));
        }}
      >
        <Form.Item name="ruleCode">
          <Select
            placeholder={t('ap.rule')}
            allowClear
            style={{ width: 220 }}
            options={rules.map((rule) => ({
              value: rule.ruleCode,
              label: rule.ruleName || rule.ruleCode,
            }))}
          />
        </Form.Item>
        <Form.Item name="status">
          <Select
            placeholder={t('common.status')}
            allowClear
            style={{ width: 120 }}
            options={[
              { value: 'OPEN', label: t('ap.open') },
              { value: 'CLOSED', label: t('ap.closedStatus') },
            ]}
          />
        </Form.Item>
        <Form.Item name="priority">
          <Select
            placeholder={t('common.priority')}
            allowClear
            style={{ width: 110 }}
            options={[
              { value: 'P1', label: 'P1' },
              { value: 'P2', label: 'P2' },
              { value: 'P3', label: 'P3' },
            ]}
          />
        </Form.Item>
        <Form.Item name="customerId">
          <InputNumber
            min={1}
            precision={0}
            placeholder={t('common.customerId')}
            style={{ width: 130 }}
          />
        </Form.Item>
        <Form.Item>
          <Button type="primary" htmlType="submit">
            {t('common.search')}
          </Button>
        </Form.Item>
      </Form>
      <Table<ActionItem>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={rows}
        scroll={{ x: 1300 }}
        pagination={{
          current: page.current,
          pageSize: page.size,
          total,
          showSizeChanger: true,
          showTotal: (count) => t('common.total', { count }),
          onChange: (current, size) => setPage({ current, size }),
        }}
      />
      <Typography.Text strong style={{ display: 'block', margin: '20px 0 8px' }}>
        {t('ap.ruleList')}
      </Typography.Text>
      <List
        size="small"
        dataSource={rules}
        renderItem={(rule) => (
          <List.Item>
            <Space>
              <Tag color={rule.enabled ? 'success' : 'default'}>
                {rule.enabled ? t('common.enabled') : t('common.disabled')}
              </Tag>
              <Typography.Text strong>{rule.ruleName || rule.ruleCode}</Typography.Text>
              <Typography.Text type="secondary">{rule.ruleType}</Typography.Text>
              <Typography.Text type="secondary">
                {t('ap.threshold', { days: rule.thresholdDays ?? '-' })}
              </Typography.Text>
            </Space>
            <Typography.Text type="secondary">{rule.description || ''}</Typography.Text>
          </List.Item>
        )}
      />

      <Modal
        open={target !== null}
        title={t('ap.closeTitle')}
        okText={t('ap.confirmClose')}
        cancelText={t('common.cancel')}
        onOk={() => void handleClose()}
        onCancel={() => setTarget(null)}
        destroyOnClose
      >
        <Form form={form} layout="vertical" preserve={false}>
          <Form.Item
            name="reason"
            label={t('ap.closeReason')}
            rules={[{ required: true, message: t('ap.requiredReason') }]}
          >
            <Input.TextArea rows={3} maxLength={500} showCount />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
