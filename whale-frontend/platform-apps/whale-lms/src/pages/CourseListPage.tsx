// 课程管理列表页：分页 / 关键字检索 / 状态筛选 / 新建 / 发布·归档 / 删除。
//
// 权限码与基座菜单对齐（migration-5.87-lms-m0.sql：sys:lms:course:*）。

import { Button, Form, Input, Modal, Popconfirm, Select, Space, Table, Tag, message } from 'antd';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  changeCourseStatus,
  createCourse,
  deleteCourse,
  pageCourses,
  type CourseItem,
} from '../api/course';
import { hasPermission } from '../api/client';
import { useI18n } from '../i18n';
import { PUBLISH_STATUS, tagOf } from '../utils/tag';

/** 列表行 */
interface Row extends CourseItem {
  key: string;
}

export default function CourseListPage() {
  const navigate = useNavigate();
  const { t } = useI18n();
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [filters, setFilters] = useState<{ keyword?: string; status?: string }>({});
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);

  const canManage = hasPermission('sys:lms:course:create');
  const canStatus = hasPermission('sys:lms:course:status');
  const canDelete = hasPermission('sys:lms:course:delete');

  const load = useCallback(
    async (page = current, query = filters) => {
      setLoading(true);
      try {
        const data = await pageCourses({ ...query, current: page, size: 10 });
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

  const onCreate = async (values: {
    courseCode?: string;
    title: string;
    category?: string;
    lecturer?: string;
  }) => {
    setCreating(true);
    try {
      await createCourse(values);
      message.success(t('course.created'));
      setCreateOpen(false);
      form.resetFields();
      await load(1, filters);
    } finally {
      setCreating(false);
    }
  };

  const onStatus = async (row: Row, action: 'PUBLISH' | 'ARCHIVE') => {
    await changeCourseStatus(row.id, action);
    message.success(action === 'PUBLISH' ? t('course.published') : t('course.archived'));
    refresh();
  };

  const onDelete = async (row: Row) => {
    await deleteCourse(row.id);
    message.success(t('course.deleted'));
    refresh();
  };

  return (
    <div style={{ background: '#fff', padding: 16, borderRadius: 8 }}>
      <Space style={{ marginBottom: 12 }} wrap>
        <Input.Search
          placeholder={t('course.searchPlaceholder')}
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
          onChange={(status) => {
            const next = { ...filters, status: status || undefined };
            setFilters(next);
            void load(1, next);
          }}
        />
        {canManage && (
          <Button type="primary" onClick={() => setCreateOpen(true)}>
            {t('course.create')}
          </Button>
        )}
      </Space>

      <Table<Row>
        rowKey="key"
        loading={loading}
        dataSource={rows}
        pagination={{ current, total, pageSize: 10, onChange: (page) => void load(page, filters) }}
        columns={[
          { title: t('course.code'), dataIndex: 'courseCode', width: 140 },
          {
            title: t('course.name'),
            dataIndex: 'title',
            render: (text: string, row) => (
              <a onClick={() => navigate(`/course/${row.id}`)}>{text}</a>
            ),
          },
          { title: t('course.category'), dataIndex: 'category', width: 120 },
          { title: t('course.lecturer'), dataIndex: 'lecturer', width: 120 },
          {
            title: t('common.status'),
            dataIndex: 'status',
            width: 100,
            render: (status: string) => {
              const tag = tagOf(PUBLISH_STATUS, status, t);
              return <Tag color={tag.color}>{tag.label}</Tag>;
            },
          },
          {
            title: t('common.actions'),
            width: 260,
            render: (_, row) => (
              <Space size="small">
                <Button size="small" type="link" onClick={() => navigate(`/course/${row.id}`)}>
                  {t('common.detail')}
                </Button>
                {canStatus && row.status === 'DRAFT' && (
                  <Popconfirm
                    title={t('course.publishConfirm')}
                    onConfirm={() => void onStatus(row, 'PUBLISH')}
                  >
                    <Button size="small" type="link">
                      {t('course.publish')}
                    </Button>
                  </Popconfirm>
                )}
                {canStatus && row.status === 'PUBLISHED' && (
                  <Popconfirm
                    title={t('course.archiveConfirm')}
                    onConfirm={() => void onStatus(row, 'ARCHIVE')}
                  >
                    <Button size="small" type="link">
                      {t('course.archive')}
                    </Button>
                  </Popconfirm>
                )}
                {canDelete && row.status !== 'PUBLISHED' && (
                  <Popconfirm
                    title={t('course.deleteConfirm')}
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
        title={t('course.create')}
        open={createOpen}
        confirmLoading={creating}
        onCancel={() => setCreateOpen(false)}
        onOk={() => form.submit()}
      >
        <Form form={form} layout="vertical" onFinish={onCreate}>
          <Form.Item
            name="courseCode"
            label={t('course.code')}
            rules={[{ required: true, message: t('course.codeRequired') }]}
          >
            <Input placeholder={t('course.codePlaceholder')} />
          </Form.Item>
          <Form.Item
            name="title"
            label={t('course.name')}
            rules={[{ required: true, message: t('course.nameRequired') }]}
          >
            <Input />
          </Form.Item>
          <Form.Item name="category" label={t('course.category')}>
            <Input />
          </Form.Item>
          <Form.Item name="lecturer" label={t('course.lecturer')}>
            <Input />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
