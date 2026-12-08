package com.bluewhale.im.support.content;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.exception.ErrorCode;
import org.springframework.util.StringUtils;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.node.ObjectNode;

/**
 * 结构化消息 JSON 载荷的解析与字段读取工具。
 *
 * <p>只做「解析为对象 + 读取基础类型 + 受限写入」，不承载具体内容类型的业务规则。</p>
 *
 * @author BlueWhale
 */
final class JsonContentSupport {

    /** 内容非法提示键 */
    private static final String CONTENT_INVALID_KEY = "im.message.content-invalid";

    /** 内容非法提示文案 */
    private static final String CONTENT_INVALID_MESSAGE = "消息内容必须为 JSON 对象";

    /**
     * 工具类禁止实例化。
     */
    private JsonContentSupport() {
    }

    /**
     * 将内容解析为 JSON 对象。
     *
     * @param objectMapper JSON 解析器
     * @param content      原始内容
     * @return JSON 对象节点
     */
    static JsonNode parseObject(ObjectMapper objectMapper, String content) {
        if (!StringUtils.hasText(content)) {
            throw new BizException(ErrorCode.PARAM_ERROR, CONTENT_INVALID_KEY, CONTENT_INVALID_MESSAGE);
        }
        JsonNode node;
        try {
            node = objectMapper.readTree(content);
        } catch (RuntimeException e) {
            throw new BizException(ErrorCode.PARAM_ERROR, CONTENT_INVALID_KEY, CONTENT_INVALID_MESSAGE);
        }
        if (node == null || !node.isObject()) {
            throw new BizException(ErrorCode.PARAM_ERROR, CONTENT_INVALID_KEY, CONTENT_INVALID_MESSAGE);
        }
        return node;
    }

    /**
     * 读取文本字段。
     *
     * @param node  JSON 对象
     * @param field 字段名
     * @return 字段文本；缺失或空返回 {@code null}
     */
    static String text(JsonNode node, String field) {
        JsonNode value = node.get(field);
        if (value == null || value.isNull()) {
            return null;
        }
        String text = value.asText();
        return StringUtils.hasText(text) ? text.trim() : null;
    }

    /**
     * 读取整数字段。
     *
     * @param node  JSON 对象
     * @param field 字段名
     * @return 字段数值；缺失或非数字返回 {@code null}
     */
    static Long number(JsonNode node, String field) {
        JsonNode value = node.get(field);
        if (value == null || value.isNull() || !value.isNumber()) {
            return null;
        }
        return value.asLong();
    }

    /**
     * 读取浮点字段。
     *
     * @param node  JSON 对象
     * @param field 字段名
     * @return 字段数值；缺失或非数字返回 {@code null}
     */
    static Double decimal(JsonNode node, String field) {
        JsonNode value = node.get(field);
        if (value == null || value.isNull() || !value.isNumber()) {
            return null;
        }
        return value.asDouble();
    }

    /**
     * 写入受限长度的文本字段。
     *
     * @param target    目标对象
     * @param field     字段名
     * @param value     字段值
     * @param maxLength 最大长度
     */
    static void putText(ObjectNode target, String field, String value, int maxLength) {
        if (value == null) {
            return;
        }
        target.put(field, value.length() > maxLength ? value.substring(0, maxLength) : value);
    }
}
