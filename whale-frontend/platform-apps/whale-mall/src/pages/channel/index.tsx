// 商城渠道：形态 + 结算方式，是「一套内核三种形态」的唯一开关
//
// 后端强约束：WELFARE 只能配 POINTS，其余形态不得用 POINTS。
// 页面据此联动（选福利自动切积分并锁死），避免让用户提交一张必然被拒的表单。
import { useCallback, useEffect, useState } from 'react';
import {
  Button,
  Card,
  Form,
  Input,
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
  changeChannelStatus,
  createChannel,
  pageChannels,
  pageFreightTemplate,
  updateChannel,
  type ChannelSavePayload,
  type ChannelView,
  type FreightTemplateView,
} from '../../api/mall';
import { hasPermission } from '../../utils/permission';
import {
  ENABLE_STATUS_COLOR,
  MODE_COLOR,
  channelStatusLabel,
  channelStatusOptions,
  currencyLabel,
  formatDateTime,
  modeLabel,
  modeOptions,
  settlementLabel,
  settlementOptions,
} from '../../utils/dict';
import { useI18n } from '../../i18n';
import { tt } from '../../i18n/t';

/** 运费模板下拉上限：模板是低频配置，一次取全量比做远程搜索划算 */
const TEMPLATE_PAGE_SIZE = 100;

/**
 * 读取错误文案。
 *
 * @param error 异常对象
 * @returns 文案
 */
function errorText(error: unknown): string {
  return error instanceof Error ? error.message : tt('common.actionFailed');
}

export default function ChannelPage() {
  const { t } = useI18n();
  const [rows, setRows] = useState<ChannelView[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState({ current: 1, size: 10 });
  const [filter, setFilter] = useState<{ keyword?: string; mode?: string; status?: string }>({});
  const [editing, setEditing] = useState<ChannelView | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm<ChannelSavePayload>();
  const [templates, setTemplates] = useState<FreightTemplateView[]>([]);
  const mode = Form.useWatch('mode', form);

  const canManage = hasPermission('sys:mall:channel:manage');

  /** 分页查询 */
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await pageChannels({
        keyword: filter.keyword?.trim() || undefined,
        mode: filter.mode,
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

  // 运费模板只用于下拉选项，加载失败不该挡住渠道列表
  useEffect(() => {
    void (async () => {
      try {
        const result = await pageFreightTemplate({
          current: 1,
          size: TEMPLATE_PAGE_SIZE,
          status: 'ACTIVE',
        });
        setTemplates(result.records ?? []);
      } catch {
        setTemplates([]);
      }
    })();
  }, []);

  /** 打开新建 */
  const openCreate = () => {
    setEditing(null);
    form.setFieldsValue({
      channelCode: '',
      channelName: '',
      mode: 'RETAIL',
      settlementType: 'ONLINE',
      freightTemplateId: undefined,
      remark: '',
    });
    setModalOpen(true);
  };

  /** 打开编辑 */
  const openEdit = (row: ChannelView) => {
    setEditing(row);
    form.setFieldsValue({
      channelCode: row.channelCode,
      channelName: row.channelName,
      mode: row.mode,
      settlementType: row.settlementType,
      freightTemplateId: row.freightTemplateId,
      remark: row.remark,
    });
    setModalOpen(true);
  };

  /** 形态变更：福利强制积分，其余形态不得选积分 */
  const handleModeChange = (value: string) => {
    if (value === 'WELFARE') {
      form.setFieldValue('settlementType', 'POINTS');
      return;
    }
    if (form.getFieldValue('settlementType') === 'POINTS') {
      form.setFieldValue('settlementType', 'ONLINE');
    }
  };

  /** 提交 */
  const submit = async () => {
    const values = await form.validateFields();
    setSaving(true);
    try {
      if (editing) {
        await updateChannel(editing.id, values);
        message.success(t('channel.updated'));
      } else {
        await createChannel(values);
        message.success(t('channel.created'));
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
  const toggleStatus = async (row: ChannelView) => {
    const target = row.status === 'ACTIVE' ? 'DISABLED' : 'ACTIVE';
    try {
      await changeChannelStatus(row.id, target);
      message.success(target === 'ACTIVE' ? t('channel.enabled') : t('channel.closed'));
      await load();
    } catch (error) {
      message.error(errorText(error));
    }
  };

  const columns: TableProps<ChannelView>['columns'] = [
    { title: t('channel.colCode'), dataIndex: 'channelCode', width: 160 },
    { title: t('channel.colName'), dataIndex: 'channelName' },
    {
      title: t('channel.colMode'),
      dataIndex: 'mode',
      width: 110,
      render: (value: string) => <Tag color={MODE_COLOR[value]}>{modeLabel(value)}</Tag>,
    },
    {
      title: t('channel.colSettlement'),
      dataIndex: 'settlementType',
      width: 120,
      render: (value: string) => settlementLabel(value),
    },
    {
      title: t('channel.colCurrency'),
      dataIndex: 'currencyType',
      width: 100,
      render: (value: string) => currencyLabel(value),
    },
    {
      title: t('channel.colFreight'),
      dataIndex: 'freightTemplateId',
      width: 150,
      render: (value?: number) =>
        value === undefined || value === null
          ? t('channel.noFreight')
          : (templates.find((item) => item.id === value)?.templateName ?? `#${value}`),
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      width: 90,
      render: (value: string) => (
        <Tag color={ENABLE_STATUS_COLOR[value]}>{channelStatusLabel(value)}</Tag>
      ),
    },
    {
      title: t('channel.colCreateTime'),
      dataIndex: 'createTime',
      width: 170,
      render: (value?: string) => formatDateTime(value),
    },
    {
      title: t('common.operation'),
      width: 160,
      render: (_, row) =>
        canManage ? (
          <Space size="small">
            <Button type="link" size="small" onClick={() => openEdit(row)}>
              {t('common.edit')}
            </Button>
            <Button type="link" size="small" onClick={() => void toggleStatus(row)}>
              {row.status === 'ACTIVE' ? t('channel.closeAction') : t('channel.enableAction')}
            </Button>
          </Space>
        ) : null,
    },
  ];

  return (
    <Card
      title={t('channel.title')}
      extra={
        <Space wrap>
          <Input.Search
            allowClear
            placeholder={t('channel.searchPlaceholder')}
            style={{ width: 200 }}
            onSearch={(value) => {
              setFilter((prev) => ({ ...prev, keyword: value }));
              setPage((prev) => ({ ...prev, current: 1 }));
            }}
          />
          <Select
            allowClear
            placeholder={t('channel.modePlaceholder')}
            style={{ width: 140 }}
            options={modeOptions()}
            onChange={(value?: string) => {
              setFilter((prev) => ({ ...prev, mode: value }));
              setPage((prev) => ({ ...prev, current: 1 }));
            }}
          />
          <Select
            allowClear
            placeholder={t('common.statusPlaceholder')}
            style={{ width: 110 }}
            options={channelStatusOptions()}
            onChange={(value?: string) => {
              setFilter((prev) => ({ ...prev, status: value }));
              setPage((prev) => ({ ...prev, current: 1 }));
            }}
          />
          {canManage && (
            <Button type="primary" onClick={openCreate}>
              {t('channel.create')}
            </Button>
          )}
        </Space>
      }
    >
      <Table<ChannelView>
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
        title={editing ? t('channel.editTitle') : t('channel.createTitle')}
        open={modalOpen}
        confirmLoading={saving}
        onCancel={() => setModalOpen(false)}
        onOk={submit}
        destroyOnClose
      >
        <Typography.Paragraph type="secondary">{t('channel.hint')}</Typography.Paragraph>
        <Form form={form} layout="vertical" preserve={false}>
          <Form.Item
            label={t('channel.codeLabel')}
            name="channelCode"
            rules={[{ required: true, message: t('channel.codeRequired') }]}
          >
            <Input maxLength={64} placeholder={t('channel.codePlaceholder')} />
          </Form.Item>
          <Form.Item
            label={t('channel.nameLabel')}
            name="channelName"
            rules={[{ required: true, message: t('channel.nameRequired') }]}
          >
            <Input maxLength={128} placeholder={t('channel.namePlaceholder')} />
          </Form.Item>
          <Form.Item
            label={t('channel.modeLabel')}
            name="mode"
            rules={[{ required: true, message: t('channel.modeRequired') }]}
          >
            <Select options={modeOptions()} onChange={handleModeChange} />
          </Form.Item>
          <Form.Item
            label={t('channel.settlementLabel')}
            name="settlementType"
            rules={[{ required: true, message: t('channel.settlementRequired') }]}
          >
            <Select
              options={settlementOptions().filter((item) =>
                mode === 'WELFARE' ? item.value === 'POINTS' : item.value !== 'POINTS',
              )}
            />
          </Form.Item>
          <Form.Item
            label={t('channel.freightLabel')}
            name="freightTemplateId"
            extra={
              mode === 'WELFARE'
                ? t('channel.freightExtraWelfare')
                : t('channel.freightExtraEmpty')
            }
          >
            <Select
              allowClear
              disabled={mode === 'WELFARE'}
              placeholder={t('channel.noFreight')}
              options={templates.map((item) => ({ value: item.id, label: item.templateName }))}
            />
          </Form.Item>
          <Form.Item label={t('common.remark')} name="remark">
            <Input.TextArea rows={2} maxLength={255} />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
