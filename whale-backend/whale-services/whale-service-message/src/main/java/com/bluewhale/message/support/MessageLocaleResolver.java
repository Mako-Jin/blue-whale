package com.bluewhale.message.support;

import com.bluewhale.common.core.i18n.LocaleSupport;
import com.bluewhale.message.config.MessageLocaleProperties;
import com.bluewhale.message.dto.MessageRecipient;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * 接收者语言解析：决定每条消息、每个接收人用哪种语言渲染。
 *
 * <p>口径（三档回落，与 auth {@code UserLocaleResolver} 一致）：</p>
 * <ol>
 *   <li>请求显式 {@code locale}（生产者知道接收人语言时的逃生口）；</li>
 *   <li>用户 {@code ui.locale}（auth 按「用户 &gt; 租户 &gt; 平台默认」合并后的生效值）；</li>
 *   <li>平台默认 {@link LocaleSupport#DEFAULT_LANGUAGE}。</li>
 * </ol>
 *
 * <p>只有带 {@code userId} 的接收人能查用户配置；只有邮箱/手机号的接收人一律按默认语言。
 * 解析结果写回 {@link MessageRecipient#locale} 并随 {@code recipients_json} 落库，
 * 异步投递、补偿与重试都从落库值取语言，不再回查 auth。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class MessageLocaleResolver {

    private final MessageLocaleProperties properties;

    private final AuthUserLocaleClient localeClient;

    /**
     * 归一化请求级语言。
     *
     * <p>非法标签不拒绝发送（语言是展示层属性），只记 WARN 并当作未指定，
     * 继续走用户配置与默认语言。</p>
     *
     * @param locale 请求显式语言
     * @return 归一化语言；未指定或不受支持时返回 {@code null}
     */
    public String explicitLocale(String locale) {
        if (locale == null || locale.isBlank()) {
            return null;
        }
        String normalized = LocaleSupport.normalize(locale);
        if (normalized == null) {
            log.warn("忽略不受支持的消息语言标签：{}", locale);
        }
        return normalized;
    }

    /**
     * 给每个接收人填充生效语言。
     *
     * <p>显式语言覆盖全部接收人；否则按用户配置逐人填，已带语言的接收人保留原值
     * （重试与补偿链路从落库值取语言，不再回查 auth）。</p>
     *
     * @param recipients      接收人列表
     * @param explicitLocale  请求级语言（可为 {@code null}）
     * @param tenantId        租户 ID
     */
    public void fill(List<MessageRecipient> recipients, String explicitLocale, Long tenantId) {
        if (recipients == null || recipients.isEmpty()) {
            return;
        }
        if (explicitLocale != null) {
            for (MessageRecipient recipient : recipients) {
                recipient.setLocale(explicitLocale);
            }
            return;
        }
        Map<Long, String> resolved = properties.isEnabled()
                ? localeClient.resolveBatch(tenantId, userIdsOf(recipients))
                : Map.of();
        for (MessageRecipient recipient : recipients) {
            if (recipient.getLocale() != null) {
                continue;
            }
            String locale = recipient.getUserId() == null ? null : resolved.get(recipient.getUserId());
            recipient.setLocale(locale == null ? LocaleSupport.DEFAULT_LANGUAGE : locale);
        }
    }

    /**
     * 决定消息记录层（标题/正文落库值）使用哪种语言。
     *
     * <p>站内信收件箱读的是记录层标题/正文，所以「全体接收人语言一致」时直接用该语言，
     * 单人通知因此天然本地化；多语言广播无法用一条记录表达，回落默认语言，
     * 各接收人仍按自己的语言收到外部渠道消息。</p>
     *
     * @param explicitLocale 请求级语言（可为 {@code null}）
     * @param recipients     接收人列表
     * @return 记录层语言
     */
    public String recordLocale(String explicitLocale, List<MessageRecipient> recipients) {
        if (explicitLocale != null) {
            return explicitLocale;
        }
        String only = null;
        if (recipients != null) {
            for (MessageRecipient recipient : recipients) {
                String locale = localeOrDefault(recipient);
                if (only == null) {
                    only = locale;
                } else if (!only.equals(locale)) {
                    return LocaleSupport.DEFAULT_LANGUAGE;
                }
            }
        }
        return only == null ? LocaleSupport.DEFAULT_LANGUAGE : only;
    }

    /**
     * 按语言分组（保持首次出现顺序，供分组渲染与一次性召回模板）。
     *
     * @param recipients 接收人列表
     * @return {语言: 接收人}；顺序与入参首次出现顺序一致
     */
    public Map<String, List<MessageRecipient>> groupByLocale(List<MessageRecipient> recipients) {
        Map<String, List<MessageRecipient>> groups = new LinkedHashMap<>();
        if (recipients == null) {
            return groups;
        }
        for (MessageRecipient recipient : recipients) {
            groups.computeIfAbsent(localeOrDefault(recipient), key -> new ArrayList<>()).add(recipient);
        }
        return groups;
    }

    /**
     * 取接收人语言（空值回落默认语言）。
     *
     * @param recipient 接收人
     * @return 归一化语言
     */
    public static String localeOrDefault(MessageRecipient recipient) {
        if (recipient == null || recipient.getLocale() == null || recipient.getLocale().isBlank()) {
            return LocaleSupport.DEFAULT_LANGUAGE;
        }
        String normalized = LocaleSupport.normalize(recipient.getLocale());
        return normalized == null ? LocaleSupport.DEFAULT_LANGUAGE : normalized;
    }

    /**
     * 收集接收人 ID（去重，保留顺序）。
     *
     * @param recipients 接收人列表
     * @return 用户 ID 列表
     */
    private static List<Long> userIdsOf(List<MessageRecipient> recipients) {
        List<Long> userIds = new ArrayList<>(recipients.size());
        for (MessageRecipient recipient : recipients) {
            if (recipient != null && recipient.getUserId() != null) {
                userIds.add(recipient.getUserId());
            }
        }
        return userIds;
    }
}
