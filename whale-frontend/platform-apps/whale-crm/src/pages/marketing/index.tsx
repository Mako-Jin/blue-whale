// CRM 营销管理（M5）：活动 / 培育任务 / 批量触达 / 渠道伙伴与报单
//
// 菜单 437–440 分别对应四个路由，本页按 tab 渲染对应面板。
// 触达走 whale-message；同一活动同一联系人在同一渠道只发一次（后端幂等拦截，前端展示跳过数）。
import { useCallback, useEffect, useState } from 'react';
import {
  Button,
  Card,
  Descriptions,
  Form,
  Input,
  InputNumber,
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
  changeCampaignStatus,
  changeNurtureStatus,
  createCampaign,
  createNurture,
  createPartner,
  createPartnerReport,
  createSend,
  executeSend,
  lockAudience,
  pageCampaigns,
  pageNurture,
  pagePartnerReports,
  pagePartners,
  pageSends,
  previewAudience,
  resolvePartnerReport,
  updateCampaignRoi,
  type AudienceCriteria,
  type AudiencePreviewView,
  type CampaignView,
  type MarketingSendView,
  type NurtureTaskView,
  type PartnerReportView,
  type PartnerView,
} from '../../api/marketing';
import { enumOptions, formatDateTime, labelOf } from '../../utils/dict';
import { useI18n } from '../../i18n';
import { tt } from '../../i18n/t';
import type { MessageKey } from '../../i18n/messages';

/** 活动类型文案 */
const CAMPAIGN_TYPE_LABEL_KEYS: Record<string, MessageKey> = {
  EXHIBITION: 'mkt.campaignType.EXHIBITION',
  LIVE: 'mkt.campaignType.LIVE',
  PROMOTION: 'mkt.campaignType.PROMOTION',
  OTHER: 'mkt.other',
};

/** 活动状态文案 */
const CAMPAIGN_STATUS_LABEL_KEYS: Record<string, MessageKey> = {
  DRAFT: 'mkt.status.DRAFT',
  RUNNING: 'mkt.status.RUNNING',
  ENDED: 'mkt.status.ENDED',
  CANCELLED: 'mkt.status.CANCELLED',
};

/** 活动状态标签色 */
const CAMPAIGN_STATUS_COLOR: Record<string, string> = {
  DRAFT: 'default',
  RUNNING: 'processing',
  ENDED: 'success',
  CANCELLED: 'red',
};

/** 触达状态文案 */
const SEND_STATUS_LABEL_KEYS: Record<string, MessageKey> = {
  DRAFT: 'mkt.status.DRAFT',
  EXECUTING: 'mkt.status.EXECUTING',
  COMPLETED: 'mkt.status.COMPLETED',
  FAILED: 'mkt.status.FAILED',
};

/** 触达状态标签色 */
const SEND_STATUS_COLOR: Record<string, string> = {
  DRAFT: 'default',
  EXECUTING: 'processing',
  COMPLETED: 'success',
  FAILED: 'red',
};

/** 培育任务状态文案 */
const NURTURE_STATUS_LABEL_KEYS: Record<string, MessageKey> = {
  OPEN: 'mkt.status.OPEN',
  DONE: 'mkt.status.COMPLETED',
  CANCELLED: 'mkt.status.CANCELLED',
};

/** 培育任务状态标签色 */
const NURTURE_STATUS_COLOR: Record<string, string> = {
  OPEN: 'processing',
  DONE: 'success',
  CANCELLED: 'default',
};

/** 渠道报单状态文案 */
const REPORT_STATUS_LABEL_KEYS: Record<string, MessageKey> = {
  PENDING: 'mkt.status.PENDING',
  APPROVED: 'mkt.status.APPROVED',
  REJECTED: 'mkt.status.REJECTED',
  CONFLICT: 'mkt.status.CONFLICT',
};

/** 渠道报单状态标签色 */
const REPORT_STATUS_COLOR: Record<string, string> = {
  PENDING: 'processing',
  APPROVED: 'success',
  REJECTED: 'default',
  CONFLICT: 'red',
};

/** 触达 / 培育渠道文案 */
const CHANNEL_LABEL_KEYS: Record<string, MessageKey> = {
  EMAIL: 'mkt.channel.EMAIL',
  SMS: 'mkt.channel.SMS',
  INBOX: 'mkt.channel.INBOX',
};

/** 渠道伙伴类型文案 */
const PARTNER_TYPE_LABEL_KEYS: Record<string, MessageKey> = {
  AGENT: 'mkt.partner.type.AGENT',
  DEALER: 'mkt.partner.type.DEALER',
  OTHER: 'mkt.other',
};

/** 渠道伙伴状态文案 */
const PARTNER_STATUS_LABEL_KEYS: Record<string, MessageKey> = {
  ENABLED: 'common.enabled',
  DISABLED: 'common.disabled',
};

/**
 * 读取错误文案。
 *
 * @param error 异常对象
 * @returns 可展示的错误信息
 */
function errorText(error: unknown): string {
  return error instanceof Error ? error.message : tt('common.failed');
}

/** 营销 tab */
export type MarketingTab = 'campaign' | 'nurture' | 'send' | 'partner';

interface PanelProps {
  tab: MarketingTab;
}

/** 活动面板 */
function CampaignPanel() {
  const [rows, setRows] = useState<CampaignView[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState<Record<string, unknown>>({});
  const [page, setPage] = useState({ current: 1, size: 10 });
  const [formOpen, setFormOpen] = useState(false);
  const [roiTarget, setRoiTarget] = useState<CampaignView | null>(null);
  const [audienceTarget, setAudienceTarget] = useState<CampaignView | null>(null);
  const [preview, setPreview] = useState<AudiencePreviewView | null>(null);
  const [form] = Form.useForm();
  const [roiForm] = Form.useForm();
  const [audienceForm] = Form.useForm();
  const { t } = useI18n();

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const result = await pageCampaigns({ ...filters, ...page });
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

  const changeStatus = async (row: CampaignView, status: string) => {
    try {
      await changeCampaignStatus(row.id, status);
      message.success(t('mkt.campaign.statusUpdated'));
      void loadData();
    } catch (error) {
      message.error(errorText(error));
    }
  };

  const handleCreate = async () => {
    try {
      const values = await form.validateFields();
      await createCampaign(values);
      message.success(t('mkt.campaign.created'));
      setFormOpen(false);
      void loadData();
    } catch (error) {
      if (error instanceof Error) {
        message.error(errorText(error));
      }
    }
  };

  const handleRoi = async () => {
    if (!roiTarget) {
      return;
    }
    try {
      const values = await roiForm.validateFields();
      await updateCampaignRoi(roiTarget.id, values);
      message.success(t('mkt.campaign.roiFilled'));
      setRoiTarget(null);
      void loadData();
    } catch (error) {
      if (error instanceof Error) {
        message.error(errorText(error));
      }
    }
  };

  const handlePreview = async () => {
    if (!audienceTarget) {
      return;
    }
    try {
      const values = await audienceForm.validateFields();
      const criteria: AudienceCriteria = {
        industries: values.industries ? [values.industries] : undefined,
        levels: values.levels ? [values.levels] : undefined,
        sources: values.sources ? [values.sources] : undefined,
        lastFollowUpDays: values.lastFollowUpDays ?? null,
        ownerId: values.ownerId ?? null,
      };
      const result = await previewAudience(audienceTarget.id, criteria);
      setPreview(result);
    } catch (error) {
      if (error instanceof Error) {
        message.error(errorText(error));
      }
    }
  };

  const handleLock = async () => {
    if (!audienceTarget) {
      return;
    }
    try {
      const values = await audienceForm.validateFields();
      await lockAudience(audienceTarget.id, {
        industries: values.industries ? [values.industries] : undefined,
        levels: values.levels ? [values.levels] : undefined,
        sources: values.sources ? [values.sources] : undefined,
        lastFollowUpDays: values.lastFollowUpDays ?? null,
        ownerId: values.ownerId ?? null,
      });
      message.success(t('mkt.campaign.audienceLocked'));
      setAudienceTarget(null);
      setPreview(null);
      void loadData();
    } catch (error) {
      if (error instanceof Error) {
        message.error(errorText(error));
      }
    }
  };

  const columns: TableProps<CampaignView>['columns'] = [
    { title: t('mkt.campaign.code'), dataIndex: 'campaignCode', width: 180 },
    { title: t('mkt.campaign.name'), dataIndex: 'campaignName', width: 200, ellipsis: true },
    {
      title: t('common.type'),
      dataIndex: 'campaignType',
      width: 100,
      render: (value?: string) => labelOf(CAMPAIGN_TYPE_LABEL_KEYS, value, t),
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      width: 110,
      render: (value?: string) => (
        <Tag color={CAMPAIGN_STATUS_COLOR[value ?? '']}>
          {labelOf(CAMPAIGN_STATUS_LABEL_KEYS, value, t)}
        </Tag>
      ),
    },
    {
      title: t('mkt.campaign.budget'),
      dataIndex: 'budget',
      width: 120,
      render: (value?: number) => (value == null ? '-' : value),
    },
    {
      title: t('mkt.campaign.actualCost'),
      dataIndex: 'actualCost',
      width: 120,
      render: (value?: number) => (value == null ? '-' : value),
    },
    {
      title: t('mkt.campaign.audienceCount'),
      dataIndex: 'audienceCount',
      width: 90,
      render: (value?: number) => value ?? '-',
    },
    {
      title: t('mkt.campaign.attributedWonAmount'),
      dataIndex: 'attributedWonAmount',
      width: 130,
      render: (value?: number) => value ?? '-',
    },
    {
      title: 'ROI',
      dataIndex: 'roi',
      width: 100,
      render: (value?: number) => (value == null ? '-' : value),
    },
    {
      title: t('common.actions'),
      key: 'action',
      fixed: 'right',
      width: 300,
      render: (_, row) => (
        <Space size={0} wrap>
          {row.status === 'DRAFT' && hasPermission('sys:crm:campaign:status') && (
            <Button size="small" type="link" onClick={() => void changeStatus(row, 'RUNNING')}>
              {t('mkt.campaign.start')}
            </Button>
          )}
          {row.status === 'RUNNING' && hasPermission('sys:crm:campaign:status') && (
            <Button size="small" type="link" onClick={() => void changeStatus(row, 'ENDED')}>
              {t('mkt.campaign.end')}
            </Button>
          )}
          {(row.status === 'DRAFT' || row.status === 'RUNNING') &&
            hasPermission('sys:crm:campaign:status') && (
              <Button
                size="small"
                type="link"
                danger
                onClick={() => void changeStatus(row, 'CANCELLED')}
              >
                {t('common.cancel')}
              </Button>
            )}
          {hasPermission('sys:crm:campaign:audience') && (
            <Button
              size="small"
              type="link"
              onClick={() => {
                setAudienceTarget(row);
                setPreview(null);
                audienceForm.resetFields();
              }}
            >
              {t('mkt.campaign.audience')}
            </Button>
          )}
          {hasPermission('sys:crm:campaign:manage') && (
            <Button
              size="small"
              type="link"
              onClick={() => {
                setRoiTarget(row);
                roiForm.setFieldsValue({
                  actualCost: row.actualCost ?? undefined,
                  attributedWonAmount: row.attributedWonAmount ?? undefined,
                  attributedLeadCount: row.attributedLeadCount ?? undefined,
                });
              }}
            >
              {t('mkt.campaign.roiBackfill')}
            </Button>
          )}
        </Space>
      ),
    },
  ];

  return (
    <Card
      title={t('mkt.title')}
      extra={
        hasPermission('sys:crm:campaign:manage') && (
          <Button
            type="primary"
            onClick={() => {
              form.resetFields();
              setFormOpen(true);
            }}
          >
            {t('mkt.campaign.new')}
          </Button>
        )
      }
    >
      <Form
        layout="inline"
        style={{ marginBottom: 16, rowGap: 12 }}
        onFinish={(values) => {
          setFilters({
            keyword: values.keyword || undefined,
            status: values.status || undefined,
            campaignType: values.campaignType || undefined,
          });
          setPage((prev) => ({ ...prev, current: 1 }));
        }}
      >
        <Form.Item name="keyword">
          <Input
            placeholder={t('mkt.campaign.keywordPlaceholder')}
            allowClear
            style={{ width: 220 }}
          />
        </Form.Item>
        <Form.Item name="status">
          <Select
            placeholder={t('common.status')}
            allowClear
            style={{ width: 130 }}
            options={enumOptions(CAMPAIGN_STATUS_LABEL_KEYS, t)}
          />
        </Form.Item>
        <Form.Item name="campaignType">
          <Select
            placeholder={t('common.type')}
            allowClear
            style={{ width: 120 }}
            options={enumOptions(CAMPAIGN_TYPE_LABEL_KEYS, t)}
          />
        </Form.Item>
        <Form.Item>
          <Button type="primary" htmlType="submit">
            {t('common.search')}
          </Button>
        </Form.Item>
      </Form>
      <Table<CampaignView>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={rows}
        scroll={{ x: 1500 }}
        pagination={{
          current: page.current,
          pageSize: page.size,
          total,
          showSizeChanger: true,
          showTotal: (count) => t('common.total', { count }),
          onChange: (current, size) => setPage({ current, size }),
        }}
      />
      <Typography.Text type="secondary" style={{ display: 'block', marginTop: 12 }}>
        {t('mkt.campaign.footnote')}
      </Typography.Text>

      <Modal
        open={formOpen}
        title={t('mkt.campaign.createTitle')}
        okText={t('mkt.create')}
        cancelText={t('common.cancel')}
        onOk={() => void handleCreate()}
        onCancel={() => setFormOpen(false)}
        destroyOnClose
      >
        <Form form={form} layout="vertical" preserve={false}>
          <Form.Item
            name="campaignName"
            label={t('mkt.campaign.name')}
            rules={[{ required: true, message: t('mkt.campaign.requireName') }]}
          >
            <Input maxLength={200} showCount />
          </Form.Item>
          <Space size={12} style={{ display: 'flex' }}>
            <Form.Item
              name="campaignType"
              label={t('mkt.campaign.typeLabel')}
              rules={[{ required: true, message: t('mkt.campaign.requireType') }]}
              style={{ flex: 1 }}
            >
              <Select options={enumOptions(CAMPAIGN_TYPE_LABEL_KEYS, t)} />
            </Form.Item>
            <Form.Item name="channel" label={t('mkt.channel')} style={{ flex: 1 }}>
              <Select allowClear options={enumOptions(CHANNEL_LABEL_KEYS, t)} />
            </Form.Item>
          </Space>
          <Space size={12} style={{ display: 'flex' }}>
            <Form.Item name="budget" label={t('mkt.campaign.budget')} style={{ flex: 1 }}>
              <InputNumber min={0} precision={2} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="ownerId" label={t('common.employeeId')} style={{ flex: 1 }}>
              <InputNumber min={1} precision={0} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="deptId" label={t('common.deptId')} style={{ flex: 1 }}>
              <InputNumber min={1} precision={0} style={{ width: '100%' }} />
            </Form.Item>
          </Space>
          <Space size={12} style={{ display: 'flex' }}>
            <Form.Item name="plannedStart" label={t('common.startDate')} style={{ flex: 1 }}>
              <Input placeholder="yyyy-MM-dd" />
            </Form.Item>
            <Form.Item name="plannedEnd" label={t('common.endDate')} style={{ flex: 1 }}>
              <Input placeholder="yyyy-MM-dd" />
            </Form.Item>
          </Space>
        </Form>
      </Modal>

      <Modal
        open={roiTarget !== null}
        title={t('mkt.campaign.roiTitle')}
        okText={t('common.save')}
        cancelText={t('common.cancel')}
        onOk={() => void handleRoi()}
        onCancel={() => setRoiTarget(null)}
        destroyOnClose
      >
        <Form form={roiForm} layout="vertical" preserve={false}>
          <Form.Item name="actualCost" label={t('mkt.campaign.actualCost')}>
            <InputNumber min={0} precision={2} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="attributedWonAmount" label={t('mkt.campaign.attributedWonAmountLabel')}>
            <InputNumber min={0} precision={2} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="attributedLeadCount" label={t('mkt.campaign.attributedLeadCount')}>
            <InputNumber min={0} precision={0} style={{ width: '100%' }} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        open={audienceTarget !== null}
        title={t('mkt.campaign.audienceTitle')}
        width={760}
        okText={t('mkt.campaign.lockSnapshot')}
        cancelText={t('common.close')}
        onOk={() => void handleLock()}
        onCancel={() => {
          setAudienceTarget(null);
          setPreview(null);
        }}
        destroyOnClose
      >
        <Form form={audienceForm} layout="vertical" preserve={false}>
          <Space size={12} style={{ display: 'flex' }}>
            <Form.Item name="industries" label={t('mkt.industry')} style={{ flex: 1 }}>
              <Input allowClear />
            </Form.Item>
            <Form.Item name="levels" label={t('mkt.customerLevel')} style={{ flex: 1 }}>
              <Input placeholder="A/B/C/D" allowClear />
            </Form.Item>
            <Form.Item name="sources" label={t('mkt.source')} style={{ flex: 1 }}>
              <Input allowClear />
            </Form.Item>
          </Space>
          <Space size={12} style={{ display: 'flex' }}>
            <Form.Item
              name="lastFollowUpDays"
              label={t('mkt.campaign.lastFollowUpDays')}
              style={{ flex: 1 }}
            >
              <InputNumber min={0} precision={0} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="ownerId" label={t('common.employeeId')} style={{ flex: 1 }}>
              <InputNumber min={1} precision={0} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item label=" " style={{ flex: 1 }}>
              <Button onClick={() => void handlePreview()}>{t('mkt.campaign.previewCount')}</Button>
            </Form.Item>
          </Space>
        </Form>
        {preview && (
          <>
            <Descriptions bordered size="small" column={1} style={{ marginBottom: 12 }}>
              <Descriptions.Item label={t('mkt.campaign.hitCount')}>
                {preview.count}
              </Descriptions.Item>
            </Descriptions>
            <Table
              size="small"
              rowKey="customerId"
              dataSource={preview.samples}
              pagination={false}
              columns={[
                { title: t('common.customer'), dataIndex: 'customerName' },
                { title: t('mkt.level'), dataIndex: 'level', width: 80 },
                { title: t('mkt.industry'), dataIndex: 'industry', width: 130 },
                { title: t('mkt.source'), dataIndex: 'source', width: 130 },
              ]}
            />
          </>
        )}
      </Modal>
    </Card>
  );
}

/** 培育任务面板 */
function NurturePanel() {
  const [rows, setRows] = useState<NurtureTaskView[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState<Record<string, unknown>>({});
  const [page, setPage] = useState({ current: 1, size: 10 });
  const [formOpen, setFormOpen] = useState(false);
  const [form] = Form.useForm();
  const { t } = useI18n();

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const result = await pageNurture({ ...filters, ...page });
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

  const changeStatus = async (row: NurtureTaskView, status: string) => {
    try {
      await changeNurtureStatus(row.id, status);
      message.success(t('mkt.nurture.statusUpdated'));
      void loadData();
    } catch (error) {
      message.error(errorText(error));
    }
  };

  const handleCreate = async () => {
    try {
      const values = await form.validateFields();
      await createNurture(values);
      message.success(t('mkt.nurture.created'));
      setFormOpen(false);
      void loadData();
    } catch (error) {
      if (error instanceof Error) {
        message.error(errorText(error));
      }
    }
  };

  const columns: TableProps<NurtureTaskView>['columns'] = [
    { title: t('mkt.nurture.taskNo'), dataIndex: 'taskNo', width: 190 },
    {
      title: t('common.customer'),
      dataIndex: 'customerName',
      width: 180,
      render: (value?: string, row?: NurtureTaskView) => value || row?.customerId || '-',
    },
    {
      title: t('mkt.channel'),
      dataIndex: 'channel',
      width: 100,
      render: (value?: string) => labelOf(CHANNEL_LABEL_KEYS, value, t),
    },
    {
      title: t('mkt.nurture.planDate'),
      dataIndex: 'planDate',
      width: 120,
      render: (value?: string) => value ?? '-',
    },
    {
      title: t('mkt.nurture.assignee'),
      dataIndex: 'assigneeName',
      width: 120,
      render: (value?: string) => value || '-',
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      width: 110,
      render: (value?: string) => (
        <Tag color={NURTURE_STATUS_COLOR[value ?? '']}>
          {labelOf(NURTURE_STATUS_LABEL_KEYS, value, t)}
        </Tag>
      ),
    },
    { title: t('common.remark'), dataIndex: 'note', ellipsis: true },
    {
      title: t('common.actions'),
      key: 'action',
      width: 160,
      render: (_, row) => (
        <Space size={0}>
          {row.status === 'OPEN' && hasPermission('sys:crm:nurture:manage') && (
            <>
              <Button size="small" type="link" onClick={() => void changeStatus(row, 'DONE')}>
                {t('mkt.nurture.complete')}
              </Button>
              <Button
                size="small"
                type="link"
                danger
                onClick={() => void changeStatus(row, 'CANCELLED')}
              >
                {t('common.cancel')}
              </Button>
            </>
          )}
        </Space>
      ),
    },
  ];

  return (
    <Card
      title={t('mkt.nurture.title')}
      extra={
        hasPermission('sys:crm:nurture:manage') && (
          <Button
            type="primary"
            onClick={() => {
              form.resetFields();
              setFormOpen(true);
            }}
          >
            {t('mkt.nurture.new')}
          </Button>
        )
      }
    >
      <Form
        layout="inline"
        style={{ marginBottom: 16, rowGap: 12 }}
        onFinish={(values) => {
          setFilters({ status: values.status || undefined, customerId: values.customerId ?? null });
          setPage((prev) => ({ ...prev, current: 1 }));
        }}
      >
        <Form.Item name="status">
          <Select
            placeholder={t('common.status')}
            allowClear
            style={{ width: 130 }}
            options={enumOptions(NURTURE_STATUS_LABEL_KEYS, t)}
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
      <Table<NurtureTaskView>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={rows}
        pagination={{
          current: page.current,
          pageSize: page.size,
          total,
          showSizeChanger: true,
          showTotal: (count) => t('common.total', { count }),
          onChange: (current, size) => setPage({ current, size }),
        }}
      />
      <Typography.Text type="secondary" style={{ display: 'block', marginTop: 12 }}>
        {t('mkt.nurture.footnote')}
      </Typography.Text>

      <Modal
        open={formOpen}
        title={t('mkt.nurture.new')}
        okText={t('mkt.create')}
        cancelText={t('common.cancel')}
        onOk={() => void handleCreate()}
        onCancel={() => setFormOpen(false)}
        destroyOnClose
      >
        <Form form={form} layout="vertical" preserve={false}>
          <Space size={12} style={{ display: 'flex' }}>
            <Form.Item
              name="customerId"
              label={t('common.customerId')}
              rules={[{ required: true, message: t('mkt.requireCustomerId') }]}
              style={{ flex: 1 }}
            >
              <InputNumber min={1} precision={0} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="leadId" label={t('mkt.nurture.leadId')} style={{ flex: 1 }}>
              <InputNumber min={1} precision={0} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="channel" label={t('mkt.channel')} style={{ flex: 1 }}>
              <Select allowClear options={enumOptions(CHANNEL_LABEL_KEYS, t)} />
            </Form.Item>
          </Space>
          <Space size={12} style={{ display: 'flex' }}>
            <Form.Item name="contentDocId" label={t('mkt.contentDocId')} style={{ flex: 1 }}>
              <InputNumber min={1} precision={0} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item
              name="contentDocVersion"
              label={t('mkt.nurture.docVersion')}
              style={{ flex: 1 }}
            >
              <InputNumber min={1} precision={0} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="planDate" label={t('mkt.nurture.planDate')} style={{ flex: 1 }}>
              <Input placeholder="yyyy-MM-dd" />
            </Form.Item>
          </Space>
          <Space size={12} style={{ display: 'flex' }}>
            <Form.Item name="assigneeId" label={t('mkt.nurture.assigneeId')} style={{ flex: 1 }}>
              <InputNumber min={1} precision={0} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item
              name="assigneeName"
              label={t('mkt.nurture.assigneeName')}
              style={{ flex: 1 }}
            >
              <Input maxLength={64} />
            </Form.Item>
          </Space>
          <Form.Item name="note" label={t('common.remark')}>
            <Input.TextArea rows={2} maxLength={500} showCount />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}

/** 批量触达面板 */
function SendPanel() {
  const [rows, setRows] = useState<MarketingSendView[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState<Record<string, unknown>>({});
  const [page, setPage] = useState({ current: 1, size: 10 });
  const [formOpen, setFormOpen] = useState(false);
  const [detail, setDetail] = useState<MarketingSendView | null>(null);
  const [form] = Form.useForm();
  const { t } = useI18n();

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const result = await pageSends({ ...filters, ...page });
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

  const handleCreate = async () => {
    try {
      const values = await form.validateFields();
      await createSend(values);
      message.success(t('mkt.send.created'));
      setFormOpen(false);
      void loadData();
    } catch (error) {
      if (error instanceof Error) {
        message.error(errorText(error));
      }
    }
  };

  const handleExecute = async (row: MarketingSendView) => {
    try {
      const result = await executeSend(row.id);
      message.success(
        t('mkt.send.executed', {
          sent: result.sentCount ?? 0,
          skipped: result.skippedCount ?? 0,
          failed: result.failedCount ?? 0,
        }),
      );
      void loadData();
    } catch (error) {
      message.error(errorText(error));
    }
  };

  const columns: TableProps<MarketingSendView>['columns'] = [
    { title: t('mkt.send.sendNo'), dataIndex: 'sendNo', width: 190 },
    { title: t('mkt.send.campaignId'), dataIndex: 'campaignId', width: 100 },
    {
      title: t('mkt.channel'),
      dataIndex: 'channel',
      width: 100,
      render: (value?: string) => labelOf(CHANNEL_LABEL_KEYS, value, t),
    },
    {
      title: t('mkt.send.subject'),
      dataIndex: 'subject',
      width: 220,
      ellipsis: true,
      render: (value?: string) => value || '-',
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      width: 110,
      render: (value?: string) => (
        <Tag color={SEND_STATUS_COLOR[value ?? '']}>
          {labelOf(SEND_STATUS_LABEL_KEYS, value, t)}
        </Tag>
      ),
    },
    {
      title: t('mkt.send.totalCount'),
      dataIndex: 'totalCount',
      width: 80,
      render: (value?: number) => value ?? '-',
    },
    {
      title: t('mkt.send.sent'),
      dataIndex: 'sentCount',
      width: 80,
      render: (value?: number) => value ?? '-',
    },
    {
      title: t('mkt.send.skipped'),
      dataIndex: 'skippedCount',
      width: 80,
      render: (value?: number) => value ?? '-',
    },
    {
      title: t('mkt.status.FAILED'),
      dataIndex: 'failedCount',
      width: 80,
      render: (value?: number) => value ?? '-',
    },
    {
      title: t('mkt.send.executedAt'),
      dataIndex: 'executedAt',
      width: 180,
      render: (value?: string) => formatDateTime(value),
    },
    {
      title: t('common.actions'),
      key: 'action',
      fixed: 'right',
      width: 160,
      render: (_, row) => (
        <Space size={0}>
          <Button size="small" type="link" onClick={() => setDetail(row)}>
            {t('mkt.send.detail')}
          </Button>
          {row.status !== 'COMPLETED' && hasPermission('sys:crm:marketing:send') && (
            <Button size="small" type="link" onClick={() => void handleExecute(row)}>
              {t('mkt.send.execute')}
            </Button>
          )}
        </Space>
      ),
    },
  ];

  return (
    <Card
      title={t('mkt.send.title')}
      extra={
        hasPermission('sys:crm:marketing:send') && (
          <Button
            type="primary"
            onClick={() => {
              form.resetFields();
              setFormOpen(true);
            }}
          >
            {t('mkt.send.new')}
          </Button>
        )
      }
    >
      <Form
        layout="inline"
        style={{ marginBottom: 16, rowGap: 12 }}
        onFinish={(values) => {
          setFilters({
            status: values.status || undefined,
            channel: values.channel || undefined,
            campaignId: values.campaignId ?? null,
          });
          setPage((prev) => ({ ...prev, current: 1 }));
        }}
      >
        <Form.Item name="campaignId">
          <InputNumber
            min={1}
            precision={0}
            placeholder={t('mkt.send.campaignId')}
            style={{ width: 130 }}
          />
        </Form.Item>
        <Form.Item name="status">
          <Select
            placeholder={t('common.status')}
            allowClear
            style={{ width: 130 }}
            options={enumOptions(SEND_STATUS_LABEL_KEYS, t)}
          />
        </Form.Item>
        <Form.Item name="channel">
          <Select
            placeholder={t('mkt.channel')}
            allowClear
            style={{ width: 120 }}
            options={enumOptions(CHANNEL_LABEL_KEYS, t)}
          />
        </Form.Item>
        <Form.Item>
          <Button type="primary" htmlType="submit">
            {t('common.search')}
          </Button>
        </Form.Item>
      </Form>
      <Table<MarketingSendView>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={rows}
        scroll={{ x: 1500 }}
        pagination={{
          current: page.current,
          pageSize: page.size,
          total,
          showSizeChanger: true,
          showTotal: (count) => t('common.total', { count }),
          onChange: (current, size) => setPage({ current, size }),
        }}
      />
      <Typography.Text type="secondary" style={{ display: 'block', marginTop: 12 }}>
        {t('mkt.send.footnote')}
      </Typography.Text>

      <Modal
        open={formOpen}
        title={t('mkt.send.new')}
        okText={t('mkt.create')}
        cancelText={t('common.cancel')}
        onOk={() => void handleCreate()}
        onCancel={() => setFormOpen(false)}
        destroyOnClose
      >
        <Form form={form} layout="vertical" preserve={false}>
          <Space size={12} style={{ display: 'flex' }}>
            <Form.Item
              name="campaignId"
              label={t('mkt.send.campaignId')}
              rules={[{ required: true, message: t('mkt.send.requireCampaignId') }]}
              style={{ flex: 1 }}
            >
              <InputNumber min={1} precision={0} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="audienceId" label={t('mkt.send.audienceId')} style={{ flex: 1 }}>
              <InputNumber min={1} precision={0} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item
              name="channel"
              label={t('mkt.channel')}
              rules={[{ required: true, message: t('mkt.send.requireChannel') }]}
              style={{ flex: 1 }}
            >
              <Select options={enumOptions(CHANNEL_LABEL_KEYS, t)} />
            </Form.Item>
          </Space>
          <Space size={12} style={{ display: 'flex' }}>
            <Form.Item name="templateCode" label={t('mkt.send.templateCode')} style={{ flex: 1 }}>
              <Input maxLength={64} />
            </Form.Item>
            <Form.Item name="contentRefDocId" label={t('mkt.contentDocId')} style={{ flex: 1 }}>
              <InputNumber min={1} precision={0} style={{ width: '100%' }} />
            </Form.Item>
          </Space>
          <Form.Item name="subject" label={t('mkt.send.subject')}>
            <Input maxLength={200} showCount />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        open={detail !== null}
        title={
          detail ? t('mkt.send.detailTitle', { sendNo: detail.sendNo }) : t('mkt.send.detailPlain')
        }
        width={820}
        footer={null}
        onCancel={() => setDetail(null)}
      >
        {detail && (
          <>
            <Descriptions bordered size="small" column={2} style={{ marginBottom: 12 }}>
              <Descriptions.Item label={t('mkt.channel')}>
                {labelOf(CHANNEL_LABEL_KEYS, detail.channel, t)}
              </Descriptions.Item>
              <Descriptions.Item label={t('common.status')}>
                {labelOf(SEND_STATUS_LABEL_KEYS, detail.status, t)}
              </Descriptions.Item>
              <Descriptions.Item label={t('mkt.send.totalCount')}>
                {detail.totalCount ?? '-'}
              </Descriptions.Item>
              <Descriptions.Item label={t('mkt.send.resultLabel')}>
                {(detail.sentCount ?? 0) +
                  ' / ' +
                  (detail.skippedCount ?? 0) +
                  ' / ' +
                  (detail.failedCount ?? 0)}
              </Descriptions.Item>
              <Descriptions.Item label={t('mkt.send.errorMessage')} span={2}>
                {detail.lastError || '-'}
              </Descriptions.Item>
            </Descriptions>
            <Table
              size="small"
              rowKey="id"
              dataSource={detail.items ?? []}
              pagination={false}
              columns={[
                {
                  title: t('mkt.contactName'),
                  dataIndex: 'contactName',
                  render: (value?: string) => value || '-',
                },
                {
                  title: t('mkt.send.recipient'),
                  dataIndex: 'recipient',
                  render: (value?: string) => value || '-',
                },
                { title: t('common.status'), dataIndex: 'status', width: 100 },
                {
                  title: t('mkt.send.error'),
                  dataIndex: 'error',
                  render: (value?: string) => value || '-',
                },
              ]}
            />
          </>
        )}
      </Modal>
    </Card>
  );
}

/** 渠道伙伴与报单面板 */
function PartnerPanel() {
  const [rows, setRows] = useState<PartnerView[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState<Record<string, unknown>>({});
  const [page, setPage] = useState({ current: 1, size: 10 });
  const [formOpen, setFormOpen] = useState(false);
  const [reports, setReports] = useState<PartnerReportView[]>([]);
  const [reportTotal, setReportTotal] = useState(0);
  const [reportPage, setReportPage] = useState({ current: 1, size: 10 });
  const [reportLoading, setReportLoading] = useState(false);
  const [reportFormOpen, setReportFormOpen] = useState(false);
  const [form] = Form.useForm();
  const [reportForm] = Form.useForm();
  const { t } = useI18n();

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const result = await pagePartners({ ...filters, ...page });
      setRows(result.records);
      setTotal(Number(result.total));
    } catch (error) {
      message.error(errorText(error));
    } finally {
      setLoading(false);
    }
  }, [filters, page]);

  const loadReports = useCallback(async () => {
    setReportLoading(true);
    try {
      const result = await pagePartnerReports(reportPage);
      setReports(result.records);
      setReportTotal(Number(result.total));
    } catch (error) {
      message.error(errorText(error));
    } finally {
      setReportLoading(false);
    }
  }, [reportPage]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  const handleCreatePartner = async () => {
    try {
      const values = await form.validateFields();
      await createPartner(values);
      message.success(t('mkt.partner.created'));
      setFormOpen(false);
      void loadData();
    } catch (error) {
      if (error instanceof Error) {
        message.error(errorText(error));
      }
    }
  };

  const handleCreateReport = async () => {
    try {
      const values = await reportForm.validateFields();
      await createPartnerReport(values);
      message.success(t('mkt.partner.reportSubmitted'));
      setReportFormOpen(false);
      void loadReports();
    } catch (error) {
      if (error instanceof Error) {
        message.error(errorText(error));
      }
    }
  };

  const resolveReport = async (row: PartnerReportView, status: string) => {
    try {
      await resolvePartnerReport(row.id, { status, approvedAmount: row.estimatedAmount ?? null });
      message.success(t('mkt.partner.reportResolved'));
      void loadReports();
    } catch (error) {
      message.error(errorText(error));
    }
  };

  const columns: TableProps<PartnerView>['columns'] = [
    { title: t('mkt.partner.code'), dataIndex: 'partnerCode', width: 170 },
    { title: t('mkt.partner.name'), dataIndex: 'partnerName', width: 200 },
    {
      title: t('common.type'),
      dataIndex: 'partnerType',
      width: 100,
      render: (value?: string) => labelOf(PARTNER_TYPE_LABEL_KEYS, value, t),
    },
    {
      title: t('mkt.level'),
      dataIndex: 'level',
      width: 80,
      render: (value?: string) => value || '-',
    },
    {
      title: t('mkt.partner.region'),
      dataIndex: 'region',
      width: 120,
      render: (value?: string) => value || '-',
    },
    {
      title: t('mkt.contactName'),
      dataIndex: 'contactName',
      width: 120,
      render: (value?: string) => value || '-',
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      width: 100,
      render: (value?: string) => (
        <Tag color={value === 'ENABLED' ? 'success' : 'default'}>
          {labelOf(PARTNER_STATUS_LABEL_KEYS, value, t)}
        </Tag>
      ),
    },
  ];

  const reportColumns: TableProps<PartnerReportView>['columns'] = [
    { title: t('mkt.partner.reportNo'), dataIndex: 'reportNo', width: 180 },
    {
      title: t('mkt.partner.partner'),
      dataIndex: 'partnerName',
      width: 160,
      render: (value?: string, row?: PartnerReportView) => value || row?.partnerId || '-',
    },
    {
      title: t('common.customer'),
      dataIndex: 'customerName',
      width: 160,
      render: (value?: string, row?: PartnerReportView) => value || row?.customerId || '-',
    },
    {
      title: t('mkt.partner.project'),
      dataIndex: 'projectName',
      width: 200,
      ellipsis: true,
      render: (value?: string) => value || '-',
    },
    {
      title: t('mkt.partner.estimatedAmount'),
      dataIndex: 'estimatedAmount',
      width: 120,
      render: (value?: number) => value ?? '-',
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      width: 120,
      render: (value?: string) => (
        <Tag color={REPORT_STATUS_COLOR[value ?? '']}>
          {labelOf(REPORT_STATUS_LABEL_KEYS, value, t)}
        </Tag>
      ),
    },
    {
      title: t('mkt.partner.conflictReason'),
      dataIndex: 'conflictReason',
      ellipsis: true,
      render: (value?: string) => value || '-',
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 160,
      render: (_, row) => (
        <Space size={0}>
          {row.status === 'CONFLICT' && hasPermission('sys:crm:partner:report') && (
            <>
              <Button size="small" type="link" onClick={() => void resolveReport(row, 'APPROVED')}>
                {t('mkt.partner.approve')}
              </Button>
              <Button
                size="small"
                type="link"
                danger
                onClick={() => void resolveReport(row, 'REJECTED')}
              >
                {t('mkt.partner.reject')}
              </Button>
            </>
          )}
        </Space>
      ),
    },
  ];

  return (
    <>
      <Card
        title={t('mkt.partner.title')}
        style={{ marginBottom: 16 }}
        extra={
          hasPermission('sys:crm:partner:manage') && (
            <Button
              type="primary"
              onClick={() => {
                form.resetFields();
                setFormOpen(true);
              }}
            >
              {t('mkt.partner.new')}
            </Button>
          )
        }
      >
        <Form
          layout="inline"
          style={{ marginBottom: 16, rowGap: 12 }}
          onFinish={(values) => {
            setFilters({
              keyword: values.keyword || undefined,
              status: values.status || undefined,
            });
            setPage((prev) => ({ ...prev, current: 1 }));
          }}
        >
          <Form.Item name="keyword">
            <Input
              placeholder={t('mkt.partner.keywordPlaceholder')}
              allowClear
              style={{ width: 200 }}
            />
          </Form.Item>
          <Form.Item name="status">
            <Select
              placeholder={t('common.status')}
              allowClear
              style={{ width: 120 }}
              options={enumOptions(PARTNER_STATUS_LABEL_KEYS, t)}
            />
          </Form.Item>
          <Form.Item>
            <Button type="primary" htmlType="submit">
              {t('common.search')}
            </Button>
          </Form.Item>
        </Form>
        <Table<PartnerView>
          rowKey="id"
          loading={loading}
          columns={columns}
          dataSource={rows}
          pagination={{
            current: page.current,
            pageSize: page.size,
            total,
            showSizeChanger: true,
            showTotal: (count) => t('common.total', { count }),
            onChange: (current, size) => setPage({ current, size }),
          }}
        />
      </Card>

      <Card
        title={t('mkt.partner.reportTitle')}
        extra={
          hasPermission('sys:crm:partner:report') && (
            <Button
              onClick={() => {
                reportForm.resetFields();
                setReportFormOpen(true);
              }}
            >
              {t('mkt.partner.newReport')}
            </Button>
          )
        }
      >
        <Table<PartnerReportView>
          rowKey="id"
          loading={reportLoading}
          columns={reportColumns}
          dataSource={reports}
          pagination={{
            current: reportPage.current,
            pageSize: reportPage.size,
            total: reportTotal,
            showSizeChanger: true,
            showTotal: (count) => t('common.total', { count }),
            onChange: (current, size) => setReportPage({ current, size }),
          }}
        />
        <Typography.Text type="secondary" style={{ display: 'block', marginTop: 12 }}>
          {t('mkt.partner.reportFootnote')}
        </Typography.Text>
      </Card>

      <Modal
        open={formOpen}
        title={t('mkt.partner.createTitle')}
        okText={t('mkt.create')}
        cancelText={t('common.cancel')}
        onOk={() => void handleCreatePartner()}
        onCancel={() => setFormOpen(false)}
        destroyOnClose
      >
        <Form form={form} layout="vertical" preserve={false}>
          <Space size={12} style={{ display: 'flex' }}>
            <Form.Item
              name="partnerCode"
              label={t('mkt.partner.code')}
              rules={[{ required: true, message: t('mkt.partner.requireCode') }]}
              style={{ flex: 1 }}
            >
              <Input maxLength={64} />
            </Form.Item>
            <Form.Item
              name="partnerName"
              label={t('mkt.partner.name')}
              rules={[{ required: true, message: t('mkt.partner.requireName') }]}
              style={{ flex: 1 }}
            >
              <Input maxLength={200} />
            </Form.Item>
          </Space>
          <Space size={12} style={{ display: 'flex' }}>
            <Form.Item name="partnerType" label={t('common.type')} style={{ flex: 1 }}>
              <Select allowClear options={enumOptions(PARTNER_TYPE_LABEL_KEYS, t)} />
            </Form.Item>
            <Form.Item name="level" label={t('mkt.level')} style={{ flex: 1 }}>
              <Input maxLength={16} />
            </Form.Item>
            <Form.Item name="region" label={t('mkt.partner.region')} style={{ flex: 1 }}>
              <Input maxLength={64} />
            </Form.Item>
          </Space>
          <Space size={12} style={{ display: 'flex' }}>
            <Form.Item name="contactName" label={t('mkt.contactName')} style={{ flex: 1 }}>
              <Input maxLength={64} />
            </Form.Item>
            <Form.Item
              name="contactPhone"
              label={t('mkt.partner.contactPhone')}
              style={{ flex: 1 }}
            >
              <Input maxLength={32} />
            </Form.Item>
          </Space>
        </Form>
      </Modal>

      <Modal
        open={reportFormOpen}
        title={t('mkt.partner.reportCreateTitle')}
        okText={t('common.submit')}
        cancelText={t('common.cancel')}
        onOk={() => void handleCreateReport()}
        onCancel={() => setReportFormOpen(false)}
        destroyOnClose
      >
        <Form form={reportForm} layout="vertical" preserve={false}>
          <Space size={12} style={{ display: 'flex' }}>
            <Form.Item
              name="partnerId"
              label={t('mkt.partner.partnerId')}
              rules={[{ required: true, message: t('mkt.partner.requirePartnerId') }]}
              style={{ flex: 1 }}
            >
              <InputNumber min={1} precision={0} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item
              name="customerId"
              label={t('common.customerId')}
              rules={[{ required: true, message: t('mkt.requireCustomerId') }]}
              style={{ flex: 1 }}
            >
              <InputNumber min={1} precision={0} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item
              name="estimatedAmount"
              label={t('mkt.partner.estimatedAmount')}
              style={{ flex: 1 }}
            >
              <InputNumber min={0} precision={2} style={{ width: '100%' }} />
            </Form.Item>
          </Space>
          <Form.Item name="projectName" label={t('mkt.partner.projectName')}>
            <Input maxLength={200} />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}

/** 营销管理页（按菜单 tab 渲染） */
export default function MarketingPage({ tab }: PanelProps) {
  if (tab === 'nurture') {
    return <NurturePanel />;
  }
  if (tab === 'send') {
    return <SendPanel />;
  }
  if (tab === 'partner') {
    return <PartnerPanel />;
  }
  return <CampaignPanel />;
}
