// 在线手写签名/印章画布：导出透明 PNG，交给印章图片上传流程。

import { App, Button, Modal, Space, Typography } from 'antd';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { useI18n } from '../i18n';
import { toPng } from '../utils/image';

interface SignaturePadModalProps {
  /** 是否打开 */
  open: boolean;
  /** 取消 */
  onCancel: () => void;
  /** 确认：返回带透明通道的 PNG */
  onConfirm: (blob: Blob) => void;
}

/** 画布高度（CSS 像素） */
const CANVAS_HEIGHT = 260;

export default function SignaturePadModal({ open, onCancel, onConfirm }: SignaturePadModalProps) {
  const { t } = useI18n();
  const { message } = App.useApp();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const hasInk = useRef(false);
  const [ink, setInk] = useState(false);

  const reset = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    const ratio = window.devicePixelRatio || 1;
    const width = canvas.clientWidth || 640;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(CANVAS_HEIGHT * ratio);
    const context = canvas.getContext('2d');
    if (!context) {
      return;
    }
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, CANVAS_HEIGHT);
    context.lineWidth = 2.4;
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.strokeStyle = '#111111';
    hasInk.current = false;
    setInk(false);
  }, []);

  useEffect(() => {
    if (!open) {
      return undefined;
    }
    // 等弹窗布局完成后再按实际宽度设置画布，避免拿到 0 宽
    const timer = window.setTimeout(reset, 0);
    return () => window.clearTimeout(timer);
  }, [open, reset]);

  const pointOf = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const canvas = event.currentTarget;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.clientWidth / (rect.width || 1);
    const scaleY = CANVAS_HEIGHT / (rect.height || 1);
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const context = canvasRef.current?.getContext('2d');
    if (!context) {
      return;
    }
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    drawing.current = true;
    const point = pointOf(event);
    context.beginPath();
    context.moveTo(point.x, point.y);
    hasInk.current = true;
    setInk(true);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) {
      return;
    }
    const context = canvasRef.current?.getContext('2d');
    if (!context) {
      return;
    }
    const point = pointOf(event);
    context.lineTo(point.x, point.y);
    context.stroke();
  };

  const stopDrawing = () => {
    drawing.current = false;
  };

  const handleConfirm = async () => {
    if (!hasInk.current || !canvasRef.current) {
      message.error(t('seal.handwriteEmpty'));
      return;
    }
    try {
      const blob = await toPng(canvasRef.current);
      onConfirm(blob);
    } catch (error) {
      message.error((error as Error).message || t('seal.imageProcessFailed'));
    }
  };

  return (
    <Modal
      title={t('seal.handwriteTitle')}
      open={open}
      width={720}
      onCancel={onCancel}
      maskClosable={false}
      destroyOnClose
      footer={
        <Space>
          <Button onClick={reset}>{t('seal.handwriteClear')}</Button>
          <Button onClick={onCancel}>{t('seal.handwriteCancel')}</Button>
          <Button type="primary" onClick={() => void handleConfirm()} disabled={!ink}>
            {t('seal.handwriteConfirm')}
          </Button>
        </Space>
      }
    >
      <Typography.Text type="secondary">{t('seal.handwriteHint')}</Typography.Text>
      <canvas
        ref={canvasRef}
        style={{
          display: 'block',
          width: '100%',
          height: CANVAS_HEIGHT,
          marginTop: 12,
          border: '1px dashed #d9d9d9',
          borderRadius: 6,
          cursor: 'crosshair',
          touchAction: 'none',
          background:
            'repeating-conic-gradient(#f5f5f5 0% 25%, #ffffff 0% 50%) 50% / 16px 16px',
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={stopDrawing}
        onPointerCancel={stopDrawing}
        onPointerLeave={stopDrawing}
      />
    </Modal>
  );
}
