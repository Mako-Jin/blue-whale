package com.bluewhale.bi.application.service;

import com.bluewhale.bi.application.support.QueryAuditEntry;

/**
 * 查询审计写入端口。
 *
 * <p><b>审计不阻断业务</b>：写入失败只记应用日志，绝不把异常抛回取数链路；
 * 租户无法确定（如未通过身份校验）时不落库，只记日志，避免跨租户写脏数据。</p>
 *
 * @author BlueWhale
 */
public interface BiQueryAuditService {

    /**
     * 记录一次成功取数。
     *
     * @param entry 审计条目
     */
    void record(QueryAuditEntry entry);

    /**
     * 记录一次被拦截的请求（原因非空）。
     *
     * @param entry 审计条目
     * @param reason 拦截原因
     */
    void recordBlocked(QueryAuditEntry entry, String reason);
}
