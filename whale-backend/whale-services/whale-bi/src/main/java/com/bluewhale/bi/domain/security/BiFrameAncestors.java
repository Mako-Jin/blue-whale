package com.bluewhale.bi.domain.security;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;

/**
 * 嵌入页 {@code frame-ancestors} 策略计算。
 *
 * <p>分享配置的域名白名单同时约束「允许谁框」与「允许谁取数」。本类把归一化域名
 * （如 {@code example.com}、{@code *.example.com}）转换为 CSP host-source：白名单
 * 不记录协议与端口，因此同时放行 http/https 与任意端口；同源宿主始终放行（{@code 'self'}）。</p>
 *
 * @author BlueWhale
 */
public final class BiFrameAncestors {

    /** 未命中可用分享时的失败关闭策略 */
    public static final String NONE = "'none'";

    /** 仅允许同源宿主 */
    public static final String SELF = "'self'";

    /** 域名条目合法性（与分享保存期归一化规则一致，同时挡掉响应头注入） */
    private static final Pattern DOMAIN = Pattern.compile(
            "^(\\*\\.)?[a-z0-9]([a-z0-9-]*[a-z0-9])?(\\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*$");

    /**
     * 工具类禁止实例化。
     */
    private BiFrameAncestors() {
    }

    /**
     * 按分享白名单生成 frame-ancestors 取值。
     *
     * @param whitelist 逗号分隔的域名白名单（可空）
     * @return CSP frame-ancestors 取值；至少包含 {@code 'self'}，非法条目被丢弃
     */
    public static String policyOf(String whitelist) {
        List<String> sources = new ArrayList<>();
        sources.add(SELF);
        if (whitelist == null || whitelist.isBlank()) {
            return String.join(" ", sources);
        }
        for (String entry : whitelist.split(",")) {
            String domain = entry == null ? "" : entry.trim().toLowerCase(Locale.ROOT);
            if (domain.isEmpty() || !DOMAIN.matcher(domain).matches()) {
                continue;
            }
            addIfAbsent(sources, "http://" + domain + ":*");
            addIfAbsent(sources, "https://" + domain + ":*");
        }
        return String.join(" ", sources);
    }

    /**
     * 追加去重后的 CSP 来源。
     *
     * @param sources 来源列表
     * @param source 待追加来源
     */
    private static void addIfAbsent(List<String> sources, String source) {
        if (!sources.contains(source)) {
            sources.add(source);
        }
    }
}
