package com.bluewhale.contract.esign;

import com.bluewhale.common.core.exception.BizException;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import javax.imageio.ImageIO;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * 印章图片规范化测试：去白底、裁边、保留已有透明通道。
 *
 * @author BlueWhale
 */
class SealImageProcessorTest {

    private final SealImageProcessor processor = new SealImageProcessor();

    @Test
    @DisplayName("白底黑字：白底转透明，四周空白被裁掉")
    void shouldRemoveWhiteBackgroundAndTrim() throws Exception {
        BufferedImage source = new BufferedImage(80, 60, BufferedImage.TYPE_INT_RGB);
        Graphics2D graphics = source.createGraphics();
        graphics.setColor(Color.WHITE);
        graphics.fillRect(0, 0, 80, 60);
        graphics.setColor(Color.BLACK);
        graphics.fillRect(30, 25, 20, 10);
        graphics.dispose();

        BufferedImage result = ImageIO.read(new ByteArrayInputStream(processor.normalize(png(source))));

        assertThat(result.getWidth()).isBetween(20, 40);
        assertThat(result.getHeight()).isBetween(10, 30);
        assertThat(alpha(result, 0, 0)).isZero();
        assertThat(alpha(result, result.getWidth() / 2, result.getHeight() / 2)).isEqualTo(255);
    }

    @Test
    @DisplayName("已带透明通道的 PNG：保留原 alpha，只裁边")
    void shouldKeepExistingTransparency() throws Exception {
        BufferedImage source = new BufferedImage(40, 40, BufferedImage.TYPE_INT_ARGB);
        Graphics2D graphics = source.createGraphics();
        graphics.setColor(new Color(200, 20, 20, 255));
        graphics.fillRect(10, 10, 20, 20);
        graphics.dispose();

        BufferedImage result = ImageIO.read(new ByteArrayInputStream(processor.normalize(png(source))));

        assertThat(alpha(result, 0, 0)).isZero();
        int center = result.getRGB(result.getWidth() / 2, result.getHeight() / 2);
        assertThat((center >>> 24) & 0xFF).isEqualTo(255);
        assertThat((center >> 16) & 0xFF).isGreaterThan(150);
    }

    @Test
    @DisplayName("纯白图片：去背景后无有效内容，拒绝入库")
    void shouldRejectBlankImage() {
        BufferedImage source = new BufferedImage(30, 30, BufferedImage.TYPE_INT_RGB);
        Graphics2D graphics = source.createGraphics();
        graphics.setColor(Color.WHITE);
        graphics.fillRect(0, 0, 30, 30);
        graphics.dispose();

        assertThatThrownBy(() -> processor.normalize(png(source)))
                .isInstanceOf(BizException.class);
    }

    /**
     * 读取像素 alpha。
     *
     * @param image  图片
     * @param x      横坐标
     * @param y      纵坐标
     * @return alpha 值
     */
    private static int alpha(BufferedImage image, int x, int y) {
        return (image.getRGB(x, y) >>> 24) & 0xFF;
    }

    /**
     * 编码为 PNG。
     *
     * @param image 图片
     * @return PNG 字节
     */
    private static byte[] png(BufferedImage image) throws Exception {
        try (ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            ImageIO.write(image, "png", output);
            return output.toByteArray();
        }
    }
}
