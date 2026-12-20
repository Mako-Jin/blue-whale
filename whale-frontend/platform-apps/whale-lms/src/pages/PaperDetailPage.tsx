// 试卷详情页：题目清单 + 规则抽题（可复现）+ 手工加题 + 发布 / 归档。
//
// 抽题口径与后端一致：不填 seed 时用试卷编码派生，重复生成得到同一套题；
// 填新 seed 才重新洗牌。候选不足时后端直接报错，不会少抽补齐。
// 发布后题目冻结（仅草稿可增删题目）。

import { parseEntityId } from '@bluewhale/whale-common-tools';
import {
  Button,
  Descriptions,
  Empty,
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
import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { hasPermission } from '../api/client';
import {
  addPaperQuestion,
  archivePaper,
  generatePaper,
  paperDetail,
  publishPaper,
  removePaperQuestion,
  type PaperDetail,
  type PaperQuestionItem,
} from '../api/paper';
import { useI18n } from '../i18n';
import { PUBLISH_STATUS, QUESTION_TYPE_LABEL_KEYS, tagOf } from '../utils/tag';

/** 抽题表单值 */
interface GenerateValues {
  category?: string;
  type?: string;
  difficulty?: string;
  count: number;
  score?: number;
  seed?: string;
}

/** 加题表单值 */
interface AddValues {
  questionId: string;
  score?: number;
}

export default function PaperDetailPage() {
  const { id: idParam = '' } = useParams();
  const id = parseEntityId(idParam);
  const navigate = useNavigate();
  const { t } = useI18n();
  const [generateForm] = Form.useForm<GenerateValues>();
  const [addForm] = Form.useForm<AddValues>();

  const [detail, setDetail] = useState<PaperDetail | null>(null);
  const [generateOpen, setGenerateOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const canUpdate = hasPermission('sys:lms:paper:update');
  const canPublish = hasPermission('sys:lms:paper:publish');

  const load = useCallback(async () => {
    if (!id) {
      return;
    }
    setDetail(await paperDetail(id));
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!detail) {
    return <Empty description={t('common.loading')} />;
  }

  const isDraft = detail.status === 'DRAFT';
  const statusTag = tagOf(PUBLISH_STATUS, detail.status, t);

  const onGenerate = async (values: GenerateValues) => {
    if (!id) {
      return;
    }
    setBusy(true);
    try {
      const result = await generatePaper(id, {
        seed: values.seed || undefined,
        rules: [
          {
            category: values.category || undefined,
            type: values.type || undefined,
            difficulty: values.difficulty || undefined,
            count: values.count,
            score: values.score || undefined,
          },
        ],
      });
      message.success(
        t('paper.generated', {
          picked: result.picked,
          count: result.questionCount,
          score: result.totalScore,
          seed: result.seed,
        }),
      );
      setGenerateOpen(false);
      generateForm.resetFields();
      await load();
    } finally {
      setBusy(false);
    }
  };

  const onAdd = async (values: AddValues) => {
    if (!id) {
      return;
    }
    setBusy(true);
    try {
      await addPaperQuestion(id, { questionId: values.questionId, score: values.score });
      message.success(t('paper.questionAdded'));
      setAddOpen(false);
      addForm.resetFields();
      await load();
    } finally {
      setBusy(false);
    }
  };

  const onRemove = async (questionId: number | string) => {
    if (!id) {
      return;
    }
    await removePaperQuestion(id, questionId);
    message.success(t('paper.questionRemoved'));
    await load();
  };

  const onPublish = async () => {
    if (!id) {
      return;
    }
    await publishPaper(id);
    message.success(t('paper.published'));
    await load();
  };

  const onArchive = async () => {
    if (!id) {
      return;
    }
    await archivePaper(id);
    message.success(t('paper.archivedMsg'));
    await load();
  };

  return (
    <div style={{ background: '#fff', padding: 16, borderRadius: 8 }}>
      <Space style={{ marginBottom: 12 }} wrap>
        <Button onClick={() => navigate('/paper')}>{t('paper.backToList')}</Button>
        <Typography.Title level={5} style={{ margin: 0 }}>
          {detail.title}
        </Typography.Title>
        <Tag color={statusTag.color}>{statusTag.label}</Tag>
        {canUpdate && isDraft && (
          <>
            <Button size="small" onClick={() => setAddOpen(true)}>
              {t('paper.addManual')}
            </Button>
            <Button size="small" type="primary" onClick={() => setGenerateOpen(true)}>
              {t('paper.generateByRule')}
            </Button>
          </>
        )}
        {canPublish && isDraft && (
          <Popconfirm title={t('paper.publishConfirm')} onConfirm={() => void onPublish()}>
            <Button size="small" type="primary">
              {t('paper.publish')}
            </Button>
          </Popconfirm>
        )}
        {canPublish && detail.status === 'PUBLISHED' && (
          <Popconfirm title={t('paper.archiveConfirm')} onConfirm={() => void onArchive()}>
            <Button size="small">{t('paper.archive')}</Button>
          </Popconfirm>
        )}
      </Space>

      <Descriptions bordered size="small" column={3} style={{ marginBottom: 16 }}>
        <Descriptions.Item label={t('paper.codeField')}>{detail.paperCode}</Descriptions.Item>
        <Descriptions.Item label={t('paper.duration')}>
          {t('paper.minutes', { minutes: detail.durationMinutes })}
        </Descriptions.Item>
        <Descriptions.Item label={t('paper.passScore')}>{detail.passScore}</Descriptions.Item>
        <Descriptions.Item label={t('paper.questionCount')}>
          {detail.questionCount}
        </Descriptions.Item>
        <Descriptions.Item label={t('paper.totalScore')}>{detail.totalScore}</Descriptions.Item>
        <Descriptions.Item label={t('paper.seed')}>{detail.seed ?? '-'}</Descriptions.Item>
      </Descriptions>

      <Typography.Title level={5} style={{ marginTop: 8 }}>
        {t('paper.questionList')}
      </Typography.Title>
      <Table<PaperQuestionItem>
        rowKey="questionId"
        size="small"
        dataSource={detail.questions ?? []}
        pagination={false}
        locale={{ emptyText: t('paper.emptyQuestions') }}
        columns={[
          { title: t('paper.sortNo'), dataIndex: 'sortNo', width: 70 },
          { title: t('paper.questionCode'), dataIndex: 'questionCode', width: 140 },
          {
            title: t('question.type'),
            dataIndex: 'type',
            width: 90,
            render: (value?: string) =>
              value
                ? QUESTION_TYPE_LABEL_KEYS[value]
                  ? t(QUESTION_TYPE_LABEL_KEYS[value])
                  : value
                : '-',
          },
          { title: t('question.stem'), dataIndex: 'stem', ellipsis: true },
          { title: t('question.score'), dataIndex: 'score', width: 80 },
          {
            title: t('paper.source'),
            dataIndex: 'source',
            width: 90,
            render: (value: string) =>
              value === 'RULE' ? (
                <Tag color="blue">{t('paper.sourceRule')}</Tag>
              ) : (
                <Tag>{t('paper.sourceManual')}</Tag>
              ),
          },
          {
            title: t('common.actions'),
            width: 90,
            render: (_, row) =>
              canUpdate && isDraft ? (
                <Popconfirm
                  title={t('paper.removeConfirm')}
                  onConfirm={() => void onRemove(row.questionId)}
                >
                  <Button size="small" type="link" danger>
                    {t('paper.remove')}
                  </Button>
                </Popconfirm>
              ) : null,
          },
        ]}
      />

      <Modal
        title={t('paper.generateTitle')}
        open={generateOpen}
        confirmLoading={busy}
        onCancel={() => setGenerateOpen(false)}
        onOk={() => generateForm.submit()}
      >
        <Form
          form={generateForm}
          layout="vertical"
          onFinish={onGenerate}
          initialValues={{ count: 5 }}
        >
          <Form.Item name="category" label={t('paper.categoryAny')}>
            <Input placeholder={t('question.categoryPlaceholder')} />
          </Form.Item>
          <Form.Item name="type" label={t('paper.typeAny')}>
            <Select
              allowClear
              options={Object.entries(QUESTION_TYPE_LABEL_KEYS).map(([value, key]) => ({
                value,
                label: t(key),
              }))}
            />
          </Form.Item>
          <Form.Item name="difficulty" label={t('paper.difficultyAny')}>
            <Select
              allowClear
              options={[
                { value: 'EASY', label: t('enum.easy') },
                { value: 'NORMAL', label: t('enum.normal') },
                { value: 'HARD', label: t('enum.hard') },
              ]}
            />
          </Form.Item>
          <Form.Item
            name="count"
            label={t('paper.count')}
            rules={[{ required: true, message: t('paper.countRequired') }]}
          >
            <InputNumber min={1} max={100} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="score" label={t('paper.scorePerQuestion')}>
            <InputNumber min={0.1} step={0.5} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="seed" label={t('paper.seedLabel')} extra={t('paper.seedExtra')}>
            <Input placeholder={t('paper.seedPlaceholder')} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={t('paper.addManual')}
        open={addOpen}
        confirmLoading={busy}
        onCancel={() => setAddOpen(false)}
        onOk={() => addForm.submit()}
      >
        <Form form={addForm} layout="vertical" onFinish={onAdd}>
          <Form.Item
            name="questionId"
            label={t('paper.questionId')}
            rules={[{ required: true, message: t('paper.questionIdRequired') }]}
          >
            <Input style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="score" label={t('paper.questionScore')}>
            <InputNumber min={0.1} step={0.5} style={{ width: '100%' }} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
