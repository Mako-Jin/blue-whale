package com.bluewhale.mes.common.scope;

import java.util.Optional;

/**
 * 数据范围解析端口：从 auth 取得指定用户的可见部门与默认范围。
 *
 * <p>实现方负责缓存与降级；调用方只关心「拿到范围 / 拿不到」，
 * 拿不到时一律按本人范围失败关闭，绝不能退化成全量。</p>
 *
 * @author BlueWhale
 */
public interface DataScopeResolver {

    /**
     * 解析用户数据范围。
     *
     * @param userId 用户 ID
     * @return 数据范围；auth 不可达、用户不存在或响应异常时返回空
     */
    Optional<MesDataScope> resolve(Long userId);
}
