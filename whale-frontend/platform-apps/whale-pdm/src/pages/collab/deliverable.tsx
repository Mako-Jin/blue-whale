// 项目交付物：按项目归档已发布文档/BOM/工艺路线版本
import { useCallback, useEffect, useState } from 'react';
import {
  Button,
  Card,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import type { TableProps } from 'antd';
import {
  archiveDeliverable,
  deleteDeliverable,
  pageDeliverables,
  type Deliverable,
  type DeliverableInput,
  type DeliverableObjectType,
  type DeliverableType,
} from '../../api/collab';
import { hasPermission } from '../../utils/permission';
import { useI18n } from '../../i18n';
import { tt } from '../../i18n/t';
import type { MessageKey } from '../../i18n/messages';

/** 对象类型 → 标签颜色（文案另走 OBJECT_LABEL_KEYS，BOM 不翻） */
const OBJECT_COLORS: Record<DeliverableObjectType, string> = {
  DOCUMENT: 'blue',
  BOM: 'purple',
  ROUTE: 'orange',
};

/** 对象类型 → 词条键：BOM 是通用缩写，不进词条表 */
const OBJECT_LABEL_KEYS: Record<DeliverableObjectType, MessageKey | null> = {
  DOCUMENT: 'dlv.objDocument',
  BOM: null,
  ROUTE: 'dlv.objRoute',
};

/** 交付物类型 → 词条键 */
const TYPE_LABEL_KEYS: Record<DeliverableType, MessageKey> = {
  DESIGN: 'dlv.typeDesign',
  DRAWING: 'dlv.typeDrawing',
  REPORT: 'dlv.typeReport',
  OTHER: 'dlv.typeOther',
};

interface Filters {
  projectId?: number;
  objectType?: DeliverableObjectType;
  keyword?: string;
}

export default function DeliverableCenter() {
  const { t } = useI18n();
  const objectOptions = (Object.keys(OBJECT_LABEL_KEYS) as DeliverableObjectType[]).map((key) => {
    const labelKey = OBJECT_LABEL_KEYS[key];
    return { value: key, label: labelKey ? t(labelKey) : key };
  });
  const typeOptions = (Object.keys(TYPE_LABEL_KEYS) as DeliverableType[]).map((key) => ({
    value: key,
    label: t(TYPE_LABEL_KEYS[key]),
  }));
  const [filters, setFilters] = useState<Filters>({});
  const [rows, setRows] = useState<Deliverable[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [size, setSize] = useState(20);
  const [loading, setLoading] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [form] = Form.useForm<DeliverableInput>();

  const canAdd = hasPermission('sys:pdm:collab:deliverable:add');
  const canDelete = hasPermission('sys:pdm:collab:deliverable:delete');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await pageDeliverables({ ...filters, current, size });
      setRows(result.records);
      setTotal(Number(result.total));
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('dlv.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [filters, current, size]);

  useEffect(() => {
    void load();
  }, [load]);

  const onCreate = async () => {
    const values = await form.validateFields();
    try {
      await archiveDeliverable({ ...values, deliverableType: values.deliverableType ?? 'OTHER' });
      message.success(t('dlv.archived'));
      setCreateOpen(false);
      form.resetFields();
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('dlv.archiveFailed'));
    }
  };

  const onDelete = async (id: number) => {
    try {
      await deleteDeliverable(id);
      message.success(t('dlv.unarchived'));
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('dlv.actionFailed'));
    }
  };

  const columns: TableProps<Deliverable>['columns'] = [
    {
      title: t('dlv.project'),
      dataIndex: 'projectName',
      width: 160,
      render: (v: string, row) => v || `#${row.projectId}`,
    },
    {
      title: t('dlv.workItem'),
      dataIndex: 'workItemName',
      width: 140,
      render: (v: string) => v || '-',
    },
    {
      title: t('dlv.object'),
      dataIndex: 'objectNo',
      render: (v: string, row) => (
        <Space direction="vertical" size={0}>
          <Space size={4}>
            <Tag color={OBJECT_COLORS[row.objectType]}>
              {OBJECT_LABEL_KEYS[row.objectType]
                ? t(OBJECT_LABEL_KEYS[row.objectType] as MessageKey)
                : row.objectType}
            </Tag>
            <span>{v || `#${row.objectId}`}</span>
          </Space>
          <Typography.Text type="secondary">{row.objectTitle}</Typography.Text>
        </Space>
      ),
    },
    { title: t('dlv.objectVersionNo'), dataIndex: 'objectVersionNo', width: 100 },
    {
      title: t('dlv.type'),
      dataIndex: 'deliverableType',
      width: 110,
      render: (v: DeliverableType) => {
        const key = TYPE_LABEL_KEYS[v];
        return key ? t(key) : v;
      },
    },
    {
      title: t('dlv.archivedAt'),
      dataIndex: 'archivedAt',
      width: 170,
      render: (v: string) => v || '-',
    },
    { title: t('common.remark'), dataIndex: 'remark', ellipsis: true },
    {
      title: t('common.actions'),
      width: 100,
      render: (_, row) =>
        canDelete ? (
          <Popconfirm
            title={t('dlv.unarchiveConfirm')}
            onConfirm={() => void onDelete(row.id)}
          >
            <Button type="link" danger size="small">
              {t('dlv.unarchive')}
            </Button>
          </Popconfirm>
        ) : null,
    },
  ];

  return (
    <Card
      title={t('dlv.title')}
      extra={
        canAdd ? (
          <Button type="primary" onClick={() => setCreateOpen(true)}>
            {t('dlv.archive')}
          </Button>
        ) : null
      }
    >
      <Space wrap style={{ marginBottom: 16 }}>
        <InputNumber
          placeholder={t('dlv.projectId')}
          min={1}
          onChange={(value) => setFilters((prev) => ({ ...prev, projectId: value ?? undefined }))}
        />
        <Select
          allowClear
          placeholder={t('dlv.objectType')}
          style={{ width: 140 }}
          options={objectOptions}
          onChange={(value) => setFilters((prev) => ({ ...prev, objectType: value }))}
        />
        <Input.Search
          placeholder={t('dlv.searchPlaceholder')}
          allowClear
          style={{ width: 240 }}
          onSearch={(value) => {
            setCurrent(1);
            setFilters((prev) => ({ ...prev, keyword: value || undefined }));
          }}
        />
      </Space>
      <Table<Deliverable>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={rows}
        pagination={{
          current,
          pageSize: size,
          total,
          showSizeChanger: true,
          onChange: (page, pageSize) => {
            setCurrent(page);
            setSize(pageSize);
          },
        }}
      />

      <Modal
        title={t('dlv.archiveTitle')}
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        onOk={() => void onCreate()}
        destroyOnClose
      >
        <Form
          form={form}
          layout="vertical"
          initialValues={{ deliverableType: 'DESIGN', objectType: 'DOCUMENT' }}
        >
          <Form.Item
            name="projectId"
            label={t('dlv.projectId')}
            rules={[{ required: true, message: t('dlv.projectIdRequired') }]}
          >
            <InputNumber min={1} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="projectName" label={t('dlv.projectName')}>
            <Input placeholder={t('dlv.projectNamePlaceholder')} />
          </Form.Item>
          <Form.Item name="workItemId" label={t('dlv.workItemId')}>
            <InputNumber min={1} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="objectType" label={t('dlv.objectType')} rules={[{ required: true }]}>
            <Select options={objectOptions} />
          </Form.Item>
          <Form.Item
            name="objectId"
            label={t('dlv.objectId')}
            rules={[{ required: true, message: t('dlv.objectIdRequired') }]}
          >
            <InputNumber min={1} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item
            name="objectVersionNo"
            label={t('dlv.objectVersionNo')}
            rules={[{ required: true, message: t('dlv.versionRequired') }]}
          >
            <Input placeholder={t('dlv.versionPlaceholder')} />
          </Form.Item>
          <Form.Item name="deliverableType" label={t('dlv.deliverableType')}>
            <Select options={typeOptions} />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
