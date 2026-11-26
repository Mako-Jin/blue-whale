package com.bluewhale.file.domain.file.repository;

import com.bluewhale.file.domain.model.vo.TenantQuotaSetting;

import java.util.Optional;

/**
 * 租户配额覆盖设置的仓储端口。
 *
 * <p>调用方必须传入租户 ID；实现侧同时依赖行级租户插件，只允许读写当前租户，
 * 跨租户管理须显式切换上下文。</p>
 *
 * @author BlueWhale
 */
public interface TenantQuotaRepository {

    /**
     * 按租户查询覆盖设置
     *
     * @param tenantId 租户 ID；为 {@code null} 时返回空
     * @return 覆盖设置；无记录返回空
     */
    Optional<TenantQuotaSetting> findByTenantId(Long tenantId);

    /**
     * 新增或更新租户覆盖设置
     *
     * @param setting 租户配额设置
     */
    void save(TenantQuotaSetting setting);
}
