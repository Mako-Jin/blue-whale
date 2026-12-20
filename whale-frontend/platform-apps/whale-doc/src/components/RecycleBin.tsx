// 空间回收站：子树列表、恢复、彻底删除与清空（M2）

import type { EntityId } from '@bluewhale/whale-common-tools';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import {
  App,
  Button,
  Drawer,
  Empty,
  List,
  Pagination,
  Popconfirm,
  Space,
  Spin,
  Tag,
  Typography,
} from 'antd';
import { DeleteOutlined, UndoOutlined } from '@ant-design/icons';
import { recycleApi } from '../api/recycle';
import { hasPermission } from '../api/client';
import type { DocRecycleItem } from '../api/types';
import { formatTime } from '../utils/docContent';
import { useI18n } from '../i18n';

const { Text } = Typography;

/** 回收站每页条数 */
const PAGE_SIZE = 10;

/** 回收站抽屉属性 */
interface RecycleBinProps {
  spaceId: EntityId;
  open: boolean;
  onClose: () => void;
  /** 恢复或清除后刷新页面树 */
  onChanged: () => Promise<void>;
}

export default function RecycleBin({ spaceId, open, onClose, onChanged }: RecycleBinProps) {
  const { message } = App.useApp();
  const { t } = useI18n();
  const [records, setRecords] = useState<DocRecycleItem[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [loading, setLoading] = useState(false);
  const [actionId, setActionId] = useState<EntityId | null>(null);

  const canRestore = hasPermission('sys:doc:page:edit');
  const canPurge = hasPermission('sys:doc:page:delete');

  const load = useCallback(
    async (pageNo: number) => {
      setLoading(true);
      try {
        const result = await recycleApi.page(spaceId, pageNo, PAGE_SIZE);
        setRecords(result.records);
        setTotal(Number(result.total));
        setCurrent(pageNo);
      } catch (error) {
        message.error((error as Error).message);
      } finally {
        setLoading(false);
      }
    },
    [spaceId, message],
  );

  useEffect(() => {
    if (open) {
      void load(1);
    }
  }, [open, load]);

  /** 当前页被清空后自动回到上一页 */
  const reloadAfterChange = useCallback(async () => {
    const nextPage = records.length === 1 && current > 1 ? current - 1 : current;
    await load(nextPage);
    await onChanged();
  }, [records.length, current, load, onChanged]);

  const restore = async (item: DocRecycleItem) => {
    setActionId(item.pageId);
    try {
      await recycleApi.restore(item.pageId);
      message.success(t('recycle.restored', { title: item.title }));
      await reloadAfterChange();
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setActionId(null);
    }
  };

  const purge = async (item: DocRecycleItem) => {
    setActionId(item.pageId);
    try {
      await recycleApi.purge(item.pageId);
      message.success(t('recycle.purged', { title: item.title }));
      await reloadAfterChange();
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setActionId(null);
    }
  };

  /** 构造行操作按钮 */
  const renderActions = (item: DocRecycleItem): ReactNode[] => {
    const actions: ReactNode[] = [];
    if (canRestore) {
      actions.push(
        <Button
          key="restore"
          type="link"
          size="small"
          icon={<UndoOutlined />}
          loading={actionId === item.pageId}
          onClick={() => void restore(item)}
        >
          {t('common.restore')}
        </Button>,
      );
    }
    if (canPurge) {
      actions.push(
        <Popconfirm
          key="purge"
          title={t('recycle.purgeConfirm')}
          description={t('recycle.purgeConfirmContent')}
          okText={t('recycle.purge')}
          okButtonProps={{ danger: true }}
          onConfirm={() => void purge(item)}
        >
          <Button type="link" danger size="small" loading={actionId === item.pageId}>
            {t('recycle.purge')}
          </Button>
        </Popconfirm>,
      );
    }
    return actions;
  };

  const clearAll = async () => {
    setActionId(-1);
    try {
      await recycleApi.clear(spaceId);
      message.success(t('recycle.cleared'));
      await load(1);
      await onChanged();
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setActionId(null);
    }
  };

  return (
    <Drawer
      title={t('recycle.title')}
      width={560}
      open={open}
      onClose={onClose}
      extra={
        canPurge &&
        total > 0 && (
          <Popconfirm
            title={t('recycle.clearConfirm')}
            description={t('recycle.clearConfirmContent')}
            okText={t('recycle.clearConfirmOk')}
            okButtonProps={{ danger: true }}
            onConfirm={() => void clearAll()}
          >
            <Button danger size="small" loading={actionId === -1} icon={<DeleteOutlined />}>
              {t('recycle.clear')}
            </Button>
          </Popconfirm>
        )
      }
    >
      <Text type="secondary">{t('recycle.hint')}</Text>
      <Spin spinning={loading}>
        {records.length === 0 && !loading ? (
          <Empty description={t('recycle.empty')} style={{ padding: 48 }} />
        ) : (
          <List
            style={{ marginTop: 16 }}
            dataSource={records}
            renderItem={(item) => (
              <List.Item actions={renderActions(item)}>
                <List.Item.Meta
                  title={
                    <Space size={6} wrap>
                      <span>{item.pageType === 'FOLDER' ? '📁' : '📄'}</span>
                      <Text strong>{item.title}</Text>
                      {item.childCount > 0 && (
                        <Tag color="blue">
                          {t('recycle.childCount', { count: item.childCount })}
                        </Tag>
                      )}
                    </Space>
                  }
                  description={
                    <Space size={12} wrap>
                      <Text type="secondary">
                        {t('recycle.origin', {
                          parent:
                            item.parentTitle ??
                            (item.parentId === 0
                              ? t('workspace.rootFolder')
                              : t('recycle.parentDeleted')),
                        })}
                      </Text>
                      <Text type="secondary">
                        {t('recycle.deletedAt', { time: formatTime(item.deletedAt) })}
                      </Text>
                    </Space>
                  }
                />
              </List.Item>
            )}
          />
        )}
      </Spin>
      {total > PAGE_SIZE && (
        <Pagination
          style={{ marginTop: 16, textAlign: 'right' }}
          current={current}
          pageSize={PAGE_SIZE}
          total={total}
          showSizeChanger={false}
          onChange={(pageNo) => void load(pageNo)}
        />
      )}
    </Drawer>
  );
}
