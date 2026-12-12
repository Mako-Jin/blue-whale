// 查询审计（M4）：渠道汇总 + 明细（含被拦截）+ 慢查询榜
//
// 审计只存摘要，页面展示摘要前 12 位便于比对，不回显 SQL 与参数原文。

import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  App as AntdApp,
  Card,
  Col,
  Input,
  Row,
  Select,
  Space,
  Statistic,
  Switch,
  Table,
  Tabs,
  Tag,
  Typography,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  pageQueryLogs,
  queryLogSummary,
  slowQueryLogs,
  type QueryLog,
  type QueryLogSummary,
} from '../api/bi';
import { errorText } from '../api/client';
import { useI18n, type MessageKey, type Translate } from '../i18n';

/** 渠道 → 词条键（模块级只存键，渲染期现翻，避免冻在首屏语言） */
const CHANNEL_KEYS: Record<string, MessageKey> = {
  ADMIN: 'querylog.channelAdmin',
  EMBED: 'querylog.channelEmbed',
  OPENAPI: 'querylog.channelOpenApi',
};

/** 摘要截断展示 */
function shortDigest(value?: string | null): string {
  return value ? `${value.slice(0, 12)}…` : '-';
}

/** 渠道编码转文案：未登记的渠道原样回显 */
function channelLabel(t: Translate, channel: string): string {
  const key = CHANNEL_KEYS[channel];
  return key ? t(key) : channel;
}

/** 渠道标签 */
function channelTag(t: Translate, channel: string) {
  const color = channel === 'EMBED' ? 'purple' : channel === 'OPENAPI' ? 'geekblue' : 'default';
  return <Tag color={color}>{channelLabel(t, channel)}</Tag>;
}

/** 查询审计页 */
export default function QueryLogPage() {
  const { t } = useI18n();
  const { message } = AntdApp.useApp();
  const [summary, setSummary] = useState<QueryLogSummary | null>(null);
  const [logs, setLogs] = useState<QueryLog[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [channel, setChannel] = useState<string | undefined>(undefined);
  const [blockedOnly, setBlockedOnly] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [slowLogs, setSlowLogs] = useState<QueryLog[]>([]);
  const [slowLoading, setSlowLoading] = useState(false);

  const loadSummary = useCallback(async () => {
    try {
      setSummary(await queryLogSummary(24));
    } catch (err) {
      message.error(errorText(err));
    }
  }, [message]);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const result = await pageQueryLogs({
        current: page,
        size: 10,
        channel,
        blocked: blockedOnly ? true : undefined,
        keyword,
      });
      setLogs(result.records ?? []);
      setTotal(Number(result.total ?? 0));
      setError(null);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setLoading(false);
    }
  }, [blockedOnly, channel, keyword, page]);

  const loadSlow = useCallback(async () => {
    setSlowLoading(true);
    try {
      setSlowLogs(await slowQueryLogs(20));
    } catch (err) {
      message.error(errorText(err));
    } finally {
      setSlowLoading(false);
    }
  }, [message]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  useEffect(() => {
    void loadSlow();
  }, [loadSlow]);

  const columns: ColumnsType<QueryLog> = [
    {
      title: t('querylog.columnTime'),
      dataIndex: 'createTime',
      width: 170,
      render: (value?: string | null) => (value ? value.replace('T', ' ').slice(0, 19) : '-'),
    },
    {
      title: t('querylog.columnChannel'),
      dataIndex: 'channel',
      width: 110,
      render: (value: string) => channelTag(t, value),
    },
    {
      title: t('querylog.columnDataset'),
      dataIndex: 'datasetId',
      width: 180,
      render: (value?: string | null) => value || '-',
    },
    {
      title: t('querylog.columnCost'),
      dataIndex: 'costMs',
      width: 110,
      sorter: (a, b) => Number(a.costMs ?? 0) - Number(b.costMs ?? 0),
      render: (value?: number | null) =>
        value === null || value === undefined ? '-' : t('querylog.costMs', { cost: value }),
    },
    {
      title: t('querylog.columnRows'),
      dataIndex: 'rowCount',
      width: 100,
      render: (value?: number | null) =>
        value === null || value === undefined ? '-' : t('querylog.rows', { rows: value }),
    },
    {
      title: t('querylog.columnUser'),
      dataIndex: 'userId',
      width: 140,
      render: (value?: string | null, record?: QueryLog) =>
        record?.anonymous ? <Tag>{t('querylog.columnAnonymous')}</Tag> : value || '-',
    },
    {
      title: t('querylog.columnIp'),
      dataIndex: 'clientIp',
      width: 140,
      render: (value?: string | null) => value || '-',
    },
    {
      title: t('querylog.columnDigest'),
      dataIndex: 'sqlDigest',
      width: 140,
      render: (value?: string | null) => (
        <Typography.Text code>{shortDigest(value)}</Typography.Text>
      ),
    },
    {
      title: t('querylog.columnResult'),
      key: 'result',
      width: 200,
      render: (_value, record) =>
        record.blockedReason ? (
          <Tag color="red" title={record.blockedReason}>
            {t('querylog.blockedTag')}
          </Tag>
        ) : (
          <Tag color="green">{t('querylog.allowed')}</Tag>
        ),
    },
    {
      title: t('querylog.columnBlockedReason'),
      dataIndex: 'blockedReason',
      render: (value?: string | null) => value || '-',
    },
  ];

  const slowColumns: ColumnsType<QueryLog> = [
    columns[0],
    columns[1],
    columns[2],
    columns[3],
    columns[4],
    {
      title: t('querylog.columnDigest'),
      dataIndex: 'sqlDigest',
      render: (value?: string | null) => (
        <Typography.Text code>{shortDigest(value)}</Typography.Text>
      ),
    },
  ];

  return (
    <div className="bi-page">
      <Typography.Title level={4}>{t('querylog.title')}</Typography.Title>
      <Typography.Paragraph type="secondary">{t('querylog.intro')}</Typography.Paragraph>
      {error ? <Alert type="error" showIcon message={error} style={{ marginBottom: 12 }} /> : null}
      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col span={6}>
          <Card>
            <Statistic title={t('querylog.summaryTotal')} value={Number(summary?.total ?? 0)} />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic title={t('querylog.summaryBlocked')} value={Number(summary?.blocked ?? 0)} />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic
              title={t('querylog.summaryAvgCost')}
              value={Number(summary?.avgCostMs ?? 0)}
              suffix="ms"
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Space direction="vertical" size={2}>
              {(summary?.channels ?? []).map((item) => (
                <Typography.Text key={item.channel}>
                  {t('querylog.channelTotal', {
                    channel: channelLabel(t, item.channel),
                    count: Number(item.total),
                  })}
                  {Number(item.blocked) > 0
                    ? t('querylog.blockedSuffix', { count: Number(item.blocked) })
                    : ''}
                </Typography.Text>
              ))}
            </Space>
          </Card>
        </Col>
      </Row>
      <Tabs
        items={[
          {
            key: 'list',
            label: t('querylog.tabList'),
            children: (
              <>
                <Space style={{ marginBottom: 12 }} wrap>
                  <Select
                    allowClear
                    value={channel}
                    placeholder={t('querylog.allChannel')}
                    style={{ width: 160 }}
                    onChange={(value) => {
                      setPage(1);
                      setChannel(value);
                    }}
                    options={[
                      { value: 'ADMIN', label: t('querylog.channelAdmin') },
                      { value: 'EMBED', label: t('querylog.channelEmbed') },
                      { value: 'OPENAPI', label: t('querylog.channelOpenApi') },
                    ]}
                  />
                  <Space size={6}>
                    <Switch
                      checked={blockedOnly}
                      onChange={(checked) => {
                        setPage(1);
                        setBlockedOnly(checked);
                      }}
                    />
                    <Typography.Text>{t('querylog.onlyBlocked')}</Typography.Text>
                  </Space>
                  <Input.Search
                    allowClear
                    placeholder={t('querylog.searchPlaceholder')}
                    style={{ width: 240 }}
                    onSearch={(value) => {
                      setPage(1);
                      setKeyword(value);
                    }}
                  />
                </Space>
                <Table<QueryLog>
                  rowKey="id"
                  size="middle"
                  loading={loading}
                  columns={columns}
                  dataSource={logs}
                  scroll={{ x: 1400 }}
                  pagination={{
                    current: page,
                    pageSize: 10,
                    total,
                    showSizeChanger: false,
                    onChange: setPage,
                  }}
                />
              </>
            ),
          },
          {
            key: 'slow',
            label: t('querylog.tabSlow'),
            children: (
              <Table<QueryLog>
                rowKey="id"
                size="middle"
                loading={slowLoading}
                columns={slowColumns}
                dataSource={slowLogs}
                pagination={false}
              />
            ),
          },
        ]}
      />
    </div>
  );
}
