// 判分页：待判队列 + 判分抽屉。
//
// 只有主观题可填分：客观题在交卷时已按标准答案判完，界面把它标成「自动判分」
// 并禁用输入，避免教师误以为可以改分（后端也会拒绝并返回 42049）。
// 每次提交都会生成新的成绩版本，重判同样走这里，备注里写清原因即可。

import {
  Button,
  Card,
  Descriptions,
  Drawer,
  Empty,
  Input,
  InputNumber,
  Space,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import { useCallback, useEffect, useState } from 'react';
import { hasPermission } from '../api/client';
import {
  gradeDetail,
  pendingGrades,
  submitGrade,
  type AttemptItem,
  type GradeDetail,
} from '../api/exam';
import { useI18n } from '../i18n';
import { questionTypeLabel } from '../utils/tag';

/** 列表行 */
interface Row extends AttemptItem {
  key: string;
}

export default function GradePage() {
  const { t } = useI18n();
  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [detail, setDetail] = useState<GradeDetail | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [scores, setScores] = useState<Record<number, number>>({});
  const [remark, setRemark] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const canGrade = hasPermission('sys:lms:grade:submit');

  const load = useCallback(
    async (page = current) => {
      setLoading(true);
      try {
        const data = await pendingGrades({ current: page, size: 10 });
        setRows((data.records ?? []).map((item) => ({ ...item, key: String(item.id) })));
        setTotal(data.total ?? 0);
        setCurrent(page);
      } finally {
        setLoading(false);
      }
    },
    [current],
  );

  useEffect(() => {
    void load(1);
    // 首次加载
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openDetail = async (row: Row) => {
    const data = await gradeDetail(row.id);
    setDetail(data);
    const initial: Record<number, number> = {};
    data.answers.forEach((item) => {
      if (!item.objective) {
        initial[item.questionId] = item.score ?? 0;
      }
    });
    setScores(initial);
    setRemark('');
    setDetailOpen(true);
  };

  const onSubmit = async () => {
    if (!detail) {
      return;
    }
    const items = Object.entries(scores).map(([questionId, score]) => ({
      questionId: Number(questionId),
      score,
    }));
    if (items.length === 0) {
      message.warning(t('grade.noSubjects'));
      return;
    }
    setSubmitting(true);
    try {
      await submitGrade(detail.attemptId, { items, remark: remark || undefined });
      message.success(t('grade.submitted'));
      setDetailOpen(false);
      await load(current);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ background: '#fff', padding: 16, borderRadius: 8 }}>
      <Space style={{ marginBottom: 12 }}>
        <Typography.Title level={5} style={{ margin: 0 }}>
          {t('grade.title')}
        </Typography.Title>
        <Button size="small" onClick={() => void load(current)}>
          {t('common.refresh')}
        </Button>
      </Space>

      <Table<Row>
        rowKey="key"
        loading={loading}
        dataSource={rows}
        pagination={{ current, total, pageSize: 10, onChange: (page) => void load(page) }}
        columns={[
          { title: t('grade.student'), dataIndex: 'username', width: 140 },
          { title: t('grade.exam'), dataIndex: 'examTitle' },
          { title: t('grade.attemptNo'), dataIndex: 'attemptNo', width: 90 },
          { title: t('grade.submittedAt'), dataIndex: 'submittedAt', width: 180 },
          { title: t('grade.switchCount'), dataIndex: 'switchCount', width: 80 },
          { title: t('grade.objectiveScore'), dataIndex: 'objectiveScore', width: 90 },
          {
            title: t('grade.pending'),
            dataIndex: 'pendingGradeCount',
            width: 90,
            render: (value: number) => (
              <Tag color={value > 0 ? 'orange' : 'green'}>
                {t('grade.pendingCount', { count: value ?? 0 })}
              </Tag>
            ),
          },
          {
            title: t('common.actions'),
            width: 120,
            render: (_, row) => (
              <Button
                size="small"
                type="link"
                disabled={!canGrade}
                onClick={() => void openDetail(row)}
              >
                {t('grade.grade')}
              </Button>
            ),
          },
        ]}
      />

      <Drawer
        title={detail ? t('grade.drawerTitle', { name: detail.username ?? '' }) : t('grade.grade')}
        width={720}
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        extra={
          <Space>
            <Button onClick={() => setDetailOpen(false)}>{t('common.cancel')}</Button>
            <Button type="primary" loading={submitting} onClick={() => void onSubmit()}>
              {t('grade.submitGrade')}
            </Button>
          </Space>
        }
      >
        {!detail ? (
          <Empty />
        ) : (
          <>
            <Descriptions column={2} size="small" style={{ marginBottom: 12 }}>
              <Descriptions.Item label={t('grade.exam')}>{detail.examTitle}</Descriptions.Item>
              <Descriptions.Item label={t('grade.attemptNoLabel')}>
                {detail.attemptNo}
              </Descriptions.Item>
              <Descriptions.Item label={t('grade.submittedAt')}>
                {detail.submittedAt}
              </Descriptions.Item>
              <Descriptions.Item label={t('grade.switchCountLabel')}>
                {detail.switchCount ?? 0}
              </Descriptions.Item>
              <Descriptions.Item label={t('grade.objectiveScoreLabel')}>
                {detail.objectiveScore ?? 0}
              </Descriptions.Item>
              <Descriptions.Item label={t('grade.pendingLabel')}>
                {detail.pendingGradeCount}
              </Descriptions.Item>
            </Descriptions>

            {detail.answers.map((item, index) => (
              <Card key={item.questionId} size="small" style={{ marginBottom: 8 }} type="inner">
                <Space style={{ marginBottom: 6 }} wrap>
                  <Tag>{questionTypeLabel(item.type, t)}</Tag>
                  <Typography.Text strong>
                    {index + 1}. {item.stem}
                  </Typography.Text>
                  <Typography.Text type="secondary">
                    {t('grade.maxScore', { max: item.maxScore })}
                  </Typography.Text>
                </Space>
                <Descriptions column={1} size="small">
                  <Descriptions.Item label={t('grade.studentAnswer')}>
                    {item.answer || t('exam.unanswered')}
                  </Descriptions.Item>
                  <Descriptions.Item label={t('grade.standardAnswer')}>
                    {item.standardAnswer || t('grade.noStandardAnswer')}
                  </Descriptions.Item>
                </Descriptions>
                <Space>
                  <Typography.Text>{t('grade.questionScore')}</Typography.Text>
                  {item.objective ? (
                    <Tag color="green">{t('grade.autoGraded', { score: item.score ?? 0 })}</Tag>
                  ) : (
                    <InputNumber
                      min={0}
                      max={item.maxScore}
                      step={0.5}
                      value={scores[item.questionId] ?? 0}
                      onChange={(value) =>
                        setScores((prev) => ({ ...prev, [item.questionId]: Number(value ?? 0) }))
                      }
                    />
                  )}
                </Space>
              </Card>
            ))}

            <Input.TextArea
              rows={2}
              maxLength={500}
              placeholder={t('grade.remarkPlaceholder')}
              value={remark}
              onChange={(event) => setRemark(event.target.value)}
            />
          </>
        )}
      </Drawer>
    </div>
  );
}
