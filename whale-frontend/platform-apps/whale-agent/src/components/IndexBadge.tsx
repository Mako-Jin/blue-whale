// 索引状态徽标：绿=最新 / 黄=构建中 / 红=未就绪 + 手动重建（管理员可见）
// 构建中每 4s 轮询一次状态，直到 READY/FAILED

import { useCallback, useEffect, useRef, useState } from 'react';
import { App, Button, Space, Tag, Tooltip } from 'antd';
import { getIndexStatus, rebuildIndex, type IndexStatus } from '../api/agent';
import { useI18n } from '../i18n';
import { tt } from '../i18n/t';

/** 构建中状态轮询间隔（毫秒） */
const POLL_INTERVAL_MILLIS = 4_000;

interface BadgeStyle {
  color: string;
  text: string;
}

/**
 * 状态 → 徽标文案与颜色。
 *
 * @param status 索引状态（可为空：尚未加载）
 * @param t 翻译函数
 * @returns 颜色与本地化文案
 */
function describe(status: IndexStatus | null, t: ReturnType<typeof useI18n>['t']): BadgeStyle {
  switch (status?.status) {
    case 'READY':
      return { color: 'green', text: t('index.ready', { count: status.chunkCount ?? 0 }) };
    case 'BUILDING':
      return { color: 'gold', text: t('index.building') };
    case 'FAILED':
      return { color: 'red', text: t('index.failed') };
    case 'EMPTY':
      return { color: 'red', text: t('index.notReady') };
    default:
      return { color: 'default', text: t('index.unknown') };
  }
}

export default function IndexBadge({ canRebuild }: { canRebuild: boolean }) {
  const { message } = App.useApp();
  const { t } = useI18n();
  const [status, setStatus] = useState<IndexStatus | null>(null);
  const [rebuilding, setRebuilding] = useState(false);
  const timerRef = useRef<number | null>(null);

  const load = useCallback(async () => {
    try {
      setStatus(await getIndexStatus());
    } catch {
      // 状态查询失败不阻断工作台，保留上一次结果
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // 构建中轮询：状态切换为 READY/FAILED 后自动停止
  useEffect(() => {
    if (status?.status !== 'BUILDING') {
      return;
    }
    timerRef.current = window.setInterval(() => void load(), POLL_INTERVAL_MILLIS);
    return () => {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [status?.status, load]);

  const handleRebuild = async () => {
    setRebuilding(true);
    try {
      const accepted = await rebuildIndex();
      message[accepted ? 'success' : 'warning'](
        tt(accepted ? 'index.rebuildAccepted' : 'index.rebuildBusy'),
      );
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('index.rebuildFailed'));
    } finally {
      setRebuilding(false);
    }
  };

  const view = describe(status, t);
  const detail = status
    ? [
        `${t('index.files', { count: status.fileCount ?? 0 })} / ${t('index.chunks', {
          count: status.chunkCount ?? 0,
        })}`,
        status.indexVersion ? t('index.version', { version: status.indexVersion }) : '',
        status.buildMillis ? t('index.elapsed', { millis: status.buildMillis }) : '',
        status.lastBuildAt ? t('index.lastBuild', { time: status.lastBuildAt }) : '',
      ]
        .filter(Boolean)
        .join(' · ')
    : t('index.hint');

  return (
    <Space size={8}>
      <Tooltip title={detail}>
        <Tag color={view.color} className="agent-index-badge">
          {view.text}
        </Tag>
      </Tooltip>
      {canRebuild && (
        <Button size="small" loading={rebuilding} onClick={() => void handleRebuild()}>
          {t('index.rebuild')}
        </Button>
      )}
    </Space>
  );
}
