// 培训计划列表页：分页 / 关键字检索 / 状态筛选 / 新建 / 发布·结课 / 删除。
//
// 权限码与 migration-5.87-lms-m2.sql 对齐（sys:lms:training:*）。
// 状态口径：仅草稿可编辑与删除；发布前必须有场次；已结课为终态。

import {
  Button,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
  message,
} from 'antd';
import type { Dayjs } from 'dayjs';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { hasPermission } from '../api/client';
import {
  changeTrainingClassStatus,
  createTrainingClass,
  deleteTrainingClass,
  pageTrainingClasses,
  type TrainingClassItem,
} from '../api/training';
import { useI18n } from '../i18n';
import { TRAINING_MODE_TAG, tagOf, type TagMeta } from '../utils/tag';

/** 状态展示映射：颜色 + 词条键，渲染时现翻 */
const STATUS_TAG: Record<string, TagMeta> = {
  DRAFT: { color: 'default', labelKey: 'enum.draft' },
  PUBLISHED: { color: 'green', labelKey: 'enum.published' },
  CLOSED: { color: 'orange', labelKey: 'enum.closed' },
};

/** 列表行 */
interface Row extends TrainingClassItem {
  key: string;
}

/** 新建表单值 */
interface CreateValues {
  classCode: string;
  title: string;
  mode?: string;
  lecturer?: string;
  period: [Dayjs, Dayjs];
  location?: string;
  capacity?: number;
  remark?: string;
}

export default function TrainingClassListPage() {
  const navigate = useNavigate();
  const { t } = useI18n();
  const [form] = Form.useForm<CreateValues>();
  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [filters, setFilters] = useState<{ keyword?: string; status?: string; mode?: string }>({});
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);

  const canCreate = hasPermission('sys:lms:training:create');
  const canStatus = hasPermission('sys:lms:training:status');
  const canDelete = hasPermission('sys:lms:training:delete');

  const load = useCallback(
    async (page = current, query = filters) => {
      setLoading(true);
      try {
        const data = await pageTrainingClasses({ ...query, current: page, size: 10 });
        setRows((data.records ?? []).map((item) => ({ ...item, key: String(item.id) })));
        setTotal(data.total ?? 0);
        setCurrent(page);
      } finally {
        setLoading(false);
      }
    },
    [current, filters],
  );

  useEffect(() => {
    void load(1, {});
    // 首次加载
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const refresh = () => load(current, filters);

  const onCreate = async (values: CreateValues) => {
    setCreating(true);
    try {
      await createTrainingClass({
        classCode: values.classCode,
        title: values.title,
        mode: values.mode,
        lecturer: values.lecturer,
        startDate: values.period[0].format('YYYY-MM-DD'),
        endDate: values.period[1].format('YYYY-MM-DD'),
        location: values.location,
        capacity: values.capacity,
        remark: values.remark,
      });
      message.success(t('training.created'));
      setCreateOpen(false);
      form.resetFields();
      await load(1, filters);
    } finally {
      setCreating(false);
    }
  };

  const onStatus = async (row: Row, action: 'PUBLISH' | 'CLOSE') => {
    await changeTrainingClassStatus(row.id, action);
    message.success(action === 'PUBLISH' ? t('training.published') : t('training.closedMsg'));
    refresh();
  };

  const onDelete = async (row: Row) => {
    await deleteTrainingClass(row.id);
    message.success(t('training.deleted'));
    refresh();
  };

  return (
    <div style={{ background: '#fff', padding: 16, borderRadius: 8 }}>
      <Space style={{ marginBottom: 12 }} wrap>
        <Input.Search
          placeholder={t('training.searchPlaceholder')}
          allowClear
          style={{ width: 240 }}
          onSearch={(keyword) => {
            const next = { ...filters, keyword: keyword || undefined };
            setFilters(next);
            void load(1, next);
          }}
        />
        <Select
          placeholder={t('common.status')}
          allowClear
          style={{ width: 120 }}
          options={Object.entries(STATUS_TAG).map(([value, item]) => ({
            value,
            label: t(item.labelKey),
          }))}
          onChange={(status) => {
            const next = { ...filters, status: status || undefined };
            setFilters(next);
            void load(1, next);
          }}
        />
        <Select
          placeholder={t('training.mode')}
          allowClear
          style={{ width: 120 }}
          options={Object.entries(TRAINING_MODE_TAG).map(([value, item]) => ({
            value,
            label: t(item.labelKey),
          }))}
          onChange={(mode) => {
            const next = { ...filters, mode: mode || undefined };
            setFilters(next);
            void load(1, next);
          }}
        />
        {canCreate && (
          <Button type="primary" onClick={() => setCreateOpen(true)}>
            {t('training.create')}
          </Button>
        )}
      </Space>

      <Table<Row>
        rowKey="key"
        loading={loading}
        dataSource={rows}
        pagination={{ current, total, pageSize: 10, onChange: (page) => void load(page, filters) }}
        columns={[
          { title: t('training.code'), dataIndex: 'classCode', width: 140 },
          {
            title: t('training.name'),
            dataIndex: 'title',
            render: (text: string, row) => (
              <a onClick={() => navigate(`/training/${row.id}`)}>{text}</a>
            ),
          },
          {
            title: t('training.mode'),
            dataIndex: 'mode',
            width: 90,
            render: (mode: string) => {
              const tag = tagOf(TRAINING_MODE_TAG, mode, t);
              return <Tag color={tag.color}>{tag.label}</Tag>;
            },
          },
          {
            title: t('training.period'),
            dataIndex: 'startDate',
            width: 200,
            render: (_: string, row) => `${row.startDate} ~ ${row.endDate}`,
          },
          { title: t('training.sessionCount'), dataIndex: 'sessionCount', width: 70 },
          {
            title: t('training.assigned'),
            dataIndex: 'assignedCount',
            width: 90,
            render: (count: number, row) =>
              row.capacity ? `${count ?? 0}/${row.capacity}` : (count ?? 0),
          },
          {
            title: t('common.status'),
            dataIndex: 'status',
            width: 100,
            render: (status: string) => {
              const tag = tagOf(STATUS_TAG, status, t);
              return <Tag color={tag.color}>{tag.label}</Tag>;
            },
          },
          {
            title: t('common.actions'),
            width: 240,
            render: (_, row) => (
              <Space size="small">
                <Button size="small" type="link" onClick={() => navigate(`/training/${row.id}`)}>
                  {t('common.detail')}
                </Button>
                {canStatus && row.status === 'DRAFT' && (
                  <Popconfirm
                    title={t('training.publishConfirm')}
                    onConfirm={() => void onStatus(row, 'PUBLISH')}
                  >
                    <Button size="small" type="link">
                      {t('training.publish')}
                    </Button>
                  </Popconfirm>
                )}
                {canStatus && row.status === 'PUBLISHED' && (
                  <Popconfirm
                    title={t('training.closeConfirm')}
                    onConfirm={() => void onStatus(row, 'CLOSE')}
                  >
                    <Button size="small" type="link">
                      {t('training.close')}
                    </Button>
                  </Popconfirm>
                )}
                {canDelete && row.status === 'DRAFT' && (
                  <Popconfirm
                    title={t('training.deleteConfirm')}
                    onConfirm={() => void onDelete(row)}
                  >
                    <Button size="small" type="link" danger>
                      {t('common.delete')}
                    </Button>
                  </Popconfirm>
                )}
              </Space>
            ),
          },
        ]}
      />

      <Modal
        title={t('training.create')}
        open={createOpen}
        confirmLoading={creating}
        onCancel={() => setCreateOpen(false)}
        onOk={() => form.submit()}
      >
        <Form form={form} layout="vertical" onFinish={onCreate} initialValues={{ mode: 'OFFLINE' }}>
          <Form.Item
            name="classCode"
            label={t('training.codeLabel')}
            rules={[{ required: true, message: t('training.codeRequired') }]}
          >
            <Input placeholder={t('training.codePlaceholder')} />
          </Form.Item>
          <Form.Item
            name="title"
            label={t('training.name')}
            rules={[{ required: true, message: t('training.nameRequired') }]}
          >
            <Input />
          </Form.Item>
          <Form.Item name="mode" label={t('training.mode')}>
            <Select
              options={Object.entries(TRAINING_MODE_TAG).map(([value, item]) => ({
                value,
                label: t(item.labelKey),
              }))}
            />
          </Form.Item>
          <Form.Item name="lecturer" label={t('training.lecturer')}>
            <Input />
          </Form.Item>
          <Form.Item
            name="period"
            label={t('training.period')}
            rules={[{ required: true, message: t('training.periodRequired') }]}
          >
            <DatePicker.RangePicker style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="location" label={t('training.location')}>
            <Input />
          </Form.Item>
          <Form.Item name="capacity" label={t('training.capacity')}>
            <InputNumber min={1} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} maxLength={500} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
