package com.bluewhale.common.i18n;

import com.bluewhale.common.core.i18n.LocaleSupport;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.MessageSource;
import org.springframework.context.NoSuchMessageException;
import org.springframework.context.support.ResourceBundleMessageSource;

import java.nio.charset.StandardCharsets;
import java.util.Locale;

/**
 * 公共错误文案解析器。
 *
 * <p>资源包随 starter 分发（{@code i18n/common/messages*}），因此<b>未接入
 * whale-i18n-sdk 的服务</b>也能返回英文公共错误。已接入 SDK 的服务由主
 * {@code MessageSource}（数据库 > 属性文件）优先命中，本解析器作为第二级兜底。</p>
 *
 * @author BlueWhale
 */
@Slf4j
public class CommonMessageResolver {

    /**
     * 公共错误资源包基础名（ResourceBundle 点号口径，对应 classpath:i18n/common/messages.properties）
     */
    private static final String BASENAME = "i18n.common.messages";

    /**
     * 主消息源未命中哨兵（主消息源永不返回 null，靠哨兵区分「未命中」）
     */
    private static final String MISSING = "__WHALE_I18N_MISSING__";

    /**
     * 主消息源（进程级）：存在 whale-i18n SDK 时为「数据库 &gt; 属性文件」三级回退实现。
     *
     * <p>Result 对象文案、概览快照等静态工具无法注入 Bean，因此由 starter 在所有单例
     * 就绪后写入；未写入时退化为「仅公共资源包」，与接入 SDK 前的行为一致。</p>
     */
    private static volatile MessageSource primaryMessageSource;

    /**
     * 资源包加载器
     */
    private final ResourceBundleMessageSource delegate;

    /**
     * 构造解析器
     */
    public CommonMessageResolver() {
        this.delegate = new ResourceBundleMessageSource();
        this.delegate.setBasename(BASENAME);
        this.delegate.setDefaultEncoding(StandardCharsets.UTF_8.name());
        // 不回落 JVM 默认语言：请求 en-US 时若只有 messages.properties，也应命中默认包而非 zh_CN
        this.delegate.setFallbackToSystemLocale(false);
        this.delegate.setUseCodeAsDefaultMessage(false);
    }

    /**
     * 注册进程级主消息源（由 starter 自动装配调用，业务代码不需要手动调用）。
     *
     * @param messageSource 主消息源；传 {@code null} 表示取消委托
     */
    public static void usePrimaryMessageSource(MessageSource messageSource) {
        primaryMessageSource = messageSource;
    }

    /**
     * 按 Locale 解析文案。
     *
     * <p>解析顺序与平台规则一致：主消息源（数据库 &gt; 属性文件）→ 公共资源包 → 调用方兜底。
     * 公共资源包只在主消息源未命中时兜底，用于未接入 i18n SDK 或 SDK 资源扫描缺失的场景。</p>
     *
     * @param key          文案键
     * @param args         占位参数
     * @param locale       语言环境
     * @param defaultText  未命中时的兜底文案（通常为 ErrorCode 中的中文常量）
     * @return 解析结果；键为空或未命中时返回兜底文案
     */
    public String resolve(String key, Object[] args, Locale locale, String defaultText) {
        if (key == null || key.isBlank()) {
            return defaultText;
        }
        Locale localeToUse = locale == null ? LocaleSupport.DEFAULT_LOCALE : locale;
        String fromPrimary = resolveFromPrimary(key, args, localeToUse);
        if (fromPrimary != null) {
            return fromPrimary;
        }
        try {
            return delegate.getMessage(key, args, localeToUse);
        } catch (NoSuchMessageException ex) {
            log.debug("[i18n] 主消息源与公共资源包均未命中：key={}, locale={}", key, localeToUse);
            return defaultText;
        }
    }

    /**
     * 委托主消息源解析（数据库优先，未命中再走属性文件）。
     *
     * @param key    文案键
     * @param args   占位参数
     * @param locale 语言环境
     * @return 命中的文案；未接入主消息源或未命中时返回 {@code null}
     */
    private String resolveFromPrimary(String key, Object[] args, Locale locale) {
        MessageSource primary = primaryMessageSource;
        if (primary == null) {
            return null;
        }
        try {
            String text = primary.getMessage(key, args, MISSING, locale);
            return MISSING.equals(text) ? null : text;
        } catch (NoSuchMessageException ex) {
            return null;
        }
    }
}
