package com.bluewhale.im.support.content;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.exception.ErrorCode;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

/**
 * 合并转发消息处理器：{@code MERGE}。
 *
 * <p>只保存标题与被合并消息ID列表。ID 以字符串落库，避免前端 JavaScript 数值精度丢失；
 * 单条合并消息最多引用 100 条，超出直接拒绝。</p>
 *
 * @author BlueWhale
 */
@Component
@RequiredArgsConstructor
public class MergeContentTypeHandler implements ContentTypeHandler {

    /** 标题最大长度 */
    private static final int MAX_TITLE_LENGTH = 128;

    /** 单条合并消息最多引用的消息数 */
    private static final int MAX_MESSAGE_IDS = 100;

    private final ObjectMapper objectMapper;

    @Override
    public boolean supports(String contentType) {
        return "MERGE".equals(contentType);
    }

    @Override
    public boolean clientSendable() {
        return true;
    }

    @Override
    public String normalize(String contentType, String content) {
        JsonNode node = JsonContentSupport.parseObject(objectMapper, content);
        String title = JsonContentSupport.text(node, "title");
        if (!StringUtils.hasText(title)) {
            throw new BizException(ErrorCode.PARAM_ERROR, "im.merge.title-missing", "合并消息缺少标题");
        }
        JsonNode ids = node.get("messageIds");
        if (ids == null || !ids.isArray() || ids.size() == 0) {
            throw new BizException(ErrorCode.PARAM_ERROR, "im.merge.message-ids-invalid", "合并消息的消息ID列表非法");
        }
        if (ids.size() > MAX_MESSAGE_IDS) {
            throw new BizException(ErrorCode.PARAM_ERROR, "im.merge.message-ids-too-many", "合并消息最多引用 100 条消息");
        }
        ArrayNode normalizedIds = objectMapper.createArrayNode();
        for (JsonNode id : ids) {
            if (id == null || !id.isNumber() || id.asLong() <= 0) {
                throw new BizException(ErrorCode.PARAM_ERROR, "im.merge.message-ids-invalid", "合并消息的消息ID列表非法");
            }
            normalizedIds.add(String.valueOf(id.asLong()));
        }
        ObjectNode normalized = objectMapper.createObjectNode();
        normalized.put("title", title.length() > MAX_TITLE_LENGTH
                ? title.substring(0, MAX_TITLE_LENGTH) : title);
        normalized.set("messageIds", normalizedIds);
        return objectMapper.writeValueAsString(normalized);
    }
}
