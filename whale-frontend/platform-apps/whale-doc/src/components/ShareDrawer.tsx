// 页面登录内分享抽屉（M3）：创建、复制链接、撤销

import type { EntityId } from '@bluewhale/whale-common-tools';
import { useCallback, useEffect, useState } from 'react';
import {
  App,
  Button,
  Drawer,
  Empty,
  Input,
  List,
  Popconfirm,
  Select,
  Space,
  Spin,
  Tag,
  Typography,
} from 'antd';
import { CopyOutlined, LinkOutlined, StopOutlined } from '@ant-design/icons';
import { shareApi, shareUrl } from '../api/share';
import type { DocPageShare } from '../api/types';
import { formatTime } from '../utils/docContent';
import { useI18n } from '../i18n';

const { Text } = Typography;

/** 可选有效期（天），0 表示不限期；标签在组件内现翻 */
const EXPIRE_DAYS = [7, 30, 90, 0];

/** 分享抽屉属性 */
interface ShareDrawerProps {
  pageId: EntityId;
  open: boolean;
  onClose: () => void;
}

export default function ShareDrawer({ pageId, open, onClose }: ShareDrawerProps) {
  const { message } = App.useApp();
  const { t } = useI18n();
  const expireOptions = EXPIRE_DAYS.map((days) => ({
    value: days,
    label: days === 0 ? t('share.never') : t('share.expireDays', { days }),
  }));
  const [shares, setShares] = useState<DocPageShare[]>([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [expireDays, setExpireDays] = useState(7);
  const [revoking, setRevoking] = useState<EntityId | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setShares(await shareApi.list(pageId));
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setLoading(false);
    }
  }, [pageId, message]);

  useEffect(() => {
    if (open) {
      void load();
    }
  }, [open, load]);

  const create = async () => {
    setCreating(true);
    try {
      await shareApi.create(pageId, { expireDays });
      message.success(t('share.created'));
      await load();
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setCreating(false);
    }
  };

  const revoke = async (share: DocPageShare) => {
    setRevoking(share.id);
    try {
      await shareApi.revoke(pageId, share.id);
      message.success(t('share.revoked'));
      await load();
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setRevoking(null);
    }
  };

  const copy = async (share: DocPageShare) => {
    const url = shareUrl(share.sharePath);
    try {
      await navigator.clipboard.writeText(url);
      message.success(t('share.copiedToast'));
    } catch {
      message.info(url);
    }
  };

  return (
    <Drawer title={t('share.title')} width={480} open={open} onClose={onClose} destroyOnHidden>
      <Space direction="vertical" size={12} style={{ width: '100%' }}>
        <Text type="secondary">{t('share.hint')}</Text>
        <Space>
          <Select
            value={expireDays}
            options={expireOptions}
            onChange={setExpireDays}
            style={{ width: 140 }}
          />
          <Button
            type="primary"
            icon={<LinkOutlined />}
            loading={creating}
            onClick={() => void create()}
          >
            {t('share.create')}
          </Button>
        </Space>
        <Spin spinning={loading}>
          {shares.length === 0 ? (
            <Empty description={t('share.empty')} />
          ) : (
            <List
              dataSource={shares}
              renderItem={(share) => {
                const invalid = share.status !== 1 || share.expired;
                return (
                  <List.Item
                    actions={[
                      <Button
                        key="copy"
                        type="text"
                        icon={<CopyOutlined />}
                        disabled={invalid}
                        onClick={() => void copy(share)}
                      />,
                      <Popconfirm
                        key="revoke"
                        title={t('share.revokeConfirm')}
                        okText={t('share.revoke')}
                        onConfirm={() => void revoke(share)}
                      >
                        <Button
                          type="text"
                          danger
                          icon={<StopOutlined />}
                          disabled={invalid}
                          loading={revoking === share.id}
                        />
                      </Popconfirm>,
                    ]}
                  >
                    <List.Item.Meta
                      title={
                        <Space size={6}>
                          <Tag color={invalid ? 'default' : 'green'}>
                            {invalid ? t('enum.shareInvalid') : t('enum.shareValid')}
                          </Tag>
                          <Text
                            copyable={{
                              text: shareUrl(share.sharePath),
                              tooltips: [t('share.copy'), t('share.copied')],
                            }}
                          >
                            {share.sharePath}
                          </Text>
                        </Space>
                      }
                      description={
                        <Text type="secondary">
                          {share.expiresAt
                            ? t('share.expiresAt', { time: formatTime(share.expiresAt) })
                            : t('share.never')}
                          {share.createTime
                            ? t('share.createdAt', { time: formatTime(share.createTime) })
                            : ''}
                        </Text>
                      }
                    />
                  </List.Item>
                );
              }}
            />
          )}
        </Spin>
        <Input.TextArea value={t('share.readonlyHint')} disabled autoSize={{ minRows: 1 }} />
      </Space>
    </Drawer>
  );
}
