package com.bluewhale.common.i18n;

import com.bluewhale.common.core.i18n.LocaleSupport;
import org.springframework.context.i18n.LocaleContext;
import org.springframework.context.i18n.LocaleContextHolder;

import java.util.Locale;

/**
 * 结果对象文案（原因/提示）本地化。
 *
 * <p>与 {@code GlobalExceptionHandler} 的错误文案解析分开：这里处理的是
 * {@code Result.fail}、{@code ChannelResult}、{@code MessageDispatchResult} 等
 * 结果对象里会随响应返回给前端的说明文字。中文兜底文案由调用方原地提供，
 * 与迁移前逐字一致；命中词条时按当前请求语言解析，未命中（含词条包缺失）
 * 时回落到中文兜底，保证既有中文断言与展示不变。</p>
 *
 * <p>没有请求语言上下文（定时任务、异步线程直调）时固定按
 * {@link LocaleSupport#DEFAULT_LOCALE} 解析，避免 JVM 默认语言导致文案漂移。</p>
 *
 * @author BlueWhale
 */
public final class ResultMessages {

    /** 公共词条解析器（i18n/common，随 starter 分发） */
    private static final CommonMessageResolver RESOLVER = new CommonMessageResolver();

    /**
     * 工具类不实例化。
     */
    private ResultMessages() {
    }

    /**
     * 解析结果文案。
     *
     * @param key         词条键（形如 result.message.channel.email-disabled）
     * @param defaultText 中文兜底文案，可含 {@code {0}} 占位
     * @param args        占位参数
     * @return 按当前语言解析的文案；未命中时返回渲染后的中文兜底
     */
    public static String text(String key, String defaultText, Object... args) {
        LocaleContext context = LocaleContextHolder.getLocaleContext();
        Locale locale = context != null && context.getLocale() != null
                ? context.getLocale() : LocaleSupport.DEFAULT_LOCALE;
        return RESOLVER.resolve(key, args, locale, render(defaultText, args));
    }

    /**
     * 渲染中文兜底模板，仅替换 {@code {数字}}，不对参数做消息格式化。
     *
     * @param template 中文模板
     * @param args     参数
     * @return 渲染结果；未匹配占位原样保留
     */
    private static String render(String template, Object... args) {
        if (template == null || args == null || args.length == 0) {
            return template;
        }
        String rendered = template;
        for (int i = 0; i < args.length; i++) {
            rendered = rendered.replace("{" + i + "}", String.valueOf(args[i]));
        }
        return rendered;
    }
}
