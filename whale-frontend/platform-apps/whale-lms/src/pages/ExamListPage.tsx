// 考试列表页：分页 / 筛选 / 新建 / 发布 / 结课 / 删除 + 学员进入作答。
//
// 口径与 migration-5.87-lms-m3b.sql 对齐（sys:lms:exam:*、sys:lms:attempt:*）。
// 考试只能引用「已发布」试卷：下拉只列已发布卷，服务端也会再校验一次。
// 学员端看不到草稿考试（后端按角色强制过滤 status=PUBLISHED）。

import {
  Button,
  Checkbox,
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
import dayjs, { type Dayjs } from 'dayjs';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { hasPermission } from '../api/client';
import {
  closeExam,
  createExam,
  deleteExam,
  pageExams,
  publishExam,
  startAttempt,
  type ExamItem,
  type ExamSaveBody,
} from '../api/exam';
import { pagePapers, type PaperItem } from '../api/paper';
import { useI18n } from '../i18n';
import { tagOf, type TagMeta } from '../utils/tag';

/** 状态展示映射：颜色 + 词条键，渲染时现翻 */
const STATUS_TAG: Record<string, TagMeta> = {
  DRAFT: { color: 'default', labelKey: 'enum.draft' },
  PUBLISHED: { color: 'green', labelKey: 'enum.published' },
  CLOSED: { color: 'orange', labelKey: 'enum.closed' },
};

/** 列表行 */
interface Row extends ExamItem {
  key: string;
}

/** 新建表单值 */
interface CreateValues {
  examCode: string;
  title: string;
  paperId: number;
  startTime: Dayjs;
  endTime: Dayjs;
  durationMinutes: number;
  maxAttempts: number;
  shuffle?: boolean;
  passScore?: number;
  switchLimit?: number;
  remark?: string;
}

/** 时间格式（后端 LocalDateTime） */
const TIME_FORMAT = 'YYYY-MM-DDTHH:mm:ss';

export default function ExamListPage() {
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
  const [papers, setPapers] = useState<PaperItem[]>([]);

  const canCreate = hasPermission('sys:lms:exam:create');
  const canPublish = hasPermission('sys:lms:exam:publish');
  const canDelete = hasPermission('sys:lms:exam:delete');
  const canAttempt = hasPermission('sys:lms:attempt:start');

  const load = useCallback(
    async (page = current, query = filters) => {
      setLoading(true);
      try {
        const data = await pageExams({ ...query, current: page, size: 10 });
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

  const openCreate = async () => {
    setCreateOpen(true);
    if (papers.length === 0) {
      const data = await pagePapers({ status: 'PUBLISHED', current: 1, size: 100 });
      setPapers(data.records ?? []);
    }
  };

  const onCreate = async (values: CreateValues) => {
    setCreating(true);
    try {
      const body: ExamSaveBody = {
        examCode: values.examCode,
        title: values.title,
        paperId: values.paperId,
        startTime: values.startTime.format(TIME_FORMAT),
        endTime: values.endTime.format(TIME_FORMAT),
        durationMinutes: values.durationMinutes,
        maxAttempts: values.maxAttempts,
        shuffle: values.shuffle,
        passScore: values.passScore,
        switchLimit: values.switchLimit,
        remark: values.remark,
      };
      await createExam(body);
      message.success(t('exam.created'));
      setCreateOpen(false);
      form.resetFields();
      await load(1, filters);
    } finally {
      setCreating(false);
    }
  };

  const onPublish = async (row: Row) => {
    await publishExam(row.id);
    message.success(t('exam.published'));
    void load(current, filters);
  };

  const onClose = async (row: Row) => {
    await closeExam(row.id);
    message.success(t('exam.closed'));
    void load(current, filters);
  };

  const onDelete = async (row: Row) => {
    await deleteExam(row.id);
    message.success(t('exam.deleted'));
    void load(current, filters);
  };

  const onAttempt = async (row: Row) => {
    const attemptId = await startAttempt(row.id);
    navigate(`/attempt/${attemptId}`);
  };

  return (
    <div style={{ background: '#fff', padding: 16, borderRadius: 8 }}>
      <Space style={{ marginBottom: 12 }} wrap>
        <Input.Search
          placeholder={t('exam.searchPlaceholder')}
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
          onChange={(value) => {
            const next = { ...filters, status: value || undefined };
            setFilters(next);
            void load(1, next);
          }}
        />
        {canCreate && (
          <Button type="primary" onClick={() => void openCreate()}>
            {t('exam.planTitle')}
          </Button>
        )}
        {hasPermission('sys:lms:attempt:submit') && (
          <Button onClick={() => navigate('/my-exam')}>{t('nav.myExam')}</Button>
        )}
      </Space>

      <Table<Row>
        rowKey="key"
        loading={loading}
        dataSource={rows}
        pagination={{ current, total, pageSize: 10, onChange: (page) => void load(page, filters) }}
        columns={[
          { title: t('exam.code'), dataIndex: 'examCode', width: 140 },
          { title: t('exam.name'), dataIndex: 'title' },
          { title: t('exam.durationMinutes'), dataIndex: 'durationMinutes', width: 110 },
          { title: t('exam.maxAttempts'), dataIndex: 'maxAttempts', width: 100 },
          { title: t('exam.passScore'), dataIndex: 'passScore', width: 90 },
          {
            title: t('exam.timeWindow'),
            width: 300,
            render: (_, row) => (
              <span>
                {dayjs(row.startTime).format('YYYY-MM-DD HH:mm')} ~{' '}
                {dayjs(row.endTime).format('YYYY-MM-DD HH:mm')}
              </span>
            ),
          },
          {
            title: t('common.status'),
            dataIndex: 'status',
            width: 100,
            render: (value: string) => {
              const tag = tagOf(STATUS_TAG, value, t);
              return <Tag color={tag.color}>{tag.label}</Tag>;
            },
          },
          {
            title: t('common.actions'),
            width: 260,
            render: (_, row) => (
              <Space size="small">
                {canAttempt && row.status === 'PUBLISHED' && (
                  <Button size="small" type="link" onClick={() => void onAttempt(row)}>
                    {t('exam.startAttempt')}
                  </Button>
                )}
                {canPublish && row.status === 'DRAFT' && (
                  <Popconfirm
                    title={t('exam.publishConfirm')}
                    onConfirm={() => void onPublish(row)}
                  >
                    <Button size="small" type="link">
                      {t('exam.publish')}
                    </Button>
                  </Popconfirm>
                )}
                {canPublish && row.status === 'PUBLISHED' && (
                  <Popconfirm title={t('exam.closeConfirm')} onConfirm={() => void onClose(row)}>
                    <Button size="small" type="link">
                      {t('exam.close')}
                    </Button>
                  </Popconfirm>
                )}
                {canDelete && row.status === 'DRAFT' && (
                  <Popconfirm title={t('exam.deleteConfirm')} onConfirm={() => void onDelete(row)}>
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
        title={t('exam.planTitle')}
        open={createOpen}
        width={620}
        confirmLoading={creating}
        onCancel={() => setCreateOpen(false)}
        onOk={() => form.submit()}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={onCreate}
          initialValues={{
            durationMinutes: 60,
            maxAttempts: 1,
            shuffle: true,
            passScore: 60,
            switchLimit: 0,
          }}
        >
          <Form.Item
            name="examCode"
            label={t('exam.examCode')}
            rules={[{ required: true, message: t('exam.examCodeRequired') }]}
          >
            <Input placeholder={t('exam.examCodePlaceholder')} />
          </Form.Item>
          <Form.Item
            name="title"
            label={t('exam.name')}
            rules={[{ required: true, message: t('exam.examNameRequired') }]}
          >
            <Input />
          </Form.Item>
          <Form.Item
            name="paperId"
            label={t('exam.paper')}
            rules={[{ required: true, message: t('exam.paperRequired') }]}
            extra={t('exam.paperExtra')}
          >
            <Select
              placeholder={t('exam.paperPlaceholder')}
              options={papers.map((item) => ({
                value: item.id,
                label: t('exam.paperOption', {
                  title: item.title,
                  count: item.questionCount,
                  score: item.totalScore,
                }),
              }))}
            />
          </Form.Item>
          <Space size="middle" style={{ display: 'flex' }}>
            <Form.Item
              name="startTime"
              label={t('exam.startTime')}
              rules={[{ required: true, message: t('exam.startTimeRequired') }]}
              style={{ flex: 1 }}
            >
              <DatePicker showTime style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item
              name="endTime"
              label={t('exam.endTime')}
              rules={[{ required: true, message: t('exam.endTimeRequired') }]}
              style={{ flex: 1 }}
            >
              <DatePicker showTime style={{ width: '100%' }} />
            </Form.Item>
          </Space>
          <Space size="middle" style={{ display: 'flex' }}>
            <Form.Item
              name="durationMinutes"
              label={t('exam.singleDuration')}
              rules={[{ required: true, message: t('exam.durationRequired') }]}
              style={{ flex: 1 }}
            >
              <InputNumber min={1} max={600} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item
              name="maxAttempts"
              label={t('exam.maxAttempts')}
              rules={[{ required: true, message: t('exam.attemptsRequired') }]}
              style={{ flex: 1 }}
            >
              <InputNumber min={1} max={20} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="passScore" label={t('exam.passScore')} style={{ flex: 1 }}>
              <InputNumber min={0} step={0.5} style={{ width: '100%' }} />
            </Form.Item>
          </Space>
          <Space size="middle" style={{ display: 'flex' }}>
            <Form.Item name="switchLimit" label={t('exam.switchLimit')} style={{ flex: 1 }}>
              <InputNumber min={0} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item
              name="shuffle"
              label={t('exam.shuffle')}
              valuePropName="checked"
              style={{ flex: 1 }}
            >
              <Checkbox>{t('exam.shuffleCheckbox')}</Checkbox>
            </Form.Item>
          </Space>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} maxLength={500} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
