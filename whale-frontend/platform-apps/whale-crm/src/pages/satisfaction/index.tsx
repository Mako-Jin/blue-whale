// 满意度问卷：工单关闭后生成一次性令牌 / 追踪答卷 / 低分回访标记
import { useCallback, useEffect, useState } from 'react';
import {
  Button,
  Card,
  Col,
  Descriptions,
  Drawer,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Row,
  Select,
  Space,
  Statistic,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import type { TableProps } from 'antd';
import { hasPermission } from '../../utils/permission';
import {
  getSurvey,
  getSurveyStats,
  pageSurveys,
  revokeSurvey,
  sendSurvey,
  submitSurveyResponse,
  type SatisfactionSurveyView,
  type SurveyPageQuery,
  type SurveyResponseInput,
  type SurveyStatsView,
} from '../../api/service';
import {
  SURVEY_STATUS_COLOR,
  SURVEY_STATUS_LABEL_KEYS,
  enumOptions,
  formatDateTime,
  labelOf,
} from '../../utils/dict';
import { useI18n } from '../../i18n';
import { tt } from '../../i18n/t';

/** 筛选条件 */
interface SurveyFilterValues {
  ticketId?: number | null;
  status?: string;
}

/** 生成问卷表单值 */
interface SendFormValues {
  ticketId: number;
}

/** 答卷表单值 */
interface ResponseFormValues {
  token: string;
  score: number;
  speedScore?: number | null;
  attitudeScore?: number | null;
  professionalScore?: number | null;
  comment?: string;
}

/**
 * 读取错误文案。
 *
 * @param error 异常对象
 * @returns 可展示的错误信息
 */
function errorText(error: unknown): string {
  return error instanceof Error ? error.message : tt('common.failed');
}

interface SurveyDetailDrawerProps {
  surveyId: number | null;
  onClose: () => void;
}

/** 问卷详情抽屉 */
function SurveyDetailDrawer({ surveyId, onClose }: SurveyDetailDrawerProps) {
  const { t } = useI18n();
  const [detail, setDetail] = useState<SatisfactionSurveyView | null>(null);

  useEffect(() => {
    if (!surveyId) {
      setDetail(null);
      return;
    }
    let active = true;
    getSurvey(surveyId)
      .then((data) => {
        if (active) {
          setDetail(data);
        }
      })
      .catch((error: unknown) => {
        message.error(errorText(error));
      });
    return () => {
      active = false;
    };
  }, [surveyId]);

  return (
    <Drawer open={Boolean(surveyId)} title={t('cs.detailTitle')} width={640} onClose={onClose}>
      {detail && (
        <>
          <Descriptions bordered size="small" column={2}>
            <Descriptions.Item label={t('cs.surveyNo')} span={2}>
              {detail.surveyNo}
            </Descriptions.Item>
            <Descriptions.Item label={t('cs.ticketId')}>{detail.ticketId}</Descriptions.Item>
            <Descriptions.Item label={t('common.status')}>
              <Tag color={SURVEY_STATUS_COLOR[detail.status]}>
                {labelOf(SURVEY_STATUS_LABEL_KEYS, detail.status, t)}
              </Tag>
            </Descriptions.Item>
            <Descriptions.Item label={t('cs.sentAt')}>
              {formatDateTime(detail.sentAt)}
            </Descriptions.Item>
            <Descriptions.Item label={t('cs.validUntil')}>
              {formatDateTime(detail.expiresAt)}
            </Descriptions.Item>
            <Descriptions.Item label={t('cs.usedAt')}>
              {formatDateTime(detail.usedAt)}
            </Descriptions.Item>
          </Descriptions>
          {detail.response ? (
            <>
              <Typography.Text strong style={{ display: 'block', margin: '16px 0 8px' }}>
                {t('cs.response')}
              </Typography.Text>
              <Descriptions bordered size="small" column={2}>
                <Descriptions.Item label={t('cs.totalScore')}>
                  {detail.response.score ?? '-'}
                </Descriptions.Item>
                <Descriptions.Item label={t('cs.lowScore')}>
                  {detail.response.lowScore ? (
                    <Tag color="red">{t('cs.lowScore')}</Tag>
                  ) : (
                    <Tag color="green">{t('cs.normal')}</Tag>
                  )}
                </Descriptions.Item>
                <Descriptions.Item label={t('cs.speed')}>
                  {detail.response.speedScore ?? '-'}
                </Descriptions.Item>
                <Descriptions.Item label={t('cs.attitude')}>
                  {detail.response.attitudeScore ?? '-'}
                </Descriptions.Item>
                <Descriptions.Item label={t('cs.professional')}>
                  {detail.response.professionalScore ?? '-'}
                </Descriptions.Item>
                <Descriptions.Item label={t('cs.followUp')}>
                  {detail.response.followUpRequired ? (
                    <Tag color="orange">{t('cs.followUp')}</Tag>
                  ) : (
                    t('common.no')
                  )}
                </Descriptions.Item>
                <Descriptions.Item label={t('cs.comment')} span={2}>
                  {detail.response.comment || '-'}
                </Descriptions.Item>
              </Descriptions>
            </>
          ) : (
            <Typography.Text type="secondary" style={{ display: 'block', marginTop: 16 }}>
              {t('cs.noResponse')}
            </Typography.Text>
          )}
        </>
      )}
    </Drawer>
  );
}

/** 满意度问卷页 */
export default function SatisfactionPage() {
  const { t } = useI18n();
  const [filterForm] = Form.useForm<SurveyFilterValues>();
  const [sendForm] = Form.useForm<SendFormValues>();
  const [responseForm] = Form.useForm<ResponseFormValues>();
  const [rows, setRows] = useState<SatisfactionSurveyView[]>([]);
  const [stats, setStats] = useState<SurveyStatsView>({});
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState<SurveyPageQuery>({});
  const [page, setPage] = useState({ current: 1, size: 10 });
  const [sendOpen, setSendOpen] = useState(false);
  const [responseOpen, setResponseOpen] = useState(false);
  const [detailId, setDetailId] = useState<number | null>(null);
  const [issued, setIssued] = useState<SatisfactionSurveyView | null>(null);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [result, statsView] = await Promise.all([
        pageSurveys({ ...filters, current: page.current, size: page.size }),
        getSurveyStats(),
      ]);
      setRows(result.records);
      setTotal(Number(result.total));
      setStats(statsView);
    } catch (error) {
      message.error(errorText(error));
    } finally {
      setLoading(false);
    }
  }, [filters, page]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSearch = (values: SurveyFilterValues) => {
    setFilters({
      ticketId: values.ticketId ?? null,
      status: values.status || undefined,
    });
    setPage((prev) => ({ ...prev, current: 1 }));
  };

  const handleReset = () => {
    filterForm.resetFields();
    setFilters({});
    setPage((prev) => ({ ...prev, current: 1 }));
  };

  const handleSend = async () => {
    setSaving(true);
    try {
      const values = await sendForm.validateFields();
      const created = await sendSurvey({ ticketId: values.ticketId });
      setSendOpen(false);
      setIssued(created);
      message.success(t('cs.created', { no: created.surveyNo }));
      void loadData();
    } catch (error) {
      if (error instanceof Error) {
        message.error(errorText(error));
      }
    } finally {
      setSaving(false);
    }
  };

  const handleResend = (row: SatisfactionSurveyView) => {
    sendForm.setFieldsValue({ ticketId: row.ticketId });
    setSendOpen(true);
  };

  const handleSubmitResponse = async () => {
    setSaving(true);
    try {
      const values = await responseForm.validateFields();
      const payload: SurveyResponseInput = {
        token: values.token,
        score: values.score,
        speedScore: values.speedScore ?? null,
        attitudeScore: values.attitudeScore ?? null,
        professionalScore: values.professionalScore ?? null,
        comment: values.comment || undefined,
      };
      await submitSurveyResponse(payload);
      setResponseOpen(false);
      responseForm.resetFields();
      message.success(t('cs.submitted'));
      void loadData();
    } catch (error) {
      if (error instanceof Error) {
        message.error(errorText(error));
      }
    } finally {
      setSaving(false);
    }
  };

  const handleRevoke = async (row: SatisfactionSurveyView) => {
    try {
      await revokeSurvey(row.id);
      message.success(t('cs.voided'));
      void loadData();
    } catch (error) {
      message.error(errorText(error));
    }
  };

  const columns: TableProps<SatisfactionSurveyView>['columns'] = [
    { title: t('cs.surveyNo'), dataIndex: 'surveyNo', width: 210, fixed: 'left' },
    { title: t('cs.ticketId'), dataIndex: 'ticketId', width: 100 },
    {
      title: t('common.status'),
      dataIndex: 'status',
      width: 110,
      render: (value: string) => (
        <Tag color={SURVEY_STATUS_COLOR[value]}>{labelOf(SURVEY_STATUS_LABEL_KEYS, value, t)}</Tag>
      ),
    },
    {
      title: t('cs.totalScore'),
      dataIndex: ['response', 'score'],
      width: 90,
      render: (_: unknown, row) => row.response?.score ?? '-',
    },
    {
      title: t('cs.lowScoreFollowUp'),
      key: 'lowScore',
      width: 150,
      render: (_, row) => (
        <Space size={4}>
          {row.response?.lowScore ? <Tag color="red">{t('cs.lowScore')}</Tag> : null}
          {row.response?.followUpRequired ? <Tag color="orange">{t('cs.followUp')}</Tag> : null}
          {!row.response?.lowScore && !row.response?.followUpRequired ? '-' : null}
        </Space>
      ),
    },
    {
      title: t('cs.comment'),
      dataIndex: ['response', 'comment'],
      width: 240,
      ellipsis: true,
      render: (value?: string | null) => value || '-',
    },
    {
      title: t('cs.sentAt'),
      dataIndex: 'sentAt',
      width: 180,
      render: (value?: string | null) => formatDateTime(value),
    },
    {
      title: t('cs.validUntil'),
      dataIndex: 'expiresAt',
      width: 180,
      render: (value?: string | null) => formatDateTime(value),
    },
    {
      title: t('common.actions'),
      key: 'action',
      fixed: 'right',
      width: 280,
      render: (_, row) => (
        <Space size={0} wrap>
          <Button size="small" type="link" onClick={() => setDetailId(row.id)}>
            {t('cs.detail')}
          </Button>
          {hasPermission('sys:crm:survey:manage') && (
            <Button size="small" type="link" onClick={() => handleResend(row)}>
              {t('cs.resend')}
            </Button>
          )}
          {hasPermission('sys:crm:survey:manage') && row.status === 'SENT' && (
            <Button
              size="small"
              type="link"
              onClick={() => {
                responseForm.resetFields();
                setResponseOpen(true);
              }}
            >
              {t('cs.record')}
            </Button>
          )}
          {hasPermission('sys:crm:survey:manage') && row.status === 'SENT' && (
            <Popconfirm
              title={t('cs.voidTitle')}
              description={t('cs.voidDesc')}
              onConfirm={() => void handleRevoke(row)}
            >
              <Button size="small" type="link" danger>
                {t('cs.void')}
              </Button>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  return (
    <Card
      title={t('cs.title')}
      extra={
        hasPermission('sys:crm:survey:manage') && (
          <Button type="primary" onClick={() => setSendOpen(true)}>
            {t('cs.generate')}
          </Button>
        )
      }
    >
      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col span={5}>
          <Statistic title={t('cs.sentCount')} value={stats.sentCount ?? 0} />
        </Col>
        <Col span={5}>
          <Statistic title={t('cs.usedCount')} value={stats.usedCount ?? 0} />
        </Col>
        <Col span={5}>
          <Statistic title={t('cs.avgScore')} value={stats.averageScore ?? 0} precision={2} />
        </Col>
        <Col span={5}>
          <Statistic title={t('cs.lowScoreCount')} value={stats.lowScoreCount ?? 0} />
        </Col>
        <Col span={4}>
          <Statistic title={t('cs.followUp')} value={stats.followUpCount ?? 0} />
        </Col>
      </Row>

      <Form
        form={filterForm}
        layout="inline"
        onFinish={handleSearch}
        style={{ marginBottom: 16, rowGap: 12 }}
      >
        <Form.Item name="ticketId">
          <InputNumber
            min={1}
            precision={0}
            placeholder={t('cs.ticketId')}
            style={{ width: 140 }}
          />
        </Form.Item>
        <Form.Item name="status">
          <Select
            placeholder={t('common.status')}
            allowClear
            style={{ width: 130 }}
            options={enumOptions(SURVEY_STATUS_LABEL_KEYS, t)}
          />
        </Form.Item>
        <Form.Item>
          <Space>
            <Button type="primary" htmlType="submit">
              {t('common.search')}
            </Button>
            <Button onClick={handleReset}>{t('common.reset')}</Button>
          </Space>
        </Form.Item>
      </Form>

      <Table<SatisfactionSurveyView>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={rows}
        scroll={{ x: 1500 }}
        pagination={{
          current: page.current,
          pageSize: page.size,
          total,
          showSizeChanger: true,
          showTotal: (count) => t('common.total', { count }),
          onChange: (current, size) => setPage({ current, size }),
        }}
      />
      <Typography.Text type="secondary" style={{ display: 'block', marginTop: 12 }}>
        {t('cs.footnote')}
      </Typography.Text>

      <SurveyDetailDrawer surveyId={detailId} onClose={() => setDetailId(null)} />

      <Modal
        open={sendOpen}
        title={t('cs.generate')}
        confirmLoading={saving}
        okText={t('cs.generateOk')}
        cancelText={t('common.cancel')}
        onOk={() => void handleSend()}
        onCancel={() => setSendOpen(false)}
        destroyOnClose
      >
        <Form form={sendForm} layout="vertical" preserve={false}>
          <Form.Item
            name="ticketId"
            label={t('cs.ticketId')}
            rules={[{ required: true, message: t('cs.requiredTicketId') }]}
          >
            <InputNumber min={1} precision={0} style={{ width: '100%' }} />
          </Form.Item>
          <Typography.Text type="secondary">{t('cs.generateHint')}</Typography.Text>
        </Form>
      </Modal>

      <Modal
        open={issued !== null}
        title={t('cs.tokenTitle')}
        okText={t('common.close')}
        cancelButtonProps={{ style: { display: 'none' } }}
        onOk={() => setIssued(null)}
        onCancel={() => setIssued(null)}
      >
        {issued && (
          <Space direction="vertical" style={{ width: '100%' }}>
            <Typography.Text>{t('cs.surveyNoValue', { no: issued.surveyNo })}</Typography.Text>
            <Input readOnly value={issued.token ?? ''} />
            <Typography.Text type="secondary">{t('cs.tokenHint')}</Typography.Text>
          </Space>
        )}
      </Modal>

      <Modal
        open={responseOpen}
        title={t('cs.recordTitle')}
        confirmLoading={saving}
        okText={t('common.submit')}
        cancelText={t('common.cancel')}
        onOk={() => void handleSubmitResponse()}
        onCancel={() => setResponseOpen(false)}
        destroyOnClose
      >
        <Form form={responseForm} layout="vertical" preserve={false}>
          <Form.Item
            name="token"
            label={t('cs.token')}
            rules={[{ required: true, message: t('cs.requiredToken') }]}
          >
            <Input maxLength={128} />
          </Form.Item>
          <Space size={12} style={{ display: 'flex' }}>
            <Form.Item
              name="score"
              label={t('cs.totalScoreRange')}
              rules={[{ required: true, message: t('cs.requiredTotalScore') }]}
              style={{ flex: 1 }}
            >
              <InputNumber min={1} max={5} precision={0} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="speedScore" label={t('cs.speed')} style={{ flex: 1 }}>
              <InputNumber min={1} max={5} precision={0} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="attitudeScore" label={t('cs.attitude')} style={{ flex: 1 }}>
              <InputNumber min={1} max={5} precision={0} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="professionalScore" label={t('cs.professional')} style={{ flex: 1 }}>
              <InputNumber min={1} max={5} precision={0} style={{ width: '100%' }} />
            </Form.Item>
          </Space>
          <Form.Item name="comment" label={t('cs.comment')}>
            <Input.TextArea rows={3} maxLength={2000} showCount />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
