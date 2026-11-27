package com.bluewhale.message.support;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.exception.ErrorCode;
import com.bluewhale.common.core.i18n.LocaleSupport;
import com.bluewhale.common.tenant.TenantContext;
import com.bluewhale.message.mapper.MessageTemplateMapper;
import com.bluewhale.message.po.MessageTemplatePo;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

import java.util.Locale;

/**
 * 消息模板召回：按「租户 → 平台租户」与「目标语言 → 默认语言」两级回落。
 *
 * <p>四种组合按顺序命中：当前租户+目标语言 → 当前租户+{@code zh-CN} →
 * 平台租户+目标语言 → 平台租户+{@code zh-CN}。业务租户没配英文版是常态，
 * 缺译文一律回落中文而不是发不出去。</p>
 *
 * <p>召回与发送分开放：发送内核只管「拿模板渲染」，模板在哪一层命中由本类决定，
 * 单测可以直接桩接语言维度，不必对着 MyBatis-Plus 的条件包装器较劲。</p>
 *
 * @author BlueWhale
 */
@Component
@RequiredArgsConstructor
public class MessageTemplateLookup {

    /** 模板启用状态 */
    private static final int TEMPLATE_ENABLED = 1;

    private final MessageTemplateMapper templateMapper;

    /**
     * 查模板（发送期使用，不抛异常）。
     *
     * <p>投递期模板被人删除或停用时退回记录层已渲染的文案，避免消息永久卡在待投递。</p>
     *
     * @param templateCode 模板编码（大小写不敏感）
     * @param locale       目标语言（空值按默认语言）
     * @return 模板；四种组合都不存在时为 {@code null}
     */
    public MessageTemplatePo find(String templateCode, String locale) {
        if (!StringUtils.hasText(templateCode)) {
            return null;
        }
        String code = templateCode.trim().toUpperCase(Locale.ROOT);
        String target = normalize(locale);
        MessageTemplatePo template = select(code, target);
        if (template == null) {
            template = select(code, LocaleSupport.DEFAULT_LANGUAGE);
        }
        Long tenantId = TenantContext.get();
        if (template == null && tenantId != null && tenantId != TenantContext.DEFAULT_TENANT_ID) {
            TenantContext.set(TenantContext.DEFAULT_TENANT_ID);
            try {
                template = select(code, target);
                if (template == null) {
                    template = select(code, LocaleSupport.DEFAULT_LANGUAGE);
                }
            } finally {
                TenantContext.set(tenantId);
            }
        }
        return template;
    }

    /**
     * 查模板（发送入口使用，缺失即拒绝）。
     *
     * @param templateCode 模板编码
     * @param locale       目标语言
     * @return 模板；未使用模板时为 {@code null}
     * @throws BizException 四种组合都不存在
     */
    public MessageTemplatePo require(String templateCode, String locale) {
        if (!StringUtils.hasText(templateCode)) {
            return null;
        }
        MessageTemplatePo template = find(templateCode, locale);
        if (template == null) {
            String code = templateCode.trim().toUpperCase(Locale.ROOT);
            throw new BizException(ErrorCode.NOT_FOUND, "message.template.not-found",
                    "消息模板不存在: " + code + "（语言 " + normalize(locale) + "）",
                    code, normalize(locale));
        }
        return template;
    }

    /**
     * 在当前租户上下文中按编码与语言查询启用模板。
     *
     * @param templateCode 模板编码（已大写）
     * @param locale       模板语言
     * @return 模板；不存在时为 {@code null}
     */
    private MessageTemplatePo select(String templateCode, String locale) {
        LambdaQueryWrapper<MessageTemplatePo> wrapper = new LambdaQueryWrapper<>();
        wrapper.eq(MessageTemplatePo::getTemplateCode, templateCode)
                .eq(MessageTemplatePo::getLocale, locale)
                .eq(MessageTemplatePo::getStatus, TEMPLATE_ENABLED);
        return templateMapper.selectOne(wrapper);
    }

    /**
     * 归一化语言标签：不受支持的标签按默认语言处理（召回不因脏标签报错）。
     *
     * @param locale 原始标签
     * @return 归一化语言
     */
    private static String normalize(String locale) {
        String normalized = LocaleSupport.normalize(locale);
        return normalized == null ? LocaleSupport.DEFAULT_LANGUAGE : normalized;
    }
}
