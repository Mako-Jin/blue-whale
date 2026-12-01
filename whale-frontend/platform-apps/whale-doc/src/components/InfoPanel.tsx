// 页面信息面板容器：评论未读角标轮询与页签编排（页签实现拆分至 InfoPanel/ 子目录）

import { useCallback, useEffect, useState } from 'react';
import { Badge, Modal, Tabs } from 'antd';
import { commentApi } from '../api/comment';
import type { DocPage } from '../api/types';
import { useI18n } from '../i18n';
import AttachmentTab from './InfoPanel/AttachmentTab';
import CommentTab from './InfoPanel/CommentTab';
import VersionTab from './InfoPanel/VersionTab';
import { ActivityTab, BacklinkTab, DetailTab, TagTab } from './InfoPanel/OverviewTabs';

/** 信息面板属性 */
interface InfoPanelProps {
  open: boolean;
  page: DocPage;
  onClose: () => void;
  onReload: () => Promise<void>;
  onTreeChange: () => void;
}

export default function InfoPanel({ open, page, onClose, onReload, onTreeChange }: InfoPanelProps) {
  const { t } = useI18n();
  const [unread, setUnread] = useState(0);
  const handleRead = useCallback(() => setUnread(0), []);

  // 面板打开期间轮询评论未读数，用于页签角标（M2-7）
  useEffect(() => {
    if (!open) {
      return;
    }
    let cancelled = false;
    const load = async () => {
      try {
        const result = await commentApi.unread(page.id);
        if (!cancelled) {
          setUnread(result.unread);
        }
      } catch {
        // 无权读取或页面已删除时忽略角标
      }
    };
    void load();
    const timer = window.setInterval(() => void load(), 15000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [open, page.id]);

  return (
    <Modal title={t('info.title')} open={open} onCancel={onClose} footer={null} width={760}>
      <Tabs
        items={[
          { key: 'detail', label: t('info.tabDetail'), children: <DetailTab page={page} /> },
          { key: 'tag', label: t('info.tabTags'), children: <TagTab page={page} /> },
          {
            key: 'backlink',
            label: t('info.tabBacklinks'),
            children: <BacklinkTab page={page} />,
          },
          { key: 'activity', label: t('info.tabActivity'), children: <ActivityTab page={page} /> },
          {
            key: 'version',
            label: t('info.tabVersions'),
            children: <VersionTab page={page} onReload={onReload} onTreeChange={onTreeChange} />,
          },
          {
            key: 'attachment',
            label: t('info.tabAttachments'),
            children: <AttachmentTab page={page} />,
          },
          {
            key: 'comment',
            label: (
              <Badge count={unread} size="small" offset={[10, 0]}>
                {t('info.tabComments')}
              </Badge>
            ),
            children: <CommentTab page={page} onRead={handleRead} />,
          },
        ]}
      />
    </Modal>
  );
}
