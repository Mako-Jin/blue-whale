package com.bluewhale.bi.application.support;

import com.bluewhale.bi.domain.model.QueryChannel;
import lombok.Data;

/**
 * 取数链路追踪信息（用于查询审计）。
 *
 * <p>只描述「这次渲染从哪来」，不参与权限判断；嵌入与开放通道没有登录态，
 * 因此用户、IP、UA 必须显式传入，不能依赖 {@code RequestContextHolder}。</p>
 *
 * @author BlueWhale
 */
@Data
public class QueryTrace {

    /** 渠道 */
    private QueryChannel channel = QueryChannel.ADMIN;

    /** 分享编码（嵌入渠道） */
    private String shareCode;

    /** 是否匿名 */
    private boolean anonymous;

    /** 用户ID（匿名为空） */
    private Long userId;

    /** 调用方IP */
    private String clientIp;

    /** 用户代理 */
    private String userAgent;

    /**
     * 平台内登录态链路。
     *
     * @return 追踪信息
     */
    public static QueryTrace admin() {
        QueryTrace trace = new QueryTrace();
        trace.setChannel(QueryChannel.ADMIN);
        return trace;
    }

    /**
     * 分享 / 嵌入链路。
     *
     * @param shareCode 分享编码
     * @param anonymous 是否匿名
     * @param userId 用户ID（可空）
     * @param clientIp 调用方IP
     * @param userAgent 用户代理
     * @return 追踪信息
     */
    public static QueryTrace embed(String shareCode, boolean anonymous, Long userId,
                                   String clientIp, String userAgent) {
        QueryTrace trace = new QueryTrace();
        trace.setChannel(QueryChannel.EMBED);
        trace.setShareCode(shareCode);
        trace.setAnonymous(anonymous);
        trace.setUserId(userId);
        trace.setClientIp(clientIp);
        trace.setUserAgent(userAgent);
        return trace;
    }
}
