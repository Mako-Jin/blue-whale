package com.bluewhale.auth.application.service;

import java.util.List;
import java.util.Map;

/**
 * 用户语言解析：用户 {@code ui.locale} &gt; 租户 {@code ui.locale} &gt; 平台默认 {@code zh-CN}。
 *
 * <p>供消息、告警等无请求上下文的异步链路使用。auth 只负责按优先级合并与归一化，
 * 不解释语言在模板中的使用方式。</p>
 *
 * @author BlueWhale
 */
public interface UserLocaleResolver {

    /**
     * 解析单个用户的生效语言。
     *
     * @param tenantId 租户 ID，可空（空时返回默认语言）
     * @param userId   用户 ID，可空（空时返回默认语言）
     * @return {@code zh-CN} 或 {@code en-US}；未配置或非法值回落 {@code zh-CN}
     */
    String resolve(Long tenantId, Long userId);

    /**
     * 批量解析多个用户的生效语言。
     *
     * @param tenantId 租户 ID，可空（空时返回空映射）
     * @param userIds  用户 ID 列表，可空
     * @return {userId: locale}；每个入参用户都有一项，未配置回落默认语言
     */
    Map<Long, String> resolveBatch(Long tenantId, List<Long> userIds);
}
