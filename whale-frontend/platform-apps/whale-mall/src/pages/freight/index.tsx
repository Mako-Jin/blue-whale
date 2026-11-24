// 运费模板：渠道级计费规则，挂在渠道上（/mall/channel 的 freightTemplateId）
//
// 只支持三种能一眼算清的规则：全免 / 固定 / 满额包邮。按件数、按重量、
// 多模板累加都需要商品级模板与叠加计算，属于另一套模型，页面刻意不提供入口。
import { useCallback, useEffect, useState } from 'react';
import {
  Button,
  Card,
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
import {
  changeFreightTemplateStatus,
  createFreightTemplate,
  pageFreightTemplate,
  updateFreightTemplate,
  type FreightTemplateSaveBody,
  type FreightTemplateView,
} from '../../api/mall';
import { hasPermission } from '../../utils/permission';
import {
  ENABLE_STATUS_COLOR,
  enableStatusLabel,
  formatDateTime,
  formatMoney,
  freightChargeTypeLabel,
  freightChargeTypeOptions,
} from '../../utils/dict';
import { useI18n } from '../../i18n';
import { tt } from '../../i18n/t';

/**
 * 读取错误文案。
 *
 * @param error 异常对象
 * @returns 文案
 */
function errorText(error: unknown): string {
  return error instanceof Error ? error.message : tt('common.actionFailed');
}

export default function FreightTemplatePage() {
  const { t } = useI18n();
  const [rows, setRows] = useState<FreightTemplateView[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState({ current: 1, size: 10 });
  const [filter, setFilter] = useState<{ keyword?: string; chargeType?: string; status?: string }>(
    {},
  );
  const [editing, setEditing] = useState<FreightTemplateView | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm<FreightTemplateSaveBody>();
  const chargeType = Form.useWatch('chargeType', form);

  const canManage = hasPermission('sys:mall:freight:manage');

  /** 分页查询 */
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await pageFreightTemplate({
        keyword: filter.keyword?.trim() || undefined,
        chargeType: filter.chargeType,
        status: filter.status,
        current: page.current,
        size: page.size,
      });
      setRows(result.records ?? []);
      setTotal(Number(result.total ?? 0));
    } catch (error) {
      message.error(errorText(error));
    } finally {
      setLoading(false);
    }
  }, [filter, page]);

  useEffect(() => {
    void load();
  }, [load]);

  /** 打开新建 */
  const openCreate = () => {
    setEditing(null);
    form.setFieldsValue({
      templateName: '',
      chargeType: 'THRESHOLD',
      baseAmount: 12,
      freeThreshold: 99,
      status: 'ACTIVE',
      remark: '',
    });
    setModalOpen(true);
  };

  /** 打开编辑 */
  const openEdit = (row: FreightTemplateView) => {
    setEditing(row);
    form.setFieldsValue({
      templateName: row.templateName,
      chargeType: row.chargeType,
      baseAmount: row.baseAmount,
      freeThreshold: row.freeThreshold,
      status: row.status,
      remark: row.remark,
    });
    setModalOpen(true);
  };

  /** 提交 */
  const submit = async () => {
    const values = await form.validateFields();
    setSaving(true);
    try {
      if (editing) {
        await updateFreightTemplate(editing.id, values);
        message.success(t('freight.updated'));
      } else {
        await createFreightTemplate(values);
        message.success(t('freight.created'));
      }
      setModalOpen(false);
      await load();
    } catch (error) {
      message.error(errorText(error));
    } finally {
      setSaving(false);
    }
  };

  /** 启停 */
  const toggleStatus = async (row: FreightTemplateView) => {
    const target = row.status === 'ACTIVE' ? 'DISABLED' : 'ACTIVE';
    try {
      await changeFreightTemplateStatus(row.id, target);
      message.success(target === 'ACTIVE' ? t('freight.enabled') : t('freight.disabled'));
      await load();
    } catch (error) {
      message.error(errorText(error));
    }
  };

  const columns: TableProps<FreightTemplateView>['columns'] = [
    { title: t('freight.colName'), dataIndex: 'templateName' },
    {
      title: t('freight.colChargeType'),
      dataIndex: 'chargeType',
      width: 130,
      render: (value: string) => freightChargeTypeLabel(value),
    },
    {
      title: t('freight.colAmount'),
      dataIndex: 'baseAmount',
      width: 120,
      render: (value: number | undefined, row) =>
        row.chargeType === 'FREE' ? '—' : formatMoney(value ?? 0),
    },
    {
      title: t('freight.colThreshold'),
      dataIndex: 'freeThreshold',
      width: 130,
      render: (value: number | undefined, row) =>
        row.chargeType === 'THRESHOLD' && value !== undefined
          ? t('format.threshold', { amount: formatMoney(value) })
          : '—',
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      width: 90,
      render: (value: string) => (
        <Tag color={ENABLE_STATUS_COLOR[value]}>{enableStatusLabel(value)}</Tag>
      ),
    },
    {
      title: t('common.createTime'),
      dataIndex: 'createTime',
      width: 170,
      render: (value?: string) => formatDateTime(value),
    },
    {
      title: t('common.operation'),
      width: 150,
      render: (_, row) =>
        canManage ? (
          <Space size="small">
            <Button type="link" size="small" onClick={() => openEdit(row)}>
              {t('common.edit')}
            </Button>
            <Button type="link" size="small" onClick={() => void toggleStatus(row)}>
              {row.status === 'ACTIVE' ? t('freight.disabled') : t('freight.enabled')}
            </Button>
          </Space>
        ) : null,
    },
  ];

  return (
    <Card
      title={t('freight.title')}
      extra={
        <Space wrap>
          <Input.Search
            allowClear
            placeholder={t('freight.searchPlaceholder')}
            style={{ width: 180 }}
            onSearch={(value) => {
              setFilter((prev) => ({ ...prev, keyword: value }));
              setPage((prev) => ({ ...prev, current: 1 }));
            }}
          />
          <Select
            allowClear
            placeholder={t('freight.chargeTypePlaceholder')}
            style={{ width: 140 }}
            options={freightChargeTypeOptions()}
            onChange={(value?: string) => {
              setFilter((prev) => ({ ...prev, chargeType: value }));
              setPage((prev) => ({ ...prev, current: 1 }));
            }}
          />
          <Select
            allowClear
            placeholder={t('common.statusPlaceholder')}
            style={{ width: 110 }}
            options={[
              { value: 'ACTIVE', label: t('freight.enabled') },
              { value: 'DISABLED', label: t('freight.disabled') },
            ]}
            onChange={(value?: string) => {
              setFilter((prev) => ({ ...prev, status: value }));
              setPage((prev) => ({ ...prev, current: 1 }));
            }}
          />
          {canManage && (
            <Button type="primary" onClick={openCreate}>
              {t('freight.create')}
            </Button>
          )}
        </Space>
      }
    >
      <Table<FreightTemplateView>
        rowKey="id"
        size="middle"
        loading={loading}
        columns={columns}
        dataSource={rows}
        pagination={{
          current: page.current,
          pageSize: page.size,
          total,
          showSizeChanger: true,
          showTotal: (value) => t('common.totalCount', { count: value }),
          onChange: (current, size) => setPage({ current, size }),
        }}
      />

      <Modal
        title={editing ? t('freight.editTitle') : t('freight.createTitle')}
        open={modalOpen}
        confirmLoading={saving}
        onCancel={() => setModalOpen(false)}
        onOk={submit}
        destroyOnClose
      >
        <Typography.Paragraph type="secondary">{t('freight.hint')}</Typography.Paragraph>
        <Form form={form} layout="vertical" preserve={false}>
          <Form.Item
            label={t('freight.nameLabel')}
            name="templateName"
            rules={[{ required: true, message: t('freight.nameRequired') }]}
          >
            <Input maxLength={64} placeholder={t('freight.namePlaceholder')} />
          </Form.Item>
          <Form.Item
            label={t('freight.chargeTypeLabel')}
            name="chargeType"
            rules={[{ required: true, message: t('freight.chargeTypeRequired') }]}
          >
            <Select options={freightChargeTypeOptions()} />
          </Form.Item>
          {chargeType !== 'FREE' && (
            <Form.Item
              label={t('freight.amountLabel')}
              name="baseAmount"
              rules={[{ required: true, message: t('freight.amountRequired') }]}
            >
              <InputNumber min={0} precision={2} style={{ width: '100%' }} />
            </Form.Item>
          )}
          {chargeType === 'THRESHOLD' && (
            <Form.Item
              label={t('freight.thresholdLabel')}
              name="freeThreshold"
              rules={[{ required: true, message: t('freight.thresholdRequired') }]}
            >
              <InputNumber min={0.01} precision={2} style={{ width: '100%' }} />
            </Form.Item>
          )}
          <Form.Item label={t('common.remark')} name="remark">
            <Input.TextArea rows={2} maxLength={255} />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
