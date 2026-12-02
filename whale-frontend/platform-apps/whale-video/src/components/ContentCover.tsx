// 内容 / 系列封面：有代理封面时加载图片，加载失败或无封面时展示占位渐变
//
// 封面地址由后端返回（/video/content/{id}/cover 或 /video/series/{id}/cover），
// 前端不接触 fileId；占位图避免无封面内容出现空白卡片。

import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { fetchAssetObjectUrl } from '../api/video';

export interface ContentCoverProps {
  /** 封面代理地址（后端返回，可为空） */
  url?: string;
  /** 无封面时的占位文案（通常为标题） */
  title: string;
  /** 封面高度（像素） */
  height?: number;
  /** 额外样式 */
  style?: CSSProperties;
}

export default function ContentCover({ url, title, height = 160, style }: ContentCoverProps) {
  const [failed, setFailed] = useState(false);
  const [objectUrl, setObjectUrl] = useState<string | null>(null);

  // 图片代理需要 JWT，img 标签带不了 Authorization：先按登录态取 blob 再渲染。
  useEffect(() => {
    setFailed(false);
    setObjectUrl(null);
    if (!url) {
      return;
    }
    let cancelled = false;
    let created: string | null = null;
    fetchAssetObjectUrl(url)
      .then((next) => {
        created = next;
        if (cancelled) {
          URL.revokeObjectURL(next);
        } else {
          setObjectUrl(next);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setFailed(true);
        }
      });
    return () => {
      cancelled = true;
      if (created) {
        URL.revokeObjectURL(created);
      }
    };
  }, [url]);

  const showImage = Boolean(url) && Boolean(objectUrl) && !failed;

  return (
    <div
      style={{
        height,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        background: 'linear-gradient(135deg, #1f2a44 0%, #3a4a6b 100%)',
        ...style,
      }}
    >
      {showImage ? (
        <img
          src={objectUrl ?? undefined}
          alt={title}
          onError={() => setFailed(true)}
          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
        />
      ) : (
        <span
          style={{
            color: 'rgba(255,255,255,0.85)',
            fontSize: 13,
            padding: '0 12px',
            textAlign: 'center',
          }}
        >
          {title}
        </span>
      )}
    </div>
  );
}
