// 签名/印章图片前处理：去白底 → 透明 PNG → 裁边 → 限尺寸。
//
// 与后端 SealImageProcessor 采用同一套口径（最小通道亮度键控），前端先处理一次：
// 用户能立即看到透明效果，上传体积也更小；后端入库前仍会再规范化一次兜底。

import { tt } from '../i18n/t';

const WHITE_THRESHOLD = 240;
const INK_THRESHOLD = 160;
const MAX_EDGE = 1600;
const ALPHA_CUTOFF = 8;
const TRIM_PADDING = 8;
const MIN_EDGE = 8;

/**
 * 处理签名/印章图片。
 *
 * @param source 原始图片（照片或画布导出的 Blob）
 * @returns 透明背景 PNG
 */
export async function processSignatureImage(source: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(source);
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const context = contextOf(canvas);
  context.drawImage(bitmap, 0, 0);
  bitmap.close();

  const image = context.getImageData(0, 0, canvas.width, canvas.height);
  if (!containsTransparency(image.data)) {
    keyOutWhite(image.data);
  }
  context.putImageData(image, 0, 0);

  const trimmed = trim(canvas, context);
  return toPng(scaleDown(trimmed));
}

/**
 * 获取 2D 上下文。
 *
 * @param canvas 画布
 * @returns 2D 上下文
 */
function contextOf(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error(tt('runtime.canvasUnsupported'));
  }
  return context;
}

/**
 * 判断像素数据中是否已存在透明通道（画布导出的 PNG）。
 *
 * @param data RGBA 数据
 * @returns 存在透明像素返回 true
 */
function containsTransparency(data: Uint8ClampedArray): boolean {
  for (let index = 3; index < data.length; index += 4) {
    if (data[index] < 250) {
      return true;
    }
  }
  return false;
}

/**
 * 按亮度去白底：纯白透明，深色不透明，中间值按比例给半透明。
 *
 * @param data RGBA 数据（就地修改）
 */
function keyOutWhite(data: Uint8ClampedArray): void {
  const span = WHITE_THRESHOLD - INK_THRESHOLD;
  for (let index = 0; index < data.length; index += 4) {
    const min = Math.min(data[index], data[index + 1], data[index + 2]);
    let alpha: number;
    if (min >= WHITE_THRESHOLD) {
      alpha = 0;
    } else if (min <= INK_THRESHOLD) {
      alpha = 255;
    } else {
      alpha = Math.round(((WHITE_THRESHOLD - min) * 255) / span);
    }
    data[index + 3] = Math.min(data[index + 3], alpha);
  }
}

/**
 * 裁掉四周透明区域并保留少量边距。
 *
 * @param canvas 画布
 * @param context 上下文
 * @returns 裁剪后的画布
 */
function trim(canvas: HTMLCanvasElement, context: CanvasRenderingContext2D): HTMLCanvasElement {
  const { width, height } = canvas;
  const data = context.getImageData(0, 0, width, height).data;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > ALPHA_CUTOFF) {
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x);
        maxY = Math.max(maxY, y);
      }
    }
  }
  if (maxX < 0) {
    throw new Error(tt('runtime.imageEmpty'));
  }
  const x = Math.max(0, minX - TRIM_PADDING);
  const y = Math.max(0, minY - TRIM_PADDING);
  const w = Math.min(width, maxX + TRIM_PADDING + 1) - x;
  const h = Math.min(height, maxY + TRIM_PADDING + 1) - y;
  if (w < MIN_EDGE || h < MIN_EDGE) {
    throw new Error(tt('runtime.imageTooSmall'));
  }
  const target = document.createElement('canvas');
  target.width = w;
  target.height = h;
  contextOf(target).drawImage(canvas, -x, -y);
  return target;
}

/**
 * 等比缩小到最长边上限。
 *
 * @param canvas 画布
 * @returns 缩放后的画布
 */
function scaleDown(canvas: HTMLCanvasElement): HTMLCanvasElement {
  const maxEdge = Math.max(canvas.width, canvas.height);
  if (maxEdge <= MAX_EDGE) {
    return canvas;
  }
  const ratio = MAX_EDGE / maxEdge;
  const width = Math.max(1, Math.round(canvas.width * ratio));
  const height = Math.max(1, Math.round(canvas.height * ratio));
  const target = document.createElement('canvas');
  target.width = width;
  target.height = height;
  const context = contextOf(target);
  context.imageSmoothingQuality = 'high';
  context.drawImage(canvas, 0, 0, width, height);
  return target;
}

/**
 * 画布转 PNG Blob。
 *
 * @param canvas 画布
 * @returns PNG Blob
 */
export function toPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob);
      } else {
        reject(new Error(tt('runtime.imageExportFailed')));
      }
    }, 'image/png');
  });
}
