// 合同台账：投影列表、按客户同步、续约标记、到期提醒
import { useCallback, useEffect, useState } from 'react';
import {
  Button,
  Card,
  Descriptions,
  Drawer,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Space,
  Table,
  Tabs,
  Tag,
  Typography,
  message,
} from 'antd';
import type { TableProps } from 'antd';
import {
  expiringContracts,
  getContract,
  pageContracts,
  markContractRenewal,
  syncContracts,
  type ContractPageQuery,
  type ContractView,
} from '../../api/commerce';
import { hasPermission } from '../../utils/permission';
import {
  CONTRACT_RENEWAL_COLOR,
  CONTRACT_RENEWAL_LABEL_KEYS,
  enumOptions,
  formatDateTime,
  labelOf,
} from '../../utils/dict';
import { useI18n } from '../../i18n';
import { tt } from '../../i18n/t';

/** 筛选条件 */
interface ContractFilterValues {
  keyword?: string;
  customerId?: number | null;
  status?: string;
  renewalStatus?: string;
}

/**
 * 读取错误文案。
 *
 * @param error 异常对象
 * @returns 可展示的错误信息
 */
function errorText(error: unknown): string {
  return error instanceof Error ? error.message : tt('common.failed');
}

/**
 * 格式化金额。
 *
 * @param value 后端金额
 * @returns 千分位金额文本
 */
function formatAmount(value?: number | string | null): string {
  if (value === null || value === undefined || value === '') {
    return '-';
  }
  const num = Number(value);
  return Number.isNaN(num)
    ? String(value)
    : num.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

interface RenewalFormValues {
  renewalStatus: string;
  renewalOwnerId?: number | null;
  renewalRemark?: string;
}

/** 合同台账页 */
export default function ContractPage() {
  const { t } = useI18n();
  const [filterForm] = Form.useForm<ContractFilterValues>();
  const [renewalForm] = Form.useForm<RenewalFormValues>();
  const [rows, setRows] = useState<ContractView[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState<ContractPageQuery>({});
  const [page, setPage] = useState({ current: 1, size: 10 });
  const [detail, setDetail] = useState<ContractView | null>(null);
  const [renewing, setRenewing] = useState<ContractView | null>(null);
  const [syncOpen, setSyncOpen] = useState(false);
  const [syncCustomerId, setSyncCustomerId] = useState<number | null>(null);
  const [syncLoading, setSyncLoading] = useState(false);
  const [expiring, setExpiring] = useState<ContractView[]>([]);
  const [expiringDays, setExpiringDays] = useState(30);
  const [tabKey, setTabKey] = useState('ledger');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const result = await pageContracts({ ...filters, current: page.current, size: page.size });
      setRows(result.records);
      setTotal(Number(result.total));
    } catch (error) {
      message.error(errorText(error));
    } finally {
      setLoading(false);
    }
  }, [filters, page]);

  const loadExpiring = useCallback(async () => {
    try {
      const data = await expiringContracts(expiringDays);
      setExpiring(data);
    } catch (error) {
      message.error(errorText(error));
    }
  }, [expiringDays]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (tabKey === 'expiring') {
      void loadExpiring();
    }
  }, [tabKey, loadExpiring]);

  const handleSearch = (values: ContractFilterValues) => {
    setFilters({
      keyword: values.keyword || undefined,
      customerId: values.customerId ?? null,
      status: values.status || undefined,
      renewalStatus: values.renewalStatus || undefined,
    });
    setPage((prev) => ({ ...prev, current: 1 }));
  };

  const handleReset = () => {
    filterForm.resetFields();
    setFilters({});
    setPage((prev) => ({ ...prev, current: 1 }));
  };

  const handleSync = async () => {
    if (!syncCustomerId) {
      message.error(t('ct.requiredCustomerId'));
      return;
    }
    setSyncLoading(true);
    try {
      const count = await syncContracts(syncCustomerId);
      message.success(t('ct.synced', { count }));
      setSyncOpen(false);
      setSyncCustomerId(null);
      void loadData();
      if (tabKey === 'expiring') {
        void loadExpiring();
      }
    } catch (error) {
      message.error(errorText(error));
    } finally {
      setSyncLoading(false);
    }
  };

  const openRenewal = async (row: ContractView) => {
    try {
      const fresh = await getContract(row.id);
      setRenewing(fresh);
      renewalForm.setFieldsValue({
        renewalStatus: fresh.renewalStatus ?? 'PENDING',
        renewalOwnerId: fresh.renewalOwnerId ?? null,
        renewalRemark: fresh.renewalRemark ?? undefined,
      });
    } catch (error) {
      message.error(errorText(error));
    }
  };

  const handleRenewal = async () => {
    if (!renewing) {
      return;
    }
    try {
      const values = await renewalForm.validateFields();
      await markContractRenewal(renewing.id, values);
      message.success(t('ct.renewalSaved'));
      setRenewing(null);
      void loadData();
      if (tabKey === 'expiring') {
        void loadExpiring();
      }
    } catch (error) {
      if (error instanceof Error) {
        message.error(errorText(error));
      }
    }
  };

  const columns: TableProps<ContractView>['columns'] = [
    {
      title: t('ct.contractNo'),
      dataIndex: 'contractNo',
      width: 170,
      render: (value?: string | null) => value || '-',
    },
    {
      title: t('ct.heading'),
      dataIndex: 'title',
      width: 200,
      ellipsis: true,
      render: (value?: string | null) => value || '-',
    },
    {
      title: t('common.customerId'),
      dataIndex: 'customerId',
      width: 100,
      render: (value?: number | null) => value ?? '-',
    },
    {
      title: t('ct.amount'),
      dataIndex: 'amount',
      width: 140,
      align: 'right',
      render: (value?: number | string | null) => formatAmount(value),
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      width: 110,
      render: (value?: string | null) => value || '-',
    },
    {
      title: t('ct.effectiveDate'),
      dataIndex: 'effectiveDate',
      width: 120,
      render: (value?: string | null) => value || '-',
    },
    {
      title: t('ct.expireDate'),
      dataIndex: 'expireDate',
      width: 120,
      render: (value?: string | null, row?: ContractView) => (
        <Space size={4}>
          {value || '-'}
          {row?.expired ? <Tag color="red">{t('ct.expired')}</Tag> : null}
        </Space>
      ),
    },
    {
      title: t('ct.daysToExpire'),
      dataIndex: 'daysToExpire',
      width: 90,
      align: 'right',
      render: (value?: number | null) =>
        value === null || value === undefined ? '-' : t('ct.days', { n: value }),
    },
    {
      title: t('ct.renewalStatus'),
      dataIndex: 'renewalStatus',
      width: 110,
      render: (value?: string | null) => (
        <Tag color={CONTRACT_RENEWAL_COLOR[value ?? '']}>
          {labelOf(CONTRACT_RENEWAL_LABEL_KEYS, value, t)}
        </Tag>
      ),
    },
    {
      title: t('common.owner'),
      dataIndex: 'ownerId',
      width: 90,
      render: (value?: number | null) => value ?? '-',
    },
    {
      title: t('ct.lastSync'),
      dataIndex: 'lastSyncAt',
      width: 170,
      render: (value?: string | null) => formatDateTime(value),
    },
    {
      title: t('common.actions'),
      key: 'action',
      fixed: 'right',
      width: 150,
      render: (_, row) => (
        <Space size={0}>
          <Button size="small" type="link" onClick={() => setDetail(row)}>
            {t('ct.detail')}
          </Button>
          {hasPermission('sys:crm:contract:renewal') && (
            <Button size="small" type="link" onClick={() => void openRenewal(row)}>
              {t('ct.renewal')}
            </Button>
          )}
        </Space>
      ),
    },
  ];

  return (
    <Card
      title={t('ct.title')}
      extra={
        hasPermission('sys:crm:contract:sync') ? (
          <Button type="primary" onClick={() => setSyncOpen(true)}>
            {t('ct.syncByCustomer')}
          </Button>
        ) : null
      }
    >
      <Tabs
        activeKey={tabKey}
        onChange={setTabKey}
        items={[
          { key: 'ledger', label: t('ct.title') },
          { key: 'expiring', label: t('ct.expiring') },
        ]}
      />
      {tabKey === 'ledger' ? (
        <>
          <Form
            form={filterForm}
            layout="inline"
            onFinish={handleSearch}
            style={{ marginBottom: 16, rowGap: 12 }}
          >
            <Form.Item name="keyword">
              <Input placeholder={t('ct.keywordPlaceholder')} allowClear style={{ width: 190 }} />
            </Form.Item>
            <Form.Item name="customerId">
              <InputNumber
                min={1}
                precision={0}
                placeholder={t('common.customerId')}
                style={{ width: 130 }}
              />
            </Form.Item>
            <Form.Item name="status">
              <Input placeholder={t('ct.contractStatus')} allowClear style={{ width: 130 }} />
            </Form.Item>
            <Form.Item name="renewalStatus">
              <Select
                placeholder={t('ct.renewalStatus')}
                allowClear
                style={{ width: 130 }}
                options={enumOptions(CONTRACT_RENEWAL_LABEL_KEYS, t)}
              />
            </Form.Item>
            <Form.Item>
              <Space>
                <Button type="primary" htmlType="submit">
                  {t('common.search')}
                </Button>
                <Button onClick={handleReset}>{t('common.reset')}</Button>
              </Space>
            </Form.Item>
          </Form>
          <Table<ContractView>
            rowKey="id"
            loading={loading}
            columns={columns}
            dataSource={rows}
            scroll={{ x: 1600 }}
            pagination={{
              current: page.current,
              pageSize: page.size,
              total,
              showSizeChanger: true,
              showTotal: (count) => t('common.total', { count }),
              onChange: (current, size) => setPage({ current, size }),
            }}
          />
        </>
      ) : (
        <>
          <Space style={{ marginBottom: 16 }}>
            <span>{t('ct.expireWindow')}</span>
            <Select
              value={expiringDays}
              style={{ width: 120 }}
              options={[7, 30, 60, 90].map((n) => ({ value: n, label: t('ct.days', { n }) }))}
              onChange={setExpiringDays}
            />
            <Button onClick={() => void loadExpiring()}>{t('common.refresh')}</Button>
          </Space>
          <Table<ContractView>
            rowKey="id"
            columns={columns}
            dataSource={expiring}
            scroll={{ x: 1600 }}
            pagination={{ pageSize: 10, showTotal: (count) => t('common.total', { count }) }}
          />
        </>
      )}

      <Typography.Text type="secondary" style={{ display: 'block', marginTop: 12 }}>
        {t('ct.footnote')}
      </Typography.Text>

      <Modal
        open={syncOpen}
        title={t('ct.syncTitle')}
        okText={t('ct.syncOk')}
        cancelText={t('common.cancel')}
        confirmLoading={syncLoading}
        onOk={() => void handleSync()}
        onCancel={() => setSyncOpen(false)}
      >
        <Space direction="vertical" style={{ width: '100%' }}>
          <InputNumber
            min={1}
            precision={0}
            value={syncCustomerId}
            onChange={(value) => setSyncCustomerId(value ?? null)}
            placeholder={t('common.customerId')}
            style={{ width: '100%' }}
          />
          <Typography.Text type="secondary">{t('ct.syncHint')}</Typography.Text>
        </Space>
      </Modal>

      <Modal
        open={Boolean(renewing)}
        title={
          renewing
            ? t('ct.renewalTitle', { name: renewing.contractNo ?? renewing.title ?? '' })
            : t('ct.renewalPlain')
        }
        okText={t('common.save')}
        cancelText={t('common.cancel')}
        onOk={() => void handleRenewal()}
        onCancel={() => setRenewing(null)}
      >
        <Form form={renewalForm} layout="vertical">
          <Form.Item
            name="renewalStatus"
            label={t('ct.renewalStatus')}
            rules={[{ required: true, message: t('ct.requiredRenewal') }]}
          >
            <Select options={enumOptions(CONTRACT_RENEWAL_LABEL_KEYS, t)} />
          </Form.Item>
          <Form.Item name="renewalOwnerId" label={t('ct.renewalOwner')}>
            <InputNumber min={1} precision={0} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="renewalRemark" label={t('ct.renewalRemark')}>
            <Input.TextArea rows={3} maxLength={500} showCount />
          </Form.Item>
        </Form>
      </Modal>

      <Drawer
        open={Boolean(detail)}
        title={
          detail
            ? t('ct.detailTitle', { name: detail.contractNo ?? detail.title ?? '' })
            : t('ct.detailPlain')
        }
        width={720}
        onClose={() => setDetail(null)}
      >
        {detail && (
          <Descriptions bordered size="small" column={2}>
            <Descriptions.Item label={t('ct.contractNo')}>
              {detail.contractNo || '-'}
            </Descriptions.Item>
            <Descriptions.Item label={t('ct.contractServiceId')}>
              {detail.contractId}
            </Descriptions.Item>
            <Descriptions.Item label={t('ct.heading')} span={2}>
              {detail.title || '-'}
            </Descriptions.Item>
            <Descriptions.Item label={t('common.customerId')}>
              {detail.customerId}
            </Descriptions.Item>
            <Descriptions.Item label={t('ct.category')}>{detail.category || '-'}</Descriptions.Item>
            <Descriptions.Item label={t('ct.amount')}>
              {formatAmount(detail.amount)}
            </Descriptions.Item>
            <Descriptions.Item label={t('ct.currency')}>{detail.currency || '-'}</Descriptions.Item>
            <Descriptions.Item label={t('ct.contractStatus')}>
              {detail.status || '-'}
            </Descriptions.Item>
            <Descriptions.Item label={t('ct.renewalStatus')}>
              <Tag color={CONTRACT_RENEWAL_COLOR[detail.renewalStatus ?? '']}>
                {labelOf(CONTRACT_RENEWAL_LABEL_KEYS, detail.renewalStatus, t)}
              </Tag>
            </Descriptions.Item>
            <Descriptions.Item label={t('ct.effectiveDate')}>
              {detail.effectiveDate || '-'}
            </Descriptions.Item>
            <Descriptions.Item label={t('ct.expireDate')}>
              {detail.expireDate || '-'}
            </Descriptions.Item>
            <Descriptions.Item label={t('ct.daysToExpire')}>
              {detail.daysToExpire === null || detail.daysToExpire === undefined
                ? '-'
                : t('ct.days', { n: detail.daysToExpire })}
            </Descriptions.Item>
            <Descriptions.Item label={t('ct.lastSync')}>
              {formatDateTime(detail.lastSyncAt)}
            </Descriptions.Item>
            <Descriptions.Item label={t('ct.renewalOwner')}>
              {detail.renewalOwnerId ?? '-'}
            </Descriptions.Item>
            <Descriptions.Item label={t('ct.renewalTime')}>
              {formatDateTime(detail.renewalAt)}
            </Descriptions.Item>
            <Descriptions.Item label={t('ct.renewalRemark')} span={2}>
              {detail.renewalRemark || '-'}
            </Descriptions.Item>
            <Descriptions.Item label={t('common.remark')} span={2}>
              {detail.remark || '-'}
            </Descriptions.Item>
          </Descriptions>
        )}
      </Drawer>
    </Card>
  );
}
