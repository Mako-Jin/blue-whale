// PDM 变更追溯页面：按业务/对象分页查询，按对象查看时间线（只读）
import { useCallback, useEffect, useState } from 'react';
import {
  Button,
  Card,
  Empty,
  InputNumber,
  Select,
  Space,
  Table,
  Tag,
  Timeline,
  message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  getChgTraceTimeline,
  pageChgTraces,
  type ChgTrace,
  type ChgTraceObjectType,
} from '../../api/changeTrace';
import { useI18n } from '../../i18n';
import { tt } from '../../i18n/t';

/** 对象类型选项 */
const OBJECT_TYPES: ChgTraceObjectType[] = ['PART', 'BOM', 'DOCUMENT'];

/**
 * 变更追溯页
 */
export default function ChangeTracePage() {
  const { t } = useI18n();
  const [rows, setRows] = useState<ChgTrace[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [size, setSize] = useState(20);
  const [loading, setLoading] = useState(false);
  const [bizType, setBizType] = useState<string | undefined>();
  const [objectType, setObjectType] = useState<ChgTraceObjectType | undefined>();
  const [objectId, setObjectId] = useState<number | null>(null);
  const [timeline, setTimeline] = useState<ChgTrace[]>([]);
  const [timelineLoading, setTimelineLoading] = useState(false);

  /** 加载追溯分页 */
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await pageChgTraces({
        current,
        size,
        bizType,
        objectType,
        objectId: objectId ?? undefined,
      });
      setRows(result.records ?? []);
      setTotal(Number(result.total ?? 0));
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('trace.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [bizType, current, objectId, objectType, size]);

  useEffect(() => {
    void load();
  }, [load]);

  /** 查询对象时间线 */
  const loadTimeline = async () => {
    if (!objectType || !objectId) {
      message.warning(t('trace.selectObject'));
      return;
    }
    setTimelineLoading(true);
    try {
      setTimeline(await getChgTraceTimeline(objectType, objectId));
    } catch (error) {
      setTimeline([]);
      message.error(error instanceof Error ? error.message : t('trace.timelineLoadFailed'));
    } finally {
      setTimelineLoading(false);
    }
  };

  const columns: ColumnsType<ChgTrace> = [
    {
      title: t('trace.time'),
      dataIndex: 'traceTime',
      width: 180,
      render: (value: string) => value?.replace('T', ' '),
    },
    {
      title: t('trace.biz'),
      dataIndex: 'bizType',
      width: 80,
      render: (value: string) => <Tag>{value}</Tag>,
    },
    { title: t('trace.bizNo'), dataIndex: 'bizNo', width: 180 },
    { title: t('trace.object'), dataIndex: 'objectType', width: 100 },
    { title: t('trace.objectCode'), dataIndex: 'objectCode', width: 160 },
    { title: t('trace.action'), dataIndex: 'action', width: 140 },
    {
      title: t('trace.versionChange'),
      width: 180,
      render: (_, row) =>
        row.fromVersion || row.toVersion
          ? `${row.fromVersion ?? '-'} → ${row.toVersion ?? '-'}`
          : '-',
    },
    { title: t('trace.content'), dataIndex: 'content' },
  ];

  return (
    <div style={{ padding: 16 }}>
      <Card title={t('trace.queryTitle')} style={{ marginBottom: 16 }}>
        <Space wrap>
          <Select
            allowClear
            placeholder={t('trace.bizType')}
            style={{ width: 120 }}
            value={bizType}
            onChange={setBizType}
            options={['ECR', 'ECO', 'ECN'].map((value) => ({ value, label: value }))}
          />
          <Select
            allowClear
            placeholder={t('trace.objectType')}
            style={{ width: 140 }}
            value={objectType}
            onChange={setObjectType}
            options={OBJECT_TYPES.map((value) => ({ value, label: value }))}
          />
          <InputNumber
            placeholder={t('trace.objectId')}
            value={objectId ?? undefined}
            onChange={(value) => setObjectId(value ?? null)}
            style={{ width: 160 }}
          />
          <Button type="primary" onClick={() => void load()}>
            {t('common.search')}
          </Button>
        </Space>
        <Table
          style={{ marginTop: 16 }}
          rowKey="id"
          loading={loading}
          columns={columns}
          dataSource={rows}
          pagination={{
            current,
            pageSize: size,
            total,
            showSizeChanger: true,
            onChange: (page, pageSize) => {
              setCurrent(page);
              setSize(pageSize);
            },
          }}
        />
      </Card>

      <Card
        title={t('trace.timelineTitle')}
        extra={
          <Space>
            <Select
              placeholder={t('trace.objectType')}
              style={{ width: 140 }}
              value={objectType}
              onChange={setObjectType}
              options={OBJECT_TYPES.map((value) => ({ value, label: value }))}
            />
            <InputNumber
              placeholder={t('trace.objectId')}
              value={objectId ?? undefined}
              onChange={(value) => setObjectId(value ?? null)}
            />
            <Button type="primary" loading={timelineLoading} onClick={() => void loadTimeline()}>
              {t('trace.view')}
            </Button>
          </Space>
        }
      >
        {timeline.length === 0 ? (
          <Empty description={t('trace.empty')} />
        ) : (
          <Timeline
            items={timeline.map((item) => ({
              color:
                item.action === 'OBSOLETE' ? 'red' : item.action === 'EFFECTIVE' ? 'green' : 'blue',
              children: (
                <div>
                  <div>
                    <Tag>{item.bizType}</Tag>
                    <strong>{item.action}</strong>
                    <span style={{ marginLeft: 8, color: '#888' }}>
                      {item.traceTime?.replace('T', ' ')}
                    </span>
                  </div>
                  <div>
                    {item.bizNo}
                    {item.fromVersion || item.toVersion
                      ? ` ${item.fromVersion ?? '-'} → ${item.toVersion ?? '-'}`
                      : ''}
                  </div>
                  {item.content && <div style={{ color: '#555' }}>{item.content}</div>}
                </div>
              ),
            }))}
          />
        )}
      </Card>
    </div>
  );
}
