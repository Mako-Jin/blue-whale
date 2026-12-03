package com.bluewhale.auth.application.service;

import com.bluewhale.auth.application.model.vo.UserDataScopeVO;

/**
 * 用户数据范围应用服务：解析「用户 → 部门子树 / 角色 / ABAC 属性 / 默认数据范围」。
 *
 * <p>仅供内网接口使用：{@code GET /user/v1/internal/{id}/data-scope}。CRM 客户分页、
 * MES 生产看板等需要按数据范围收口的服务，经内网直连取材料后自行判定业务规则，
 * 避免各服务重复实现部门树展开与属性解析。</p>
 *
 * @author BlueWhale
 */
public interface UserDataScopeAppService {

    /**
     * 解析指定用户的数据范围材料。
     *
     * @param userId 用户 ID（当前租户）
     * @return 数据范围视图对象（部门子树、角色、属性、默认范围）
     * @throws com.bluewhale.common.core.exception.BizException 用户不存在或跨租户时抛出 404
     */
    UserDataScopeVO resolve(Long userId);
}
