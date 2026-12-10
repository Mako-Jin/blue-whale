package com.bluewhale.im.support;

import com.bluewhale.common.core.exception.BizException;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * {@link AttachmentPayloadValidator} 单元测试：白名单归一化与非法内容拒绝。
 *
 * @author BlueWhale
 */
class AttachmentPayloadValidatorTest {

    private final ObjectMapper objectMapper = JsonMapper.builder().build();

    private final AttachmentPayloadValidator validator = new AttachmentPayloadValidator(objectMapper);

    @Test
    @DisplayName("非附件类型原样返回")
    void shouldPassThroughTextContent() {
        assertEquals("你好", validator.validateAndNormalize("TEXT", "你好"));
    }

    @Test
    @DisplayName("图片消息：只保留白名单字段并归一化 fileId")
    void shouldNormalizeImageContent() {
        String content = "{\"fileId\":123,\"fileName\":\"a.png\",\"fileSize\":2048,"
                + "\"contentType\":\"image/png\",\"width\":100,\"height\":200,\"extra\":\"drop-me\"}";

        String normalized = validator.validateAndNormalize("IMAGE", content);

        assertTrue(normalized.contains("\"fileId\":\"123\""));
        assertTrue(normalized.contains("\"fileName\":\"a.png\""));
        assertTrue(normalized.contains("\"width\":100"));
        assertTrue(!normalized.contains("extra"));
    }

    @Test
    @DisplayName("文件消息：缺少 fileId 时拒绝")
    void shouldRejectMissingFileId() {
        assertThrows(BizException.class,
                () -> validator.validateAndNormalize("FILE", "{\"fileName\":\"a.pdf\"}"));
    }

    @Test
    @DisplayName("附件内容不是 JSON 对象时拒绝")
    void shouldRejectNonObjectContent() {
        assertThrows(BizException.class, () -> validator.validateAndNormalize("IMAGE", "not-json"));
        assertThrows(BizException.class, () -> validator.validateAndNormalize("IMAGE", "[1,2]"));
    }

    @Test
    @DisplayName("图片消息：MIME 走白名单，SVG 等脚本载体拒绝")
    void shouldRejectNonBitmapImageMime() {
        assertThrows(BizException.class, () -> validator.validateAndNormalize("IMAGE",
                "{\"fileId\":\"9\",\"contentType\":\"image/svg+xml\"}"));
        assertThrows(BizException.class, () -> validator.validateAndNormalize("IMAGE",
                "{\"fileId\":\"9\",\"contentType\":\"text/html\"}"));
    }

    @Test
    @DisplayName("图片消息：大写 MIME 与不带 MIME 都放行")
    void shouldAcceptBitmapImageMimeCaseInsensitive() {
        String normalized = validator.validateAndNormalize("IMAGE",
                "{\"fileId\":\"9\",\"contentType\":\"IMAGE/WEBP\"}");
        assertTrue(normalized.contains("IMAGE/WEBP"));

        String withoutMime = validator.validateAndNormalize("IMAGE", "{\"fileId\":\"9\"}");
        assertTrue(!withoutMime.contains("contentType"), "未填 MIME 时不应凭空补一个");
    }

    @Test
    @DisplayName("文件消息：常见文档类型放行")
    void shouldAllowWhitelistedMimeForFileMessages() {
        String normalized = validator.validateAndNormalize("FILE",
                "{\"fileId\":\"9\",\"contentType\":\"application/pdf\"}");

        assertTrue(normalized.contains("application/pdf"));
    }

    @Test
    @DisplayName("文件消息：可执行文件/HTML 等非白名单 MIME 拒绝")
    void shouldRejectDangerousFileMime() {
        assertThrows(BizException.class, () -> validator.validateAndNormalize("FILE",
                "{\"fileId\":\"9\",\"contentType\":\"application/x-msdownload\"}"));
        assertThrows(BizException.class, () -> validator.validateAndNormalize("FILE",
                "{\"fileId\":\"9\",\"contentType\":\"text/html\"}"));
        assertThrows(BizException.class, () -> validator.validateAndNormalize("FILE",
                "{\"fileId\":\"9\",\"contentType\":\"image/svg+xml\"}"));
    }

    @Test
    @DisplayName("文件消息：未填 MIME 时不做白名单判定")
    void shouldAllowFileWithoutMime() {
        String normalized = validator.validateAndNormalize("FILE", "{\"fileId\":\"9\"}");

        assertTrue(!normalized.contains("contentType"));
    }

    @Test
    @DisplayName("附件大小为负数时拒绝")
    void shouldRejectNegativeFileSize() {
        assertThrows(BizException.class,
                () -> validator.validateAndNormalize("FILE", "{\"fileId\":\"9\",\"fileSize\":-1}"));
    }

    @Test
    @DisplayName("fileId 超长时拒绝")
    void shouldRejectTooLongFileId() {
        String fileId = "a".repeat(65);

        assertThrows(BizException.class,
                () -> validator.validateAndNormalize("FILE", "{\"fileId\":\"" + fileId + "\"}"));
    }
}
