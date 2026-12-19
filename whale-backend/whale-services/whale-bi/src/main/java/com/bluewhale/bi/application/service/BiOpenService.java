package com.bluewhale.bi.application.service;

import com.bluewhale.bi.application.command.EmbedAccessCommand;
import com.bluewhale.bi.application.view.ChartDataView;
import com.bluewhale.bi.application.view.DashboardDataView;
import com.bluewhale.bi.application.view.OpenDashboardSpecView;

/**
 * 嵌入与开放 API 用例端口。
 *
 * <p>端口只暴露「已签名请求」的应用层入口，AppKey 校验与应用对象不出应用层——
 * 接口层拿不到领域模型，签名细节也不会泄漏到控制器。</p>
 *
 * @author BlueWhale
 */
public interface BiOpenService {

    /**
     * 校验 AppKey 签名后取数。
     *
     * @param appKey 应用键
     * @param timestamp 时间戳
     * @param nonce 随机串
     * @param body 原始请求体
     * @param sign 签名
     * @return 图表数据
     */
    ChartDataView querySigned(String appKey, String timestamp, String nonce, String body, String sign);

    /**
     * 校验 AppKey 签名后读取已发布大屏 spec（脱敏 SQL）。
     *
     * @param appKey 应用键
     * @param timestamp 时间戳
     * @param nonce 随机串
     * @param sign 签名
     * @param code 大屏编码
     * @param versionNo 版本号（可空）
     * @return spec
     */
    OpenDashboardSpecView dashboardSpecSigned(String appKey, String timestamp, String nonce, String sign,
                                              String code, Integer versionNo);

    /**
     * 嵌入页取数：票据或匿名签名，二者其一。
     *
     * @param shareCode 分享编码
     * @param command 访问凭证
     * @param clientIp 调用方 IP（审计）
     * @param userAgent 用户代理（审计）
     * @param headerOrigin 请求头来源（Origin/Referer，匿名来源校验兜底）
     * @return 已发布大屏组件数据
     */
    DashboardDataView embedData(String shareCode, EmbedAccessCommand command, String clientIp,
                                String userAgent, String headerOrigin);

    /**
     * 计算嵌入页 {@code frame-ancestors}（供 Nginx 子请求动态下发 CSP 响应头）。
     *
     * <p>分享不存在、已撤销、已过期或匿名配置缺少白名单时返回 {@code 'none'}（失败关闭）；
     * 正常分享返回同源 + 域名白名单对应的 host-source 列表。</p>
     *
     * @param shareCode 分享编码
     * @return CSP frame-ancestors 取值
     */
    String embedFrameAncestors(String shareCode);
}
