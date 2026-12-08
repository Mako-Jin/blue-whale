package com.bluewhale.im.support.content;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.exception.ErrorCode;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.List;

/**
 * 消息内容类型校验入口：把 {@code contentType} 分派给对应的 {@link ContentTypeHandler}。
 *
 * <p>客户端发送只允许 {@link ContentTypeHandler#clientSendable()} 为真的类型；
 * 服务端/机器人写入走 {@link #normalizeForServer}，可使用系统提示等内部类型。</p>
 *
 * @author BlueWhale
 */
@Component
@RequiredArgsConstructor
public class MessageContentValidator {

    private final List<ContentTypeHandler> handlers;

    /**
     * 校验并归一化客户端提交的消息内容。
     *
     * @param contentType 内容类型
     * @param content     原始内容
     * @return 归一化后的内容
     */
    public String normalizeForClient(String contentType, String content) {
        ContentTypeHandler handler = requireHandler(contentType);
        if (!handler.clientSendable()) {
            throw new BizException(ErrorCode.PARAM_ERROR, "im.message.content-type-forbidden",
                    "该消息类型不允许客户端发送");
        }
        return handler.normalize(contentType, content);
    }

    /**
     * 校验并归一化服务端或机器人写入的消息内容（允许内部类型）。
     *
     * @param contentType 内容类型
     * @param content     原始内容
     * @return 归一化后的内容
     */
    public String normalizeForServer(String contentType, String content) {
        return requireHandler(contentType).normalize(contentType, content);
    }

    /**
     * 按内容类型定位处理器。
     *
     * @param contentType 内容类型
     * @return 处理器
     */
    private ContentTypeHandler requireHandler(String contentType) {
        for (ContentTypeHandler handler : handlers) {
            if (handler.supports(contentType)) {
                return handler;
            }
        }
        throw new BizException(ErrorCode.PARAM_ERROR, "im.message.content-type-unsupported", "不支持的消息内容类型");
    }
}
