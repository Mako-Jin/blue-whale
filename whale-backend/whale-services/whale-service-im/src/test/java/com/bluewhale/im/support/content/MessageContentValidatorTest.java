package com.bluewhale.im.support.content;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.im.support.AttachmentPayloadValidator;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * {@link MessageContentValidator} 单元测试：内容类型分派、白名单归一化与客户端类型限制。
 *
 * @author BlueWhale
 */
class MessageContentValidatorTest {

    private final ObjectMapper objectMapper = JsonMapper.builder().build();

    private final MessageContentValidator validator = new MessageContentValidator(List.of(
            new TextContentTypeHandler(),
            new AttachmentContentTypeHandler(new AttachmentPayloadValidator(objectMapper)),
            new MediaContentTypeHandler(objectMapper),
            new LocationContentTypeHandler(objectMapper),
            new MergeContentTypeHandler(objectMapper),
            new SystemTipContentTypeHandler(objectMapper)));

    @Test
    @DisplayName("TEXT：原文直接放行")
    void shouldPassThroughText() {
        assertEquals("你好", validator.normalizeForClient("TEXT", "你好"));
    }

    @Test
    @DisplayName("IMAGE：复用附件校验并裁剪白名单字段")
    void shouldNormalizeImage() {
        String normalized = validator.normalizeForClient("IMAGE",
                "{\"fileId\":\"f-1\",\"fileName\":\"a.png\",\"contentType\":\"image/png\",\"extra\":\"x\"}");

        JsonNode node = objectMapper.readTree(normalized);
        assertEquals("f-1", node.path("fileId").asText());
        assertTrue(node.path("extra").isMissingNode());
        assertThrows(BizException.class, () -> validator.normalizeForClient("IMAGE", "{\"fileName\":\"a.png\"}"));
    }

    @Test
    @DisplayName("AUDIO：保留时长并拒绝负时长")
    void shouldNormalizeAudio() {
        String normalized = validator.normalizeForClient("AUDIO",
                "{\"fileId\":\"f-2\",\"contentType\":\"audio/mpeg\",\"duration\":12.5}");

        assertEquals(12.5D, objectMapper.readTree(normalized).path("duration").asDouble());
        assertThrows(BizException.class, () -> validator.normalizeForClient("AUDIO",
                "{\"fileId\":\"f-2\",\"duration\":-1}"));
        assertThrows(BizException.class, () -> validator.normalizeForClient("VIDEO",
                "{\"fileId\":\"f-2\",\"contentType\":\"application/pdf\"}"));
    }

    @Test
    @DisplayName("LOCATION：坐标越界拒绝")
    void shouldValidateLocation() {
        String normalized = validator.normalizeForClient("LOCATION",
                "{\"latitude\":31.2,\"longitude\":121.5,\"name\":\"外滩\"}");

        assertEquals(31.2D, objectMapper.readTree(normalized).path("latitude").asDouble());
        assertThrows(BizException.class, () -> validator.normalizeForClient("LOCATION",
                "{\"latitude\":91,\"longitude\":0}"));
    }

    @Test
    @DisplayName("MERGE：消息ID转字符串并限制数量")
    void shouldNormalizeMerge() {
        String normalized = validator.normalizeForClient("MERGE",
                "{\"title\":\"聊天记录\",\"messageIds\":[1,2,3]}");

        JsonNode ids = objectMapper.readTree(normalized).path("messageIds");
        assertEquals(3, ids.size());
        assertEquals("1", ids.get(0).asText());
        assertThrows(BizException.class, () -> validator.normalizeForClient("MERGE",
                "{\"title\":\"聊天记录\",\"messageIds\":[]}"));
    }

    @Test
    @DisplayName("SYSTEM_TIP：客户端禁止发送，服务端可写入")
    void shouldRejectClientSystemTip() {
        String content = "{\"action\":\"kick\",\"params\":{\"reason\":\"test\"}}";

        assertThrows(BizException.class, () -> validator.normalizeForClient("SYSTEM_TIP", content));
        assertEquals("kick", objectMapper.readTree(validator.normalizeForServer("SYSTEM_TIP", content))
                .path("action").asText());
    }

    @Test
    @DisplayName("未知类型：直接拒绝")
    void shouldRejectUnknownType() {
        assertThrows(BizException.class, () -> validator.normalizeForClient("UNKNOWN", "x"));
    }
}
