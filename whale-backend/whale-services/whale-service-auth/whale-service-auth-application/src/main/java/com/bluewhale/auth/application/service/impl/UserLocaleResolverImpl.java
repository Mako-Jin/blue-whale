package com.bluewhale.auth.application.service.impl;

import com.bluewhale.auth.application.model.vo.ConfigBatchItemVO;
import com.bluewhale.auth.application.service.UserConfigBatchService;
import com.bluewhale.auth.application.service.UserLocaleResolver;
import com.bluewhale.common.core.config.UserConfigKeys;
import com.bluewhale.common.core.i18n.LocaleSupport;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * 用户语言解析实现：复用批量配置服务完成「用户 &gt; 租户 &gt; 默认」合并。
 *
 * <p>配置值由前端或租户管理员写入，可能是 JSON 字符串（{@code "en-US"}）、
 * JSON 对象（{@code {"locale":"en-US"}}）或裸标签（{@code en-US}），这里统一宽容解析；
 * 无法识别的值不抛错，直接回落默认中文，避免一个坏配置拖垮整条通知链路。</p>
 *
 * @author BlueWhale
 */
@Service
@RequiredArgsConstructor
public class UserLocaleResolverImpl implements UserLocaleResolver {

    /** JSON 对象中的 locale 字段 */
    private static final Pattern OBJECT_LOCALE = Pattern.compile("\"locale\"\\s*:\\s*\"([^\"]*)\"");

    /** 用户配置批量读取服务 */
    private final UserConfigBatchService userConfigBatchService;

    @Override
    public String resolve(Long tenantId, Long userId) {
        if (tenantId == null || userId == null) {
            return LocaleSupport.DEFAULT_LANGUAGE;
        }
        return resolveBatch(tenantId, List.of(userId))
                .getOrDefault(userId, LocaleSupport.DEFAULT_LANGUAGE);
    }

    @Override
    public Map<Long, String> resolveBatch(Long tenantId, List<Long> userIds) {
        if (userIds == null || userIds.isEmpty()) {
            return Map.of();
        }
        Map<Long, String> result = new LinkedHashMap<>();
        if (tenantId == null) {
            userIds.forEach(userId -> result.put(userId, LocaleSupport.DEFAULT_LANGUAGE));
            return result;
        }
        List<ConfigBatchItemVO> items = userConfigBatchService.batchGet(tenantId, userIds,
                List.of(UserConfigKeys.UI_LOCALE));
        for (ConfigBatchItemVO item : items) {
            if (item.userId() != null) {
                result.put(item.userId(), normalize(item.value()));
            }
        }
        // 批量服务对每个入参用户都会返回一项；这里再兜一层，避免实现调整导致缺项
        userIds.forEach(userId -> result.putIfAbsent(userId, LocaleSupport.DEFAULT_LANGUAGE));
        return result;
    }

    /**
     * 把配置值归一为受支持语言标签。
     *
     * @param raw 配置值，可空
     * @return {@code zh-CN} / {@code en-US}；非法或空值回落默认
     */
    private String normalize(String raw) {
        if (raw == null || raw.isBlank()) {
            return LocaleSupport.DEFAULT_LANGUAGE;
        }
        String value = raw.trim();
        if (value.startsWith("{")) {
            Matcher matcher = OBJECT_LOCALE.matcher(value);
            value = matcher.find() ? matcher.group(1) : null;
        } else if (value.startsWith("\"") && value.endsWith("\"") && value.length() >= 2) {
            value = value.substring(1, value.length() - 1);
        }
        String normalized = LocaleSupport.normalize(value);
        return normalized == null ? LocaleSupport.DEFAULT_LANGUAGE : normalized;
    }
}
