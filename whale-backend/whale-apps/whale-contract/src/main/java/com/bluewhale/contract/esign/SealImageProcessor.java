package com.bluewhale.contract.esign;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.exception.ErrorCode;
import org.springframework.stereotype.Component;

import javax.imageio.ImageIO;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;

/**
 * 印章/签名图片规范化：去白底 → 透明 PNG → 裁边 → 限尺寸。
 *
 * <p><b>为什么统一在后端做。</b>印章可能来自手机拍照、扫描件或前端画布，尺寸、底色、
 * 留白各不相同。把这些差异留给 PDFBox 处理，结果就是同一个章在不同合同上大小不一、
 * 还压着一块白底。统一在入库前转成透明 PNG，盖章端就只需要“按坐标贴图”。</p>
 *
 * <p><b>透明为什么优于白底。</b>PDF 中白底图会盖住合同正文与表格线，看起来像贴了一张纸；
 * 透明 PNG 只保留笔画，PDFBox 会保留 alpha 通道。</p>
 *
 * <p><b>去白底口径</b>：按最小通道值做亮度键控，纯白全透明、深色全不透明、中间值按比例给
 * 半透明，边缘因此不会出现硬锯齿。若源图本身已带透明通道（前端画布导出的 PNG），
 * 则保留原 alpha，只做裁边与缩放。</p>
 *
 * @author BlueWhale
 */
@Component
public class SealImageProcessor {

    /** 认定纯白的最小通道阈值 */
    private static final int WHITE_THRESHOLD = 240;

    /** 认定深色（完全不透明）的最小通道阈值 */
    private static final int INK_THRESHOLD = 160;

    /** 输出最长边（像素） */
    private static final int MAX_EDGE = 1600;

    /** 裁剪后最短边下限（像素） */
    private static final int MIN_EDGE = 8;

    /** 源图最长边上限，超过视为异常图片 */
    private static final int MAX_SOURCE_EDGE = 8000;

    /** 裁剪时保留的透明边距（像素） */
    private static final int TRIM_PADDING = 8;

    /** 判定「已含透明信息」的 alpha 阈值 */
    private static final int ALPHA_CUTOFF = 8;

    /** 图片为空或不可解析 */
    private static final String ERROR_EMPTY = "印章图片为空或无法解析";

    /**
     * 规范化印章/签名图片
     *
     * @param source 原始图片字节（PNG/JPEG 等）
     * @return 透明背景 PNG 字节
     */
    public byte[] normalize(byte[] source) {
        BufferedImage image = read(source);
        BufferedImage argb = toArgb(image);
        if (!containsTransparency(argb)) {
            applyWhiteKey(argb);
        }
        BufferedImage trimmed = trim(argb);
        if (trimmed == null) {
            throw new BizException(ErrorCode.PARAM_ERROR, "biz.contract.service.seal-image-empty-after-trim",
                    "图片去背景后没有有效内容，请重新上传");
        }
        return writePng(scaleDown(trimmed));
    }

    /**
     * 读取图片并校验尺寸
     *
     * @param source 图片字节
     * @return 解码后的图片
     */
    private BufferedImage read(byte[] source) {
        if (source == null || source.length == 0) {
            throw new BizException(ErrorCode.PARAM_ERROR, "biz.contract.service.seal-image-empty", "印章图片不能为空");
        }
        try {
            BufferedImage image = ImageIO.read(new ByteArrayInputStream(source));
            if (image == null) {
                throw new BizException(ErrorCode.PARAM_ERROR, "biz.contract.service.seal-image-invalid", ERROR_EMPTY);
            }
            if (image.getWidth() > MAX_SOURCE_EDGE || image.getHeight() > MAX_SOURCE_EDGE) {
                throw new BizException(ErrorCode.PARAM_ERROR, "biz.contract.service.seal-image-too-large",
                        "图片尺寸过大，最长边不能超过 " + MAX_SOURCE_EDGE + " 像素");
            }
            return image;
        } catch (IOException ex) {
            throw new BizException(ErrorCode.PARAM_ERROR, "biz.contract.service.seal-image-read-failed",
                    "图片读取失败：" + ex.getMessage());
        }
    }

    /**
     * 统一转成 ARGB，便于写入透明通道
     *
     * @param source 原图
     * @return ARGB 图
     */
    private BufferedImage toArgb(BufferedImage source) {
        if (source.getType() == BufferedImage.TYPE_INT_ARGB) {
            return source;
        }
        BufferedImage target = new BufferedImage(source.getWidth(), source.getHeight(),
                BufferedImage.TYPE_INT_ARGB);
        Graphics2D graphics = target.createGraphics();
        try {
            graphics.drawImage(source, 0, 0, null);
        } finally {
            graphics.dispose();
        }
        return target;
    }

    /**
     * 判断图片是否已包含透明像素（前端画布导出的 PNG）
     *
     * @param image ARGB 图
     * @return 存在透明像素返回 {@code true}
     */
    private boolean containsTransparency(BufferedImage image) {
        int width = image.getWidth();
        int height = image.getHeight();
        int[] pixels = image.getRGB(0, 0, width, height, null, 0, width);
        for (int pixel : pixels) {
            if (((pixel >>> 24) & 0xFF) < 250) {
                return true;
            }
        }
        return false;
    }

    /**
     * 按亮度去除白底：纯白透明，深色不透明，中间值按比例给半透明
     *
     * @param image ARGB 图（就地修改）
     */
    private void applyWhiteKey(BufferedImage image) {
        int width = image.getWidth();
        int height = image.getHeight();
        int[] pixels = image.getRGB(0, 0, width, height, null, 0, width);
        int span = WHITE_THRESHOLD - INK_THRESHOLD;
        for (int i = 0; i < pixels.length; i++) {
            int pixel = pixels[i];
            int red = (pixel >> 16) & 0xFF;
            int green = (pixel >> 8) & 0xFF;
            int blue = pixel & 0xFF;
            int min = Math.min(red, Math.min(green, blue));
            int alpha;
            if (min >= WHITE_THRESHOLD) {
                alpha = 0;
            } else if (min <= INK_THRESHOLD) {
                alpha = 255;
            } else {
                alpha = (WHITE_THRESHOLD - min) * 255 / span;
            }
            pixels[i] = (alpha << 24) | (pixel & 0x00FFFFFF);
        }
        image.setRGB(0, 0, width, height, pixels, 0, width);
    }

    /**
     * 裁掉四周透明区域，并保留少量边距
     *
     * @param image ARGB 图
     * @return 裁剪后的图；无有效像素时返回 {@code null}
     */
    private BufferedImage trim(BufferedImage image) {
        int width = image.getWidth();
        int height = image.getHeight();
        int[] pixels = image.getRGB(0, 0, width, height, null, 0, width);
        int minX = width;
        int minY = height;
        int maxX = -1;
        int maxY = -1;
        for (int y = 0; y < height; y++) {
            for (int x = 0; x < width; x++) {
                if (((pixels[y * width + x] >>> 24) & 0xFF) > ALPHA_CUTOFF) {
                    minX = Math.min(minX, x);
                    minY = Math.min(minY, y);
                    maxX = Math.max(maxX, x);
                    maxY = Math.max(maxY, y);
                }
            }
        }
        if (maxX < 0) {
            return null;
        }
        int x = Math.max(0, minX - TRIM_PADDING);
        int y = Math.max(0, minY - TRIM_PADDING);
        int w = Math.min(width, maxX + TRIM_PADDING + 1) - x;
        int h = Math.min(height, maxY + TRIM_PADDING + 1) - y;
        if (w < MIN_EDGE || h < MIN_EDGE) {
            throw new BizException(ErrorCode.PARAM_ERROR, "biz.contract.service.seal-image-too-small",
                    "图片有效区域过小，请上传更清晰的图片");
        }
        BufferedImage target = new BufferedImage(w, h, BufferedImage.TYPE_INT_ARGB);
        Graphics2D graphics = target.createGraphics();
        try {
            graphics.drawImage(image, -x, -y, null);
        } finally {
            graphics.dispose();
        }
        return target;
    }

    /**
     * 等比缩小到最长边上限
     *
     * @param image ARGB 图
     * @return 缩放后的图
     */
    private BufferedImage scaleDown(BufferedImage image) {
        int maxEdge = Math.max(image.getWidth(), image.getHeight());
        if (maxEdge <= MAX_EDGE) {
            return image;
        }
        double ratio = (double) MAX_EDGE / maxEdge;
        int width = Math.max(1, (int) Math.round(image.getWidth() * ratio));
        int height = Math.max(1, (int) Math.round(image.getHeight() * ratio));
        BufferedImage target = new BufferedImage(width, height, BufferedImage.TYPE_INT_ARGB);
        Graphics2D graphics = target.createGraphics();
        try {
            graphics.setRenderingHint(RenderingHints.KEY_INTERPOLATION,
                    RenderingHints.VALUE_INTERPOLATION_BILINEAR);
            graphics.drawImage(image, 0, 0, width, height, null);
        } finally {
            graphics.dispose();
        }
        return target;
    }

    /**
     * 输出 PNG
     *
     * @param image 图片
     * @return PNG 字节
     */
    private byte[] writePng(BufferedImage image) {
        try (ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            ImageIO.write(image, "png", output);
            return output.toByteArray();
        } catch (IOException ex) {
            throw new BizException(ErrorCode.PARAM_ERROR, "biz.contract.service.seal-image-write-failed",
                    "图片处理失败：" + ex.getMessage());
        }
    }
}
