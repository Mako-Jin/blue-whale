// 题库列表页：分页 / 关键字与条件筛选 / 新建与编辑（含选项）/ 启停 / 删除。
//
// 权限码与 migration-5.87-lms-m3a.sql 对齐（sys:lms:question:*）。
// 口径：草稿允许不完整；启用时后端强制校验选项与答案；被试卷引用的题不可删。

import {
  Button,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Space,
  Switch,
  Table,
  Tag,
  message,
} from 'antd';
import { useCallback, useEffect, useState } from 'react';
import { hasPermission } from '../api/client';
import {
  changeQuestionStatus,
  createQuestion,
  deleteQuestion,
  pageQuestions,
  updateQuestion,
  type QuestionItem,
  type QuestionPayload,
} from '../api/question';
import { useI18n } from '../i18n';
import { tagOf, type TagMeta } from '../utils/tag';

/** 题型展示映射：颜色 + 词条键，渲染时现翻 */
const TYPE_TAG: Record<string, TagMeta> = {
  SINGLE: { color: 'blue', labelKey: 'enum.single' },
  MULTIPLE: { color: 'geekblue', labelKey: 'enum.multiple' },
  JUDGE: { color: 'purple', labelKey: 'enum.judge' },
  SHORT_ANSWER: { color: 'orange', labelKey: 'enum.shortAnswer' },
};

/** 状态展示映射 */
const STATUS_TAG: Record<string, TagMeta> = {
  DRAFT: { color: 'default', labelKey: 'enum.draft' },
  ACTIVE: { color: 'green', labelKey: 'enum.questionActive' },
  DISABLED: { color: 'red', labelKey: 'enum.questionDisabled' },
};

/** 难度展示映射 */
const DIFFICULTY_TAG: Record<string, TagMeta> = {
  EASY: { color: 'green', labelKey: 'enum.easy' },
  NORMAL: { color: 'blue', labelKey: 'enum.normal' },
  HARD: { color: 'red', labelKey: 'enum.hard' },
};

/** 列表行 */
interface Row extends QuestionItem {
  key: string;
}

/** 编辑表单值 */
interface QuestionValues {
  questionCode: string;
  category: string;
  type: string;
  difficulty?: string;
  tags?: string;
  stem: string;
  standardAnswer?: string;
  analysis?: string;
  defaultScore: number;
  options?: Array<{ optionKey: string; content: string }>;
  activate?: boolean;
}

export default function QuestionListPage() {
  const { t } = useI18n();
  const [form] = Form.useForm<QuestionValues>();
  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [filters, setFilters] = useState<{ keyword?: string; type?: string; status?: string }>({});
  const [editOpen, setEditOpen] = useState(false);
  const [editing, setEditing] = useState<Row | null>(null);
  const [saving, setSaving] = useState(false);

  const canCreate = hasPermission('sys:lms:question:create');
  const canUpdate = hasPermission('sys:lms:question:update');
  const canDelete = hasPermission('sys:lms:question:delete');

  const type = Form.useWatch('type', form);
  const needsOptions = type === 'SINGLE' || type === 'MULTIPLE';

  const load = useCallback(
    async (page = current, query = filters) => {
      setLoading(true);
      try {
        const data = await pageQuestions({ ...query, current: page, size: 10 });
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

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({ type: 'SINGLE', difficulty: 'NORMAL', defaultScore: 2, activate: false });
    setEditOpen(true);
  };

  const openEdit = (row: Row) => {
    setEditing(row);
    form.setFieldsValue({
      questionCode: row.questionCode,
      category: row.category,
      type: row.type,
      difficulty: row.difficulty,
      tags: (row.tags ?? []).join(','),
      stem: row.stem,
      standardAnswer: row.standardAnswer,
      analysis: row.analysis,
      defaultScore: row.defaultScore,
      options: row.options?.map((item) => ({ optionKey: item.optionKey, content: item.content })),
      activate: row.status === 'ACTIVE',
    });
    setEditOpen(true);
  };

  const onSubmit = async (values: QuestionValues) => {
    const payload: QuestionPayload = {
      questionCode: values.questionCode,
      category: values.category,
      type: values.type,
      difficulty: values.difficulty,
      tags: values.tags ? values.tags.split(/[,，\s]+/).filter(Boolean) : [],
      stem: values.stem,
      standardAnswer: values.standardAnswer,
      analysis: values.analysis,
      defaultScore: values.defaultScore,
      options:
        values.type === 'SINGLE' || values.type === 'MULTIPLE'
          ? (values.options ?? []).map((item, index) => ({ ...item, sortNo: index + 1 }))
          : [],
      activate: values.activate,
    };
    setSaving(true);
    try {
      if (editing) {
        await updateQuestion(editing.id, payload);
        message.success(t('question.updated'));
      } else {
        await createQuestion(payload);
        message.success(values.activate ? t('question.createdActive') : t('question.createdDraft'));
      }
      setEditOpen(false);
      form.resetFields();
      await load(1, filters);
    } finally {
      setSaving(false);
    }
  };

  const onToggle = async (row: Row) => {
    const action = row.status === 'ACTIVE' ? 'DISABLE' : 'ACTIVATE';
    await changeQuestionStatus(row.id, action);
    message.success(action === 'ACTIVATE' ? t('question.activated') : t('question.disabledMsg'));
    refresh();
  };

  const onDelete = async (row: Row) => {
    await deleteQuestion(row.id);
    message.success(t('question.deleted'));
    refresh();
  };

  return (
    <div style={{ background: '#fff', padding: 16, borderRadius: 8 }}>
      <Space style={{ marginBottom: 12 }} wrap>
        <Input.Search
          placeholder={t('question.searchPlaceholder')}
          allowClear
          style={{ width: 240 }}
          onSearch={(keyword) => {
            const next = { ...filters, keyword: keyword || undefined };
            setFilters(next);
            void load(1, next);
          }}
        />
        <Select
          placeholder={t('question.type')}
          allowClear
          style={{ width: 120 }}
          options={Object.entries(TYPE_TAG).map(([value, item]) => ({
            value,
            label: t(item.labelKey),
          }))}
          onChange={(value) => {
            const next = { ...filters, type: value || undefined };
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
          <Button type="primary" onClick={openCreate}>
            {t('question.create')}
          </Button>
        )}
      </Space>

      <Table<Row>
        rowKey="key"
        loading={loading}
        dataSource={rows}
        pagination={{ current, total, pageSize: 10, onChange: (page) => void load(page, filters) }}
        columns={[
          { title: t('question.code'), dataIndex: 'questionCode', width: 130 },
          {
            title: t('question.type'),
            dataIndex: 'type',
            width: 90,
            render: (value: string) => {
              const tag = tagOf(TYPE_TAG, value, t);
              return <Tag color={tag.color}>{tag.label}</Tag>;
            },
          },
          { title: t('question.category'), dataIndex: 'category', width: 120 },
          {
            title: t('question.difficulty'),
            dataIndex: 'difficulty',
            width: 80,
            render: (value: string) => tagOf(DIFFICULTY_TAG, value, t).label,
          },
          { title: t('question.stem'), dataIndex: 'stem', ellipsis: true },
          { title: t('question.score'), dataIndex: 'defaultScore', width: 70 },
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
            width: 200,
            render: (_, row) => (
              <Space size="small">
                {canUpdate && (
                  <Button size="small" type="link" onClick={() => openEdit(row)}>
                    {t('common.edit')}
                  </Button>
                )}
                {canUpdate && row.status !== 'DISABLED' && (
                  <Popconfirm
                    title={
                      row.status === 'ACTIVE'
                        ? t('question.disableConfirm')
                        : t('question.activateConfirm')
                    }
                    onConfirm={() => void onToggle(row)}
                  >
                    <Button size="small" type="link">
                      {row.status === 'ACTIVE' ? t('enum.disabled') : t('enum.enabled')}
                    </Button>
                  </Popconfirm>
                )}
                {canDelete && (
                  <Popconfirm
                    title={t('question.deleteConfirm')}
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
        title={editing ? t('question.editTitle') : t('question.create')}
        open={editOpen}
        confirmLoading={saving}
        width={720}
        onCancel={() => setEditOpen(false)}
        onOk={() => form.submit()}
      >
        <Form form={form} layout="vertical" onFinish={onSubmit}>
          <Space size="middle" style={{ display: 'flex' }}>
            <Form.Item
              name="questionCode"
              label={t('question.codeLabel')}
              style={{ flex: 1 }}
              rules={[{ required: true, message: t('question.codeRequired') }]}
            >
              <Input placeholder={t('question.codePlaceholder')} />
            </Form.Item>
            <Form.Item
              name="category"
              label={t('question.category')}
              style={{ flex: 1 }}
              rules={[{ required: true, message: t('question.categoryRequired') }]}
            >
              <Input placeholder={t('question.categoryPlaceholder')} />
            </Form.Item>
          </Space>
          <Space size="middle" style={{ display: 'flex' }}>
            <Form.Item
              name="type"
              label={t('question.type')}
              style={{ flex: 1 }}
              rules={[{ required: true, message: t('question.typeRequired') }]}
            >
              <Select
                options={Object.entries(TYPE_TAG).map(([value, item]) => ({
                  value,
                  label: t(item.labelKey),
                }))}
              />
            </Form.Item>
            <Form.Item name="difficulty" label={t('question.difficulty')} style={{ flex: 1 }}>
              <Select
                options={Object.entries(DIFFICULTY_TAG).map(([value, item]) => ({
                  value,
                  label: t(item.labelKey),
                }))}
              />
            </Form.Item>
            <Form.Item
              name="defaultScore"
              label={t('question.defaultScore')}
              style={{ width: 120 }}
              rules={[{ required: true, message: t('question.scoreRequired') }]}
            >
              <InputNumber min={0.1} step={0.5} style={{ width: '100%' }} />
            </Form.Item>
          </Space>
          <Form.Item
            name="stem"
            label={t('question.stem')}
            rules={[{ required: true, message: t('question.stemRequired') }]}
          >
            <Input.TextArea rows={3} maxLength={2000} />
          </Form.Item>
          {needsOptions && (
            <Form.List name="options">
              {(fields, { add, remove }) => (
                <Form.Item label={t('question.optionsLabel')}>
                  {fields.map((field) => (
                    <Space
                      key={field.key}
                      style={{ display: 'flex', marginBottom: 8 }}
                      align="baseline"
                    >
                      <Form.Item
                        name={[field.name, 'optionKey']}
                        rules={[{ required: true, message: t('question.optionKeyRequired') }]}
                        style={{ width: 80 }}
                      >
                        <Input placeholder="A" />
                      </Form.Item>
                      <Form.Item
                        name={[field.name, 'content']}
                        rules={[{ required: true, message: t('question.optionContentRequired') }]}
                        style={{ flex: 1, minWidth: 420 }}
                      >
                        <Input placeholder={t('question.optionContentPlaceholder')} />
                      </Form.Item>
                      <Button type="link" danger onClick={() => remove(field.name)}>
                        {t('common.delete')}
                      </Button>
                    </Space>
                  ))}
                  <Button type="dashed" onClick={() => add({ optionKey: '', content: '' })} block>
                    {t('question.addOption')}
                  </Button>
                </Form.Item>
              )}
            </Form.List>
          )}
          <Form.Item
            name="standardAnswer"
            label={
              type === 'MULTIPLE' ? t('question.standardAnswerMulti') : t('question.standardAnswer')
            }
            extra={type === 'JUDGE' ? t('question.judgeExtra') : t('question.answerExtra')}
          >
            <Input
              placeholder={
                type === 'MULTIPLE'
                  ? t('question.answerPlaceholderMulti')
                  : type === 'JUDGE'
                    ? 'TRUE'
                    : 'A'
              }
            />
          </Form.Item>
          <Form.Item name="analysis" label={t('question.analysis')}>
            <Input.TextArea rows={2} maxLength={2000} />
          </Form.Item>
          <Form.Item name="tags" label={t('question.tags')}>
            <Input placeholder={t('question.tagsPlaceholder')} />
          </Form.Item>
          <Form.Item
            name="activate"
            label={t('question.activateNow')}
            valuePropName="checked"
            extra={t('question.activateExtra')}
          >
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
