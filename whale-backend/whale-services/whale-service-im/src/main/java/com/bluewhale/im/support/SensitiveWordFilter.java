package com.bluewhale.im.support;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.exception.ErrorCode;
import com.bluewhale.im.config.ImSecurityProperties;
import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * 文本消息敏感词校验。
 *
 * <p>只校验 {@code TEXT} / {@code MARKDOWN} 的原文；附件与卡片是结构化引用，
 * 不在这里做文本匹配。词库来自配置，启动时归一化为小写并去空，运行时只读，
 * 因此不需要加锁。</p>
 *
 * <p>当前实现是逐词子串匹配：词库规模是运维手工维护的几十到几百条，
 * 简单匹配足够；若后续词库上千，再换 DFA/AC 自动机，接口保持不变。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class SensitiveWordFilter {

    /** 内容类型：纯文本 */
    private static final String TYPE_TEXT = "TEXT";

    /** 内容类型：Markdown */
    private static final String TYPE_MARKDOWN = "MARKDOWN";

    private final ImSecurityProperties properties;

    /** 归一化后的词库（小写、去空） */
    private List<String> words = List.of();

    /**
     * 启动时归一化词库。
     */
    @PostConstruct
    void init() {
        List<String> normalized = new ArrayList<>();
        for (String word : properties.getSensitiveWords()) {
            if (StringUtils.hasText(word)) {
                normalized.add(word.trim().toLowerCase(Locale.ROOT));
            }
        }
        this.words = List.copyOf(normalized);
        if (!this.words.isEmpty()) {
            log.info("敏感词校验已启用，词条数={}", this.words.size());
        }
    }

    /**
     * 校验文本内容；命中敏感词抛出参数异常。
     *
     * @param contentType 内容类型
     * @param content     消息原文
     */
    public void check(String contentType, String content) {
        if (!properties.isSensitiveWordEnabled() || words.isEmpty()
                || !StringUtils.hasText(content)) {
            return;
        }
        if (!TYPE_TEXT.equals(contentType) && !TYPE_MARKDOWN.equals(contentType)) {
            return;
        }
        String lower = content.toLowerCase(Locale.ROOT);
        for (String word : words) {
            if (lower.contains(word)) {
                throw new BizException(ErrorCode.PARAM_ERROR, "im.message.sensitive-word", "消息包含敏感词");
            }
        }
    }
}
