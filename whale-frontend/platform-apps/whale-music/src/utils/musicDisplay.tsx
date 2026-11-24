// 音乐展示辅助：时长格式化与状态 / 可见性 / 标签渲染（曲库、我的作品、详情共用）
// 这些函数不在 React 组件树里（其中一部分直接返回 JSX），所以一律用 tt() 现读语言。

import { Space, Tag } from 'antd';
import type {
  CopyrightState,
  PlaylistVisibility,
  PublishState,
  SongVisibility,
  TagView,
} from '../api/music';
import type { MessageKey } from '../i18n/messages';
import { tt } from '../i18n/t';

/** 歌曲可见性 → 词条键 */
const VISIBILITY_KEYS: Record<SongVisibility, MessageKey> = {
  PUBLIC: 'enum.songVisibility.PUBLIC',
  PRIVATE: 'enum.songVisibility.PRIVATE',
};

/** 歌单可见性 → 词条键 */
const PLAYLIST_VISIBILITY_KEYS: Record<PlaylistVisibility, MessageKey> = {
  PUBLIC: 'enum.playlistVisibility.PUBLIC',
  PRIVATE: 'enum.playlistVisibility.PRIVATE',
};

/** 发布状态 → 颜色 + 词条键 */
const PUBLISH_STATE_META: Record<PublishState, { color: string; key: MessageKey }> = {
  DRAFT: { color: 'default', key: 'enum.publish.DRAFT' },
  PUBLISHED: { color: 'success', key: 'enum.publish.PUBLISHED' },
  OFFLINE: { color: 'error', key: 'enum.publish.OFFLINE' },
};

/** 版权状态 → 颜色 + 词条键 */
const COPYRIGHT_STATE_META: Record<CopyrightState, { color: string; key: MessageKey }> = {
  DECLARED: { color: 'gold', key: 'enum.copyright.DECLARED' },
  VALID: { color: 'success', key: 'enum.copyright.VALID' },
  TAKEDOWN: { color: 'error', key: 'enum.copyright.TAKEDOWN' },
};

/** 毫秒时长 → mm:ss */
export function formatDuration(durationMs?: number): string {
  if (!durationMs || durationMs <= 0) {
    return '-';
  }
  const totalSeconds = Math.round(durationMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

/** 歌曲可见性标签：公开 / 自听 */
export function renderVisibility(visibility?: SongVisibility) {
  if (!visibility) {
    return '-';
  }
  return visibility === 'PUBLIC' ? (
    <Tag color="blue">{tt(VISIBILITY_KEYS.PUBLIC)}</Tag>
  ) : (
    <Tag color="orange">{tt(VISIBILITY_KEYS.PRIVATE)}</Tag>
  );
}

/** 歌单可见性标签：公开 / 私有 */
export function renderPlaylistVisibility(visibility?: PlaylistVisibility) {
  if (!visibility) {
    return '-';
  }
  return visibility === 'PUBLIC' ? (
    <Tag color="blue">{tt(PLAYLIST_VISIBILITY_KEYS.PUBLIC)}</Tag>
  ) : (
    <Tag color="orange">{tt(PLAYLIST_VISIBILITY_KEYS.PRIVATE)}</Tag>
  );
}

/** 发布状态标签 */
export function renderPublishState(publishState?: PublishState) {
  if (!publishState) {
    return '-';
  }
  const item = PUBLISH_STATE_META[publishState];
  return <Tag color={item.color}>{tt(item.key)}</Tag>;
}

/** 版权状态标签：已声明 / 有效 / 版权下架 */
export function renderCopyrightState(copyrightState?: CopyrightState) {
  if (!copyrightState) {
    return '-';
  }
  const item = COPYRIGHT_STATE_META[copyrightState];
  return <Tag color={item.color}>{tt(item.key)}</Tag>;
}

/** 标签集合渲染 */
export function renderTags(tags?: TagView[]) {
  if (!tags?.length) {
    return '-';
  }
  return (
    <Space size={4} wrap className="music-tags">
      {tags.map((tag) => (
        <Tag key={tag.id}>{tag.name}</Tag>
      ))}
    </Space>
  );
}
