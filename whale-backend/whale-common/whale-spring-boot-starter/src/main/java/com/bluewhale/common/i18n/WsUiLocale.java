package com.bluewhale.common.i18n;

import com.bluewhale.common.core.i18n.LocaleSupport;
import org.springframework.context.i18n.LocaleContextHolder;

import java.util.Locale;
import java.util.Map;

/**
 * WebSocket 帧处理线程的语言上下文绑定。
 *
 * <p>HTTP 请求线程由 {@link LocaleContextFilter} 写入 {@code LocaleContextHolder}，
 * 但 WebSocket 升级后的帧处理运行在容器线程上，没有语言上下文——直接用
 * {@link ResultMessages} 解析错误帧会固定回落中文。约定：握手拦截器在
 * {@code beforeHandshake} 里调用 {@link #stash} 把语言存入会话属性；帧处理器
 * （{@code handleTextMessage} 等）入口用 {@link #bind} 按会话语言设置
 * {@code LocaleContextHolder}，{@code finally} 里 {@link #restore} 还原。</p>
 *
 * @author BlueWhale
 */
public final class WsUiLocale {

    /** 会话属性键：握手阶段解析的界面语言 */
    public static final String ATTR = "whale.ws.ui-locale";

    /**
     * 私有构造：工具类禁止实例化
     */
    private WsUiLocale() {
    }

    /**
     * 握手阶段解析语言并暂存到会话属性。
     *
     * <p>{@code X-Lang} 优先，其次 {@code Accept-Language}，都不支持时
     * 不暂存（帧处理按默认中文回落，与 {@link ResultMessages} 口径一致）。</p>
     *
     * @param attributes           会话属性
     * @param langHeader           {@code X-Lang} 头（可为 {@code null}）
     * @param acceptLanguageHeader {@code Accept-Language} 头（可为 {@code null}）
     */
    public static void stash(Map<String, Object> attributes, String langHeader, String acceptLanguageHeader) {
        String language = LocaleSupport.resolve(langHeader, acceptLanguageHeader);
        if (language != null) {
            attributes.put(ATTR, Locale.forLanguageTag(language));
        }
    }

    /**
     * 帧处理入口：按会话语言绑定 {@code LocaleContextHolder}。
     *
     * @param attributes 会话属性
     * @return 绑定前的线程语言；未暂存语言时返回 {@code null}（无需还原）
     */
    public static Locale bind(Map<String, Object> attributes) {
        if (!(attributes.get(ATTR) instanceof Locale locale)) {
            return null;
        }
        Locale previous = LocaleContextHolder.getLocale();
        LocaleContextHolder.setLocale(locale);
        return previous;
    }

    /**
     * 帧处理出口：还原线程语言。
     *
     * @param previous {@link #bind} 的返回值
     */
    public static void restore(Locale previous) {
        if (previous != null) {
            LocaleContextHolder.setLocale(previous);
        }
    }
}
