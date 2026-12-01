// 我的考试页：我的作答记录 + 我的成绩（按版本）。
//
// 作答记录里未交卷的可以直接点「继续作答」回到答题页——服务端对该场考试
// 会复用同一条未交卷记录，不会因为刷新页面多消耗一次作答次数。

import { Button, Space, Table, Tabs, Tag, Typography } from 'antd';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { myAttempts, myScores, type AttemptItem, type ScoreItem } from '../api/exam';
import { useI18n } from '../i18n';
import { tagOf, type TagMeta } from '../utils/tag';

/** 作答状态展示：颜色 + 词条键，渲染时现翻 */
const ATTEMPT_TAG: Record<string, TagMeta> = {
  IN_PROGRESS: { color: 'blue', labelKey: 'exam.attemptInProgress' },
  SUBMITTED: { color: 'orange', labelKey: 'exam.attemptSubmitted' },
  GRADED: { color: 'green', labelKey: 'exam.attemptGraded' },
  EXPIRED: { color: 'red', labelKey: 'exam.attemptExpired' },
};

/** 作答行 */
interface AttemptRow extends AttemptItem {
  key: string;
}

/** 成绩行 */
interface ScoreRow extends ScoreItem {
  key: string;
}

export default function MyExamPage() {
  const navigate = useNavigate();
  const { t } = useI18n();
  const [attempts, setAttempts] = useState<AttemptRow[]>([]);
  const [attemptTotal, setAttemptTotal] = useState(0);
  const [attemptPage, setAttemptPage] = useState(1);
  const [scores, setScores] = useState<ScoreRow[]>([]);
  const [scoreTotal, setScoreTotal] = useState(0);
  const [scorePage, setScorePage] = useState(1);
  const [loading, setLoading] = useState(false);

  const loadAttempts = useCallback(
    async (page = attemptPage) => {
      setLoading(true);
      try {
        const data = await myAttempts({ current: page, size: 10 });
        setAttempts((data.records ?? []).map((item) => ({ ...item, key: String(item.id) })));
        setAttemptTotal(data.total ?? 0);
        setAttemptPage(page);
      } finally {
        setLoading(false);
      }
    },
    [attemptPage],
  );

  const loadScores = useCallback(
    async (page = scorePage) => {
      setLoading(true);
      try {
        const data = await myScores({ current: page, size: 10 });
        setScores((data.records ?? []).map((item) => ({ ...item, key: String(item.id) })));
        setScoreTotal(data.total ?? 0);
        setScorePage(page);
      } finally {
        setLoading(false);
      }
    },
    [scorePage],
  );

  useEffect(() => {
    void loadAttempts(1);
    void loadScores(1);
    // 首次加载
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div style={{ background: '#fff', padding: 16, borderRadius: 8 }}>
      <Tabs
        items={[
          {
            key: 'attempt',
            label: t('exam.myAttempts'),
            children: (
              <Table<AttemptRow>
                rowKey="key"
                loading={loading}
                dataSource={attempts}
                pagination={{
                  current: attemptPage,
                  total: attemptTotal,
                  pageSize: 10,
                  onChange: (page) => void loadAttempts(page),
                }}
                columns={[
                  { title: t('exam.exam'), dataIndex: 'examTitle' },
                  { title: t('exam.attemptNo'), dataIndex: 'attemptNo', width: 90 },
                  { title: t('exam.startedAt'), dataIndex: 'startedAt', width: 180 },
                  {
                    title: t('common.status'),
                    dataIndex: 'status',
                    width: 120,
                    render: (value: string) => {
                      const tag = tagOf(ATTEMPT_TAG, value, t);
                      return <Tag color={tag.color}>{tag.label}</Tag>;
                    },
                  },
                  {
                    title: t('exam.score'),
                    dataIndex: 'totalScore',
                    width: 100,
                    render: (value: number | undefined) =>
                      value === undefined || value === null ? '-' : value,
                  },
                  {
                    title: t('common.actions'),
                    width: 140,
                    render: (_, row) => (
                      <Space size="small">
                        <Button
                          size="small"
                          type="link"
                          onClick={() => navigate(`/attempt/${row.id}`)}
                        >
                          {row.status === 'IN_PROGRESS'
                            ? t('exam.continueAttempt')
                            : t('exam.viewResult')}
                        </Button>
                      </Space>
                    ),
                  },
                ]}
              />
            ),
          },
          {
            key: 'score',
            label: t('exam.myScores'),
            children: (
              <Table<ScoreRow>
                rowKey="key"
                loading={loading}
                dataSource={scores}
                pagination={{
                  current: scorePage,
                  total: scoreTotal,
                  pageSize: 10,
                  onChange: (page) => void loadScores(page),
                }}
                columns={[
                  { title: t('exam.exam'), dataIndex: 'examTitle' },
                  {
                    title: t('exam.version'),
                    dataIndex: 'versionNo',
                    width: 90,
                    render: (value: number) => <Tag>v{value}</Tag>,
                  },
                  { title: t('exam.objectiveScore'), dataIndex: 'objectiveScore', width: 100 },
                  { title: t('exam.subjectiveScore'), dataIndex: 'subjectiveScore', width: 100 },
                  { title: t('exam.totalScore'), dataIndex: 'totalScore', width: 100 },
                  {
                    title: t('exam.passedLabel'),
                    dataIndex: 'passed',
                    width: 110,
                    render: (value: boolean) => (
                      <Tag color={value ? 'green' : 'red'}>
                        {value ? t('exam.pass') : t('exam.notPass')}
                      </Tag>
                    ),
                  },
                  { title: t('exam.gradedAt'), dataIndex: 'gradedAt', width: 180 },
                  { title: t('common.remark'), dataIndex: 'remark' },
                ]}
              />
            ),
          },
        ]}
      />
      <Typography.Paragraph type="secondary" style={{ marginTop: 12, marginBottom: 0 }}>
        {t('exam.versionNote')}
      </Typography.Paragraph>
    </div>
  );
}
