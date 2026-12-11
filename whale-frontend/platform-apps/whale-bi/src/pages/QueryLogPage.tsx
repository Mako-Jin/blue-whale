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
import { format, messages as m } from '../messages';

/** 渠道文案映射 */
const CHANNEL_LABELS: Record<string, string> = {
  ADMIN: m.qlChannelAdmin,
  EMBED: m.qlChannelEmbed,
  OPENAPI: m.qlChannelOpenApi,
};

/** 摘要截断展示 */
function shortDigest(value?: string | null): string {
  return value ? `${value.slice(0, 12)}…` : '-';
}

/** 渠道标签 */
function channelTag(channel: string) {
  const color = channel === 'EMBED' ? 'purple' : channel === 'OPENAPI' ? 'geekblue' : 'default';
  return <Tag color={color}>{CHANNEL_LABELS[channel] ?? channel}</Tag>;
}

/** 查询审计页 */
export default function QueryLogPage() {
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
      title: m.qlColumnTime,
      dataIndex: 'createTime',
      width: 170,
      render: (value?: string | null) => (value ? value.replace('T', ' ').slice(0, 19) : '-'),
    },
    {
      title: m.qlColumnChannel,
      dataIndex: 'channel',
      width: 110,
      render: (value: string) => channelTag(value),
    },
    {
      title: m.qlColumnDataset,
      dataIndex: 'datasetId',
      width: 180,
      render: (value?: string | null) => value || '-',
    },
    {
      title: m.qlColumnCost,
      dataIndex: 'costMs',
      width: 110,
      sorter: (a, b) => Number(a.costMs ?? 0) - Number(b.costMs ?? 0),
      render: (value?: number | null) => (value === null || value === undefined ? '-' : format.qlCostMs(value)),
    },
    {
      title: m.qlColumnRows,
      dataIndex: 'rowCount',
      width: 100,
      render: (value?: number | null) => (value === null || value === undefined ? '-' : format.qlRows(value)),
    },
    {
      title: m.qlColumnUser,
      dataIndex: 'userId',
      width: 140,
      render: (value?: string | null, record?: QueryLog) =>
        record?.anonymous ? <Tag>{m.qlColumnAnonymous}</Tag> : value || '-',
    },
    {
      title: m.qlColumnIp,
      dataIndex: 'clientIp',
      width: 140,
      render: (value?: string | null) => value || '-',
    },
    {
      title: 'SQL 摘要',
      dataIndex: 'sqlDigest',
      width: 140,
      render: (value?: string | null) => (
        <Typography.Text code>{shortDigest(value)}</Typography.Text>
      ),
    },
    {
      title: m.qlColumnResult,
      key: 'result',
      width: 200,
      render: (_value, record) =>
        record.blockedReason ? (
          <Tag color="red" title={record.blockedReason}>
            {m.qlBlockedTag}
          </Tag>
        ) : (
          <Tag color="green">{m.qlAllowed}</Tag>
        ),
    },
    {
      title: '拦截原因',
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
      title: 'SQL 摘要',
      dataIndex: 'sqlDigest',
      render: (value?: string | null) => (
        <Typography.Text code>{shortDigest(value)}</Typography.Text>
      ),
    },
  ];

  return (
    <div className="bi-page">
      <Typography.Title level={4}>{m.qlTitle}</Typography.Title>
      <Typography.Paragraph type="secondary">{m.qlIntro}</Typography.Paragraph>
      {error ? <Alert type="error" showIcon message={error} style={{ marginBottom: 12 }} /> : null}
      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col span={6}>
          <Card>
            <Statistic title={m.qlSummaryTotal} value={Number(summary?.total ?? 0)} />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic title={m.qlSummaryBlocked} value={Number(summary?.blocked ?? 0)} />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic
              title={m.qlSummaryAvgCost}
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
                  {CHANNEL_LABELS[item.channel] ?? item.channel}：{Number(item.total)} 次
                  {Number(item.blocked) > 0 ? `（拦截 ${Number(item.blocked)}）` : ''}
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
            label: m.qlTabList,
            children: (
              <>
                <Space style={{ marginBottom: 12 }} wrap>
                  <Select
                    allowClear
                    value={channel}
                    placeholder={m.qlAllChannel}
                    style={{ width: 160 }}
                    onChange={(value) => {
                      setPage(1);
                      setChannel(value);
                    }}
                    options={[
                      { value: 'ADMIN', label: m.qlChannelAdmin },
                      { value: 'EMBED', label: m.qlChannelEmbed },
                      { value: 'OPENAPI', label: m.qlChannelOpenApi },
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
                    <Typography.Text>{m.qlOnlyBlocked}</Typography.Text>
                  </Space>
                  <Input.Search
                    allowClear
                    placeholder={m.qlSearchPlaceholder}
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
            label: m.qlTabSlow,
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
