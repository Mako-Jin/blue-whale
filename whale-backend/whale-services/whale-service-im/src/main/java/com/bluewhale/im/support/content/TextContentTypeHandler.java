package com.bluewhale.im.support.content;

import org.springframework.stereotype.Component;

import java.util.Set;

/**
 * 文本类内容处理器：{@code TEXT} / {@code MARKDOWN} / {@code CARD}。
 *
 * <p>文本本身就是原文，卡片是服务端生成的 JSON，均不做字段裁剪，原样落库。</p>
 *
 * @author BlueWhale
 */
@Component
public class TextContentTypeHandler implements ContentTypeHandler {

    /** 支持的内容类型 */
    private static final Set<String> TYPES = Set.of("TEXT", "MARKDOWN", "CARD");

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
        return content;
    }
}
