package com.bluewhale.bi.domain.security;

import java.util.Optional;

/**
 * 嵌入票据 / nonce / 限流存储端口。
 *
 * <p>真实实现在 Redis（{@code whale:bi:*} 前缀）。<b>失败关闭</b>：存储不可用时
 * 抛 {@code BiErrorCode.TICKET_STORE_UNAVAILABLE}，绝不降级为「放行」或进程内兜底
 * （单机内存票据在多实例下会导致票据串实例失效，反而制造隐性越权窗口）。</p>
 *
 * @author BlueWhale
 */
public interface BiTicketStore {

    /**
     * 写入票据。
     *
     * @param ticket 票据 UUID
     * @param payloadJson 票据载荷 JSON
     * @param ttlSeconds TTL（秒）
     */
    void putTicket(String ticket, String payloadJson, long ttlSeconds);

    /**
     * 读取票据（TTL 内可复用，刷新页面不会白屏）。
     *
     * @param ticket 票据 UUID
     * @return 票据载荷 JSON
     */
    Optional<String> getTicket(String ticket);

    /**
     * 占用 nonce（SETNX）。
     *
     * @param scopeKey 作用域（如分享编码 / AppKey）
     * @param nonce 随机串
     * @param ttlSeconds TTL（秒）
     * @return 首次占用返回 {@code true}；重复（重放）返回 {@code false}
     */
    boolean reserveNonce(String scopeKey, String nonce, long ttlSeconds);

    /**
     * 累加限流计数。
     *
     * @param scopeKey 作用域（AppKey）
     * @param windowSeconds 窗口（秒）
     * @return 当前窗口内的累计次数
     */
    long increaseRate(String scopeKey, long windowSeconds);
}
