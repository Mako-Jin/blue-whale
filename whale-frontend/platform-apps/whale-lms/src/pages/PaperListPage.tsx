// 试卷列表页：分页 / 关键字检索 / 状态筛选 / 新建 / 发布 / 删除。
//
// 权限码与 migration-5.87-lms-m3a.sql 对齐（sys:lms:paper:*）。
// 口径：仅草稿可编辑题目与删除；发布需至少 1 题且及格分不超总分。

import {
  Button,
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
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { hasPermission } from '../api/client';
import { createPaper, deletePaper, pagePapers, publishPaper, type PaperItem } from '../api/paper';
import { useI18n } from '../i18n';
import { PUBLISH_STATUS, tagOf } from '../utils/tag';

/** 列表行 */
interface Row extends PaperItem {
  key: string;
}

/** 新建表单值 */
interface CreateValues {
  paperCode: string;
  title: string;
  durationMinutes: number;
  passScore?: number;
  remark?: string;
}

export default function PaperListPage() {
  const navigate = useNavigate();
  const { t } = useI18n();
  const [form] = Form.useForm<CreateValues>();
  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [filters, setFilters] = useState<{ keyword?: string; status?: string }>({});
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);

  const canCreate = hasPermission('sys:lms:paper:create');
  const canPublish = hasPermission('sys:lms:paper:publish');
  const canDelete = hasPermission('sys:lms:paper:delete');

  const load = useCallback(
    async (page = current, query = filters) => {
      setLoading(true);
      try {
        const data = await pagePapers({ ...query, current: page, size: 10 });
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
      await createPaper({
        paperCode: values.paperCode,
        title: values.title,
        durationMinutes: values.durationMinutes,
        passScore: values.passScore,
        remark: values.remark,
      });
      message.success(t('paper.created'));
      setCreateOpen(false);
      form.resetFields();
      await load(1, filters);
    } finally {
      setCreating(false);
    }
  };

  const onPublish = async (row: Row) => {
    await publishPaper(row.id);
    message.success(t('paper.published'));
    refresh();
  };

  const onDelete = async (row: Row) => {
    await deletePaper(row.id);
    message.success(t('paper.deleted'));
    refresh();
  };

  return (
    <div style={{ background: '#fff', padding: 16, borderRadius: 8 }}>
      <Space style={{ marginBottom: 12 }} wrap>
        <Input.Search
          placeholder={t('paper.searchPlaceholder')}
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
          options={Object.entries(PUBLISH_STATUS).map(([value, item]) => ({
            value,
            label: t(item.labelKey),
          }))}
          onChange={(value) => {
            const next = { ...filters, status: value || undefined };
            setFilters(next);
            void load(1, next);
          }}
        />
        {canCreate && (
          <Button type="primary" onClick={() => setCreateOpen(true)}>
            {t('paper.create')}
          </Button>
        )}
      </Space>

      <Table<Row>
        rowKey="key"
        loading={loading}
        dataSource={rows}
        pagination={{ current, total, pageSize: 10, onChange: (page) => void load(page, filters) }}
        columns={[
          { title: t('paper.code'), dataIndex: 'paperCode', width: 140 },
          {
            title: t('paper.name'),
            dataIndex: 'title',
            render: (text: string, row) => (
              <a onClick={() => navigate(`/paper/${row.id}`)}>{text}</a>
            ),
          },
          { title: t('paper.durationMinutes'), dataIndex: 'durationMinutes', width: 110 },
          { title: t('paper.questionCount'), dataIndex: 'questionCount', width: 80 },
          { title: t('paper.totalScore'), dataIndex: 'totalScore', width: 90 },
          { title: t('paper.passScore'), dataIndex: 'passScore', width: 90 },
          {
            title: t('common.status'),
            dataIndex: 'status',
            width: 100,
            render: (value: string) => {
              const tag = tagOf(PUBLISH_STATUS, value, t);
              return <Tag color={tag.color}>{tag.label}</Tag>;
            },
          },
          {
            title: t('common.actions'),
            width: 220,
            render: (_, row) => (
              <Space size="small">
                <Button size="small" type="link" onClick={() => navigate(`/paper/${row.id}`)}>
                  {t('common.detail')}
                </Button>
                {canPublish && row.status === 'DRAFT' && (
                  <Popconfirm
                    title={t('paper.publishConfirm')}
                    onConfirm={() => void onPublish(row)}
                  >
                    <Button size="small" type="link">
                      {t('paper.publish')}
                    </Button>
                  </Popconfirm>
                )}
                {canDelete && row.status === 'DRAFT' && (
                  <Popconfirm title={t('paper.deleteConfirm')} onConfirm={() => void onDelete(row)}>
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
        title={t('paper.create')}
        open={createOpen}
        confirmLoading={creating}
        onCancel={() => setCreateOpen(false)}
        onOk={() => form.submit()}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={onCreate}
          initialValues={{ durationMinutes: 60, passScore: 60 }}
        >
          <Form.Item
            name="paperCode"
            label={t('paper.codeLabel')}
            rules={[{ required: true, message: t('paper.codeRequired') }]}
          >
            <Input placeholder={t('paper.codePlaceholder')} />
          </Form.Item>
          <Form.Item
            name="title"
            label={t('paper.name')}
            rules={[{ required: true, message: t('paper.nameRequired') }]}
          >
            <Input />
          </Form.Item>
          <Form.Item
            name="durationMinutes"
            label={t('paper.examDuration')}
            rules={[{ required: true, message: t('paper.durationRequired') }]}
          >
            <InputNumber min={1} max={600} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item
            name="passScore"
            label={t('paper.passScore')}
            extra={t('paper.passScoreExtra')}
          >
            <InputNumber min={0} step={0.5} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} maxLength={500} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
