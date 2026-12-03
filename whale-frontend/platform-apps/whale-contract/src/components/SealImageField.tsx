// 印章图片选择器：上传照片（自动抠白底）或在线手写，统一转成透明 PNG 后上传。
// 作为 Form.Item 受控组件使用：value 为 whale-file 的 imageFileId。

import { App, Button, Space, Typography, Upload } from 'antd';
import { useCallback, useEffect, useRef, useState } from 'react';
import { sealApi } from '../api/esign';
import { useI18n } from '../i18n';
import { processSignatureImage } from '../utils/image';
import SignaturePadModal from './SignaturePadModal';

interface SealImageFieldProps {
  /** 文件ID（Form.Item 注入） */
  value?: number;
  /** 变更回调（Form.Item 注入） */
  onChange?: (value?: number) => void;
  /** 已有印章ID：用于加载预览图 */
  sealId?: string;
}

/** 透明背景棋盘格样式 */
const CHECKERBOARD =
  'repeating-conic-gradient(#f0f0f0 0% 25%, #ffffff 0% 50%) 50% / 16px 16px';

export default function SealImageField({ value, onChange, sealId }: SealImageFieldProps) {
  const { t } = useI18n();
  const { message } = App.useApp();
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [padOpen, setPadOpen] = useState(false);
  const previewRef = useRef<string | null>(null);

  const replacePreview = useCallback((blob: Blob) => {
    if (previewRef.current) {
      URL.revokeObjectURL(previewRef.current);
    }
    const url = URL.createObjectURL(blob);
    previewRef.current = url;
    setPreviewUrl(url);
  }, []);

  const clearPreview = useCallback(() => {
    if (previewRef.current) {
      URL.revokeObjectURL(previewRef.current);
    }
    previewRef.current = null;
    setPreviewUrl(null);
  }, []);

  useEffect(
    () => () => {
      if (previewRef.current) {
        URL.revokeObjectURL(previewRef.current);
      }
    },
    [],
  );

  useEffect(() => {
    if (!value) {
      clearPreview();
      return undefined;
    }
    if (previewRef.current || !sealId) {
      return undefined;
    }
    let cancelled = false;
    sealApi
      .preview(sealId)
      .then((blob) => {
        if (!cancelled) {
          replacePreview(blob);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [value, sealId, clearPreview, replacePreview]);

  const uploadBlob = async (blob: Blob) => {
    setUploading(true);
    try {
      const processed = await processSignatureImage(blob);
      const fileId = await sealApi.uploadImage(processed);
      replacePreview(processed);
      onChange?.(Number(fileId));
      message.success(t('seal.imageUploaded'));
    } catch (error) {
      message.error((error as Error).message || t('seal.imageUploadFailed'));
    } finally {
      setUploading(false);
    }
  };

  const remove = () => {
    onChange?.(undefined);
    clearPreview();
  };

  return (
    <Space direction="vertical" size={8} style={{ width: '100%' }}>
      <div
        style={{
          minHeight: 120,
          padding: 8,
          border: '1px dashed #d9d9d9',
          borderRadius: 6,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: CHECKERBOARD,
        }}
      >
        {previewUrl ? (
          <img
            src={previewUrl}
            alt={t('seal.imagePreviewAlt')}
            style={{ maxWidth: '100%', maxHeight: 160, objectFit: 'contain' }}
          />
        ) : (
          <Typography.Text type="secondary">{t('seal.imageEmpty')}</Typography.Text>
        )}
      </div>

      <Space wrap>
        <Upload
          accept="image/*"
          showUploadList={false}
          beforeUpload={(file) => {
            void uploadBlob(file);
            return false;
          }}
        >
          <Button loading={uploading}>{t('seal.imageUpload')}</Button>
        </Upload>
        <Button loading={uploading} onClick={() => setPadOpen(true)}>
          {t('seal.imageHandwrite')}
        </Button>
        {value ? (
          <Button danger onClick={remove}>
            {t('seal.imageRemove')}
          </Button>
        ) : null}
      </Space>

      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
        {t('seal.imageHint')}
      </Typography.Text>

      <SignaturePadModal
        open={padOpen}
        onCancel={() => setPadOpen(false)}
        onConfirm={(blob) => {
          setPadOpen(false);
          void uploadBlob(blob);
        }}
      />
    </Space>
  );
}
