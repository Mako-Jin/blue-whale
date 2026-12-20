// 信息面板基础页签：页面详情 / 标签 / 反向链接 / 动态

import type { EntityId } from '@bluewhale/whale-common-tools';
import { useCallback, useEffect, useState } from 'react';
import {
  App,
  Button,
  Descriptions,
  Empty,
  List,
  Pagination,
  Select,
  Space,
  Spin,
  Tag,
  Typography,
} from 'antd';
import { Link } from 'react-router-dom';
import { hasPermission } from '../../api/client';
import { insightApi } from '../../api/insight';
import { tagApi } from '../../api/tag';
import type { DocActivity, DocBacklink, DocPage, DocTag } from '../../api/types';
import { formatTime } from '../../utils/docContent';
import { activityActionLabel, statusLabel } from '../../utils/docLabels';
import { useI18n } from '../../i18n';

const { Text } = Typography;

/** 页面基础信息 */
export function DetailTab({ page }: { page: DocPage }) {
  const { t } = useI18n();
  return (
    <Descriptions column={1} size="small" bordered>
      <Descriptions.Item label={t('common.title')}>{page.title}</Descriptions.Item>
      <Descriptions.Item label={t('common.status')}>
        <Space size={4}>
          <Tag
            color={
              page.status === 'PUBLISHED' ? 'green' : page.status === 'DRAFT' ? 'gold' : 'default'
            }
          >
            {statusLabel(page.status)}
          </Tag>
          {page.restricted && <Tag color="red">{t('info.pageAcl')}</Tag>}
        </Space>
      </Descriptions.Item>
      <Descriptions.Item label={t('info.detailPath')}>{page.slug}</Descriptions.Item>
      <Descriptions.Item label={t('info.currentRevision')}>r{page.revision}</Descriptions.Item>
      <Descriptions.Item label={t('info.publishedRevision')}>
        {page.publishedRevision === null || page.publishedRevision === undefined
          ? '-'
          : `r${page.publishedRevision}`}
      </Descriptions.Item>
      <Descriptions.Item label={t('info.authorLastEditor')}>
        {page.authorId} / {page.lastEditorId}
      </Descriptions.Item>
      <Descriptions.Item label={t('info.publishArchiveTime')}>
        {`${formatTime(page.publishedAt)} / ${formatTime(page.archivedAt)}`}
      </Descriptions.Item>
      <Descriptions.Item label={t('info.createUpdateTime')}>
        {`${formatTime(page.createTime)} / ${formatTime(page.updateTime)}`}
      </Descriptions.Item>
      <Descriptions.Item label={t('info.breadcrumb')}>
        {(page.breadcrumb ?? []).map((item) => item.title).join(' / ') || page.title}
      </Descriptions.Item>
    </Descriptions>
  );
}

/** 标签页签：查看并可全量替换页面标签（M2-5） */
export function TagTab({ page }: { page: DocPage }) {
  const { message } = App.useApp();
  const { t } = useI18n();
  const [tags, setTags] = useState<DocTag[]>([]);
  const [selected, setSelected] = useState<EntityId[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const canManage = page.canEdit && hasPermission('sys:doc:tag:manage');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [spaceTags, pageTags] = await Promise.all([
        tagApi.list(page.spaceId),
        tagApi.pageTags(page.id),
      ]);
      setTags(spaceTags);
      setSelected(pageTags.map((tag) => tag.id));
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setLoading(false);
    }
  }, [page.spaceId, page.id, message]);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async () => {
    setSaving(true);
    try {
      const result = await tagApi.updatePageTags(page.id, selected);
      setSelected(result.map((tag) => tag.id));
      message.success(t('info.tagsUpdated'));
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Spin spinning={loading}>
      <Space direction="vertical" size={12} style={{ width: '100%' }}>
        {selected.length > 0 ? (
          <Space size={4} wrap>
            {selected.map((id) => {
              const tag = tags.find((item) => item.id === id);
              return tag ? (
                <Tag key={id} color={tag.color ?? 'blue'}>
                  {tag.name}
                </Tag>
              ) : null;
            })}
          </Space>
        ) : (
          <Text type="secondary">{t('info.noTags')}</Text>
        )}
        {canManage ? (
          <Space.Compact style={{ width: '100%' }}>
            <Select
              mode="multiple"
              allowClear
              style={{ width: '100%' }}
              placeholder={t('info.tagSelectPlaceholder')}
              value={selected}
              maxCount={20}
              optionFilterProp="label"
              options={tags.map((tag) => ({
                value: tag.id,
                label: tag.pageCount
                  ? t('info.tagOption', { name: tag.name, count: tag.pageCount })
                  : tag.name,
              }))}
              onChange={(value) => setSelected(value)}
            />
            <Button
              type="primary"
              loading={saving}
              disabled={tags.length === 0}
              onClick={() => void save()}
            >
              {t('common.save')}
            </Button>
          </Space.Compact>
        ) : (
          <Text type="secondary">{t('info.tagNoPermission')}</Text>
        )}
      </Space>
    </Spin>
  );
}

/** 反向链接页签：列出仍可访问的引用方页面（M2-5） */
export function BacklinkTab({ page }: { page: DocPage }) {
  const { message } = App.useApp();
  const { t } = useI18n();
  const [items, setItems] = useState<DocBacklink[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setItems(await insightApi.backlinks(page.id));
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setLoading(false);
    }
  }, [page.id, message]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <Spin spinning={loading}>
      <List
        dataSource={items}
        locale={{ emptyText: <Empty description={t('info.noBacklinks')} /> }}
        renderItem={(item) => (
          <List.Item>
            <List.Item.Meta
              title={<Link to={`/space/${item.spaceId}?pageId=${item.pageId}`}>{item.title}</Link>}
              description={
                <Space direction="vertical" size={2}>
                  {item.linkText && (
                    <Text type="secondary">{t('info.backlinkQuote', { text: item.linkText })}</Text>
                  )}
                  <Text type="secondary">
                    {t('info.backlinkMeta', {
                      space: item.spaceName,
                      slug: item.slug,
                      time: formatTime(item.updateTime),
                    })}
                  </Text>
                </Space>
              }
            />
          </List.Item>
        )}
      />
    </Spin>
  );
}

/** 页面动态页签（M2-5） */
export function ActivityTab({ page }: { page: DocPage }) {
  const { message } = App.useApp();
  const { t } = useI18n();
  const [items, setItems] = useState<DocActivity[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await insightApi.activity(page.id, current, 20);
      setItems(result.records);
      setTotal(Number(result.total));
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setLoading(false);
    }
  }, [page.id, current, message]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div>
      <Spin spinning={loading}>
        <List
          dataSource={items}
          locale={{ emptyText: <Empty description={t('info.noActivity')} /> }}
          renderItem={(item) => (
            <List.Item>
              <List.Item.Meta
                title={
                  item.detail
                    ? t('info.activityTitle', {
                        action: activityActionLabel(item.action),
                        detail: item.detail,
                      })
                    : activityActionLabel(item.action)
                }
                description={t('info.activityMeta', {
                  user: item.actorId ?? '-',
                  time: formatTime(item.createTime),
                })}
              />
            </List.Item>
          )}
        />
      </Spin>
      {total > 20 && (
        <div style={{ textAlign: 'right', marginTop: 12 }}>
          <Pagination
            current={current}
            pageSize={20}
            total={total}
            showSizeChanger={false}
            onChange={setCurrent}
            size="small"
          />
        </div>
      )}
    </div>
  );
}
