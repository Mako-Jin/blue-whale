package com.bluewhale.bi.domain.scope;

import java.util.Optional;

/**
 * 用户数据范围解析端口（实现方负责调用 auth 内网接口并做缓存/降级）。
 *
 * <p>解析失败必须返回空而不是「全量」：把不可用当成放行，等于给所有登录用户
 * 打开了跨部门数据。调用方拿到空结果时按失败关闭处理。</p>
 *
 * @author BlueWhale
 */
public interface BiScopeResolver {

    /**
     * 解析用户数据范围。
     *
     * @param userId 用户 ID
     * @return 数据范围；用户无效或 auth 不可用时为空
     */
    Optional<BiUserScope> resolve(Long userId);
}
