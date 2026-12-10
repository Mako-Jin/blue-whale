package com.bluewhale.im.support.content;

import com.bluewhale.im.support.AttachmentPayloadValidator;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.Set;

/**
 * 附件类内容处理器：{@code IMAGE} / {@code FILE}。
 *
 * <p>文件本体由 {@code whale-file} 承载，消息只保存 {@code fileId} 等引用字段；
 * 字段白名单与 MIME 校验复用 {@link AttachmentPayloadValidator}。</p>
 *
 * @author BlueWhale
 */
@Component
@RequiredArgsConstructor
public class AttachmentContentTypeHandler implements ContentTypeHandler {

    /** 支持的内容类型 */
    private static final Set<String> TYPES = Set.of("IMAGE", "FILE");

    private final AttachmentPayloadValidator attachmentPayloadValidator;

    @Override
    public boolean supports(String contentType) {
        return TYPES.contains(contentType);
    }

    @Override
    public boolean clientSendable() {
        return true;
    }

    @Override
    public String normalize(String contentType, String content) {
        return attachmentPayloadValidator.validateAndNormalize(contentType, content);
    }
}
