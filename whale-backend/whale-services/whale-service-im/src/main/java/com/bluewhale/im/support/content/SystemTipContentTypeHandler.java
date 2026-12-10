package com.bluewhale.im.support.content;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.exception.ErrorCode;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.node.ObjectNode;

/**
 * 系统提示消息处理器：{@code SYSTEM_TIP}。
 *
 * <p>系统提示由服务端或机器人生成，客户端提交一律拒绝。载荷只保留 {@code action} 与
 * 可选 {@code params} 对象，避免任意字段透传给前端。</p>
 *
 * @author BlueWhale
 */
@Component
@RequiredArgsConstructor
public class SystemTipContentTypeHandler implements ContentTypeHandler {

    /** 动作名最大长度 */
    private static final int MAX_ACTION_LENGTH = 64;

    private final ObjectMapper objectMapper;

    @Override
    public boolean supports(String contentType) {
        return "SYSTEM_TIP".equals(contentType);
    }

    @Override
    public boolean clientSendable() {
        return false;
    }

    @Override
    public String normalize(String contentType, String content) {
        JsonNode node = JsonContentSupport.parseObject(objectMapper, content);
        String action = JsonContentSupport.text(node, "action");
        if (!StringUtils.hasText(action)) {
            throw new BizException(ErrorCode.PARAM_ERROR, "im.system-tip.action-missing", "系统提示缺少 action");
        }
        if (action.length() > MAX_ACTION_LENGTH) {
            throw new BizException(ErrorCode.PARAM_ERROR, "im.system-tip.action-missing", "系统提示缺少 action");
        }
        ObjectNode normalized = objectMapper.createObjectNode();
        normalized.put("action", action);
        JsonNode params = node.get("params");
        if (params != null && params.isObject()) {
            normalized.set("params", params);
        }
        return objectMapper.writeValueAsString(normalized);
    }
}
