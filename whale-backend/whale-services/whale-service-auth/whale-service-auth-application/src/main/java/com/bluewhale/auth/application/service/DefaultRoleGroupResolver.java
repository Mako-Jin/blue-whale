package com.bluewhale.auth.application.service;

import com.bluewhale.auth.application.model.DefaultRoleGroupKeys;
import com.bluewhale.auth.application.port.TenantConfigRepository;
import com.bluewhale.auth.domain.aggregate.RoleAggregate;
import com.bluewhale.auth.domain.aggregate.RoleGroupAggregate;
import com.bluewhale.auth.domain.repository.RoleGroupRepository;
import com.bluewhale.auth.domain.repository.RoleRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

/**
 * 默认角色组解析器：把租户配置里的角色组 ID 解析为一组可绑定角色。
 *
 * <p>解析规则：配置为空/非法 → 空；支持逗号分隔的多个角色组，组不存在或停用则跳过；
 * 只保留本租户启用角色并去重；三员角色一律过滤（互斥职责不允许随默认角色自动授予）。
 * 解析失败不抛异常，创建用户仍可成功，仅不绑定角色。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class DefaultRoleGroupResolver {

    private final TenantConfigRepository tenantConfigRepository;
    private final RoleGroupRepository roleGroupRepository;
    private final RoleRepository roleRepository;

    /**
     * 解析指定配置键对应的默认角色 ID 列表
     *
     * @param tenantId 租户 ID
     * @param configKey 配置键（{@link DefaultRoleGroupKeys} 中的常量）
     * @return 可绑定的角色 ID 列表；未配置或组不可用时返回空列表
     */
    public List<Long> resolveRoleIds(Long tenantId, String configKey) {
        String raw = tenantConfigRepository.findValues(tenantId, List.of(configKey)).get(configKey);
        if (!StringUtils.hasText(raw)) {
            return List.of();
        }
        List<Long> groupIds = DefaultRoleGroupKeys.parseGroupIds(raw);
        if (groupIds.isEmpty()) {
            log.warn("默认角色组配置不含合法ID: tenantId={}, key={}, value={}", tenantId, configKey, raw);
            return List.of();
        }
        Set<Long> roleIds = new LinkedHashSet<>();
        for (Long groupId : groupIds) {
            RoleGroupAggregate group = roleGroupRepository.findById(tenantId, groupId).orElse(null);
            if (group == null || !group.isEnabled()) {
                continue;
            }
            roleIds.addAll(roleGroupRepository.listRoleIds(tenantId, groupId));
        }
        if (roleIds.isEmpty()) {
            return List.of();
        }
        return roleRepository.listEnabledByIds(List.copyOf(roleIds)).stream()
                .filter(role -> tenantId.equals(role.getTenantId()))
                .filter(role -> !role.isThreeAdmin())
                .map(RoleAggregate::getId)
                .distinct()
                .toList();
    }
}
