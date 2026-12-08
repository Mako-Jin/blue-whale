package com.bluewhale.im.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.exception.ErrorCode;
import com.bluewhale.common.tenant.TenantContext;
import com.bluewhale.im.po.ImConversationPo;
import com.bluewhale.im.po.ImConversationMemberPo;
import com.bluewhale.im.mapper.ImConversationMapper;
import com.bluewhale.im.mapper.ImConversationMemberMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/**
 * 会话成员校验：统一收口「会话存在 + 归属租户一致 + 当前用户是成员」判定。
 *
 * <p>所有会话与消息读写入口都必须先经过本类，避免各服务重复实现导致越权口径漂移。</p>
 *
 * <p><b>租户断言是第二道闸</b>：租户插件在 {@code TenantContext} 为空（后台线程、
 * 未传播上下文）或表被误加入忽略白名单时会整体跳过过滤；本类改用
 * {@code selectByIdWithTenant} 显式取回 {@code tenant_id} 并与当前租户比对，
 * 使隔离不依赖插件配置是否正确。</p>
 *
 * @author BlueWhale
 */
@Component
@RequiredArgsConstructor
public class ImConversationGuard {

    private final ImConversationMapper conversationMapper;

    private final ImConversationMemberMapper memberMapper;

    /**
     * 校验会话存在、租户一致且当前用户为成员。
     *
     * <p>会话不存在、跨租户与无权访问返回同一提示，避免侧信道泄露会话是否存在。</p>
     *
     * @param conversationId 会话ID
     * @param userId         当前用户ID
     * @return 会话实体
     */
    public ImConversationPo requireMember(Long conversationId, Long userId) {
        ImConversationPo conversation = conversationMapper.selectByIdWithTenant(conversationId);
        if (conversation == null) {
            throw notAccessible();
        }
        Long tenantId = TenantContext.get();
        /* 无租户上下文的链路（内部调用、未传播的后台任务）与插件口径一致：不做租户比对。
           有上下文时严格比对，插件被关闭/忽略也拦得住 */
        if (tenantId != null && conversation.getTenantId() != null
                && !tenantId.equals(conversation.getTenantId())) {
            throw notAccessible();
        }
        if (requireMemberRecord(conversationId, userId) == null) {
            throw notAccessible();
        }
        return conversation;
    }

    /**
     * 读取当前用户的成员记录（校验成员身份并返回角色信息）。
     *
     * <p>不存在时返回 {@code null}，由调用方决定提示口径；群管理类操作需要拿到
     * {@code role} 判断权限，故单独提供本方法，避免重复查询。</p>
     *
     * @param conversationId 会话ID
     * @param userId         当前用户ID
     * @return 成员记录；非成员返回 {@code null}
     */
    public ImConversationMemberPo requireMemberRecord(Long conversationId, Long userId) {
        LambdaQueryWrapper<ImConversationMemberPo> wrapper = new LambdaQueryWrapper<>();
        wrapper.eq(ImConversationMemberPo::getConversationId, conversationId);
        wrapper.eq(ImConversationMemberPo::getUserId, userId);
        return memberMapper.selectOne(wrapper);
    }

    /**
     * 统一的「不存在/无权访问」异常：跨租户与不存在同码同文案，避免探测会话是否存在。
     *
     * @return 业务异常
     */
    private static BizException notAccessible() {
        return new BizException(ErrorCode.NOT_FOUND, "im.conversation.not-accessible", "会话不存在或无权访问");
    }
}
