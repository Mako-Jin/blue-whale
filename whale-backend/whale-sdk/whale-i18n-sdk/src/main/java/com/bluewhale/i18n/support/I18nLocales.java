package com.bluewhale.i18n.support;

import java.util.Locale;

/**
 * 数据库 / 缓存层语言键归一化工具。
 *
 * <p>HTTP、网关与前端统一使用 BCP-47 语言标签（{@code zh-CN} / {@code en-US}），
 * 而 {@code sys_i18n_message.locale} 与 Redis 缓存键沿用 JDK 的
 * {@link Locale#toString()} 口径（{@code zh_CN} / {@code en_US}）。两种写法混用会
 * 导致「管理端按 {@code zh-CN} 写入、运行期按 {@code zh_CN} 查询永远不命中」，
 * 因此 SDK 在边界处统一用本工具转换，调用方不需要关心存储格式。</p>
 *
 * @author BlueWhale
 */
public final class I18nLocales {

    /** 默认语言键：简体中文（与 LocaleSupport.DEFAULT_LANGUAGE 同源） */
    public static final String DEFAULT_KEY = "zh_CN";

    /** 简体中文语言键 */
    public static final String CHINESE_KEY = "zh_CN";

    /** 美式英语语言键 */
    public static final String ENGLISH_KEY = "en_US";

    /**
     * 私有构造器：工具类，禁止实例化
     */
    private I18nLocales() {
    }

    /**
     * 把任意语言标签归一化为受支持的存储键。
     *
     * @param tag 语言标签，如 {@code zh-CN}、{@code zh_CN}、{@code en}、{@code en-US}
     * @return {@code zh_CN} / {@code en_US}；空值或不受支持时返回 {@code null}
     */
    public static String toKey(String tag) {
        if (tag == null) {
            return null;
        }
        String value = tag.trim().replace('_', '-').toLowerCase(Locale.ROOT);
        if (value.isEmpty()) {
            return null;
        }
        if (value.startsWith("en")) {
            return ENGLISH_KEY;
        }
        if (value.startsWith("zh")) {
            return CHINESE_KEY;
        }
        return null;
    }

    /**
     * 把 Locale 归一化为受支持的存储键。
     *
     * <p>涵盖 {@link Locale#ENGLISH}（{@code toString()} 为 {@code en}）这类没有国家
     * 后缀的写法，避免拿 {@code en} 去匹配 {@code en_US} 行而静默回落到中文。</p>
     *
     * @param locale 语言环境，可为 {@code null}
     * @return {@code zh_CN} / {@code en_US}；不受支持或为空时返回 {@link #DEFAULT_KEY}
     */
    public static String toKey(Locale locale) {
        if (locale == null) {
            return DEFAULT_KEY;
        }
        String key = toKey(locale.toLanguageTag());
        return key == null ? DEFAULT_KEY : key;
    }

    /**
     * 把存储键还原为 Locale，供属性文件解析使用。
     *
     * @param key 存储键，如 {@code zh_CN}、{@code en_US}
     * @return 对应 Locale；无法识别时返回默认中文
     */
    public static Locale toLocale(String key) {
        String normalized = toKey(key);
        String tag = (normalized == null ? DEFAULT_KEY : normalized).replace('_', '-');
        return Locale.forLanguageTag(tag);
    }
}
