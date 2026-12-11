package com.bluewhale.bi.domain.model;

/**
 * 查询审计渠道。
 *
 * <p>渠道只描述「请求从哪条链路进来」，不代表权限：ADMIN 为平台内登录态，
 * EMBED 为分享 / 嵌入，OPENAPI 为 AppKey 签名调用。</p>
 *
 * @author BlueWhale
 */
public enum QueryChannel {

    /** 平台内登录态（图表预览、大屏查看） */
    ADMIN,

    /** 分享 / 嵌入（票据或匿名签名） */
    EMBED,

    /** 开放 API（AppKey + HMAC） */
    OPENAPI
}
