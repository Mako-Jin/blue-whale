// 党建园地（M-P2）：只展示「已发布」且当前用户可见范围命中的党建内容。
//
// 打开详情即登记阅读：阅读数按人数去重，重复打开只刷新时间。
// 未发布内容在这里不会出现——园地接口只查 PUBLISHED，未审稿只对作者与审核人可见。

import {
  Button,
  Card,
  Descriptions,
  Input,
  Modal,
  Space,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useCallback, useEffect, useState } from 'react';
import { getContentPortal, pageContentPortal, readContent, type ContentView } from '../api/party';
import { useI18n } from '../i18n';

/** 每页条数 */
const PAGE_SIZE = 10;

/** 党建园地阅读页 */
export default function ContentPortalPage() {
  const { t } = useI18n();
  const [rows, setRows] = useState<ContentView[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [keyword, setKeyword] = useState('');
  const [loading, setLoading] = useState(false);
  const [detail, setDetail] = useState<ContentView | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageContentPortal({
        keyword: keyword || undefined,
        current,
        size: PAGE_SIZE,
      });
      setRows(page.records);
      setTotal(Number(page.total));
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('portal.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [current, keyword, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const openDetail = async (row: ContentView) => {
    try {
      const content = await getContentPortal(row.id);
      const read = await readContent(row.id);
      setDetail({ ...content, readCount: read.readCount });
      await load();
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('portal.detailLoadFailed'));
    }
  };

  const columns: ColumnsType<ContentView> = [
    {
      title: t('portal.colTitle'),
      dataIndex: 'title',
      ellipsis: true,
      render: (value: string, row) => (
        <Button type="link" style={{ paddingInline: 0 }} onClick={() => void openDetail(row)}>
          {value}
        </Button>
      ),
    },
    { title: t('portal.colCategory'), dataIndex: 'category', width: 120 },
    {
      title: t('portal.colScope'),
      dataIndex: 'visibilityLabel',
      width: 100,
      render: (value: string) => <Tag>{value}</Tag>,
    },
    {
      title: t('portal.readers'),
      dataIndex: 'readCount',
      width: 100,
      render: (value: number) => t('common.peopleCount', { count: value ?? 0 }),
    },
    {
      title: t('portal.publishedAt'),
      dataIndex: 'publishedAt',
      width: 170,
      render: (value) => value ?? '—',
    },
    {
      title: t('common.operation'),
      key: 'actions',
      width: 90,
      render: (_value, row) => (
        <Button type="link" size="small" onClick={() => void openDetail(row)}>
          {t('portal.read')}
        </Button>
      ),
    },
  ];

  return (
    <Card
      title={t('portal.title')}
      size="small"
      extra={
        <Input.Search
          allowClear
          placeholder={t('portal.searchPlaceholder')}
          style={{ width: 240 }}
          onSearch={(value) => {
            setCurrent(1);
            setKeyword(value.trim());
          }}
        />
      }
    >
      <Table
        rowKey="id"
        size="small"
        loading={loading}
        columns={columns}
        dataSource={rows}
        scroll={{ x: 900 }}
        locale={{ emptyText: t('portal.empty') }}
        pagination={{
          current,
          pageSize: PAGE_SIZE,
          total,
          showSizeChanger: false,
          onChange: setCurrent,
        }}
      />

      <Modal
        title={detail?.title}
        open={detail !== null}
        footer={
          <Space>
            <Button onClick={() => setDetail(null)}>{t('common.close')}</Button>
          </Space>
        }
        width={760}
        onCancel={() => setDetail(null)}
      >
        {detail ? (
          <Space direction="vertical" size={12} style={{ width: '100%' }}>
            <Descriptions size="small" column={2}>
              <Descriptions.Item label={t('portal.colCategory')}>
                {detail.category}
              </Descriptions.Item>
              <Descriptions.Item label={t('portal.colScope')}>
                {detail.visibilityLabel}
              </Descriptions.Item>
              <Descriptions.Item label={t('portal.author')}>
                {detail.authorName ?? '—'}
              </Descriptions.Item>
              <Descriptions.Item label={t('portal.readers')}>
                {t('common.peopleCount', { count: detail.readCount ?? 0 })}
              </Descriptions.Item>
              <Descriptions.Item label={t('portal.publishedAt')}>
                {detail.publishedAt ?? '—'}
              </Descriptions.Item>
              <Descriptions.Item label={t('portal.attachments')}>
                {(detail.attachmentFileIds ?? []).length > 0
                  ? (detail.attachmentFileIds ?? [])
                      .map((id) => `#${id}`)
                      .join(t('common.listSeparator'))
                  : '—'}
              </Descriptions.Item>
            </Descriptions>
            {detail.summary ? (
              <Typography.Text type="secondary">{detail.summary}</Typography.Text>
            ) : null}
            <Typography.Paragraph style={{ whiteSpace: 'pre-wrap', marginBottom: 0 }}>
              {detail.body || t('content.noBody')}
            </Typography.Paragraph>
          </Space>
        ) : null}
      </Modal>
    </Card>
  );
}
