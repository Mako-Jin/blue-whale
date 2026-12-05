package com.bluewhale.auth.application.service.impl;

import com.bluewhale.auth.application.event.DomainEventPublisher;
import com.bluewhale.auth.application.model.DefaultRoleGroupKeys;
import com.bluewhale.auth.application.model.command.CreateRoleGroupCommand;
import com.bluewhale.auth.application.model.command.UpdateRoleGroupCommand;
import com.bluewhale.auth.application.model.vo.RoleGroupVO;
import com.bluewhale.auth.application.port.TenantConfigRepository;
import com.bluewhale.auth.application.service.RoleGroupAppService;
import com.bluewhale.auth.domain.aggregate.RoleAggregate;
import com.bluewhale.auth.domain.aggregate.RoleGroupAggregate;
import com.bluewhale.auth.domain.event.AuthDomainEvent.ChangeType;
import com.bluewhale.auth.domain.event.RoleGroupDomainEvent;
import com.bluewhale.auth.domain.repository.RoleGroupRepository;
import com.bluewhale.auth.domain.repository.RoleRepository;
import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.exception.ErrorCode;
import com.bluewhale.common.tenant.TenantContext;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.Objects;

/**
 * 角色组应用服务实现。
 *
 * <p>成员维护通过 {@code sys_role.group_id} 全量覆盖；三员角色禁止入组，
 * 避免默认角色组把互斥职责绑到同一用户。</p>
 *
 * @author BlueWhale
 */
@Service
@RequiredArgsConstructor
public class RoleGroupAppServiceImpl implements RoleGroupAppService {

    private final RoleGroupRepository roleGroupRepository;
    private final RoleRepository roleRepository;
    private final TenantConfigRepository tenantConfigRepository;
    private final DomainEventPublisher domainEventPublisher;

    @Override
    public List<RoleGroupVO> list() {
        Long tenantId = TenantContext.requireId();
        return roleGroupRepository.listByTenant(tenantId).stream()
                .map(group -> RoleGroupVO.from(group, roleGroupRepository.countRoles(tenantId, group.getId())))
                .toList();
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public RoleGroupVO create(CreateRoleGroupCommand command) {
        Long tenantId = TenantContext.requireId();
        String code = command.groupCode() == null ? null : command.groupCode().trim();
        if (roleGroupRepository.existsByCode(tenantId, code)) {
            throw new BizException(ErrorCode.PARAM_ERROR.getCode(), "auth.role-group.code-exists", "角色组编码已存在");
        }
        RoleGroupAggregate group = RoleGroupAggregate.create(tenantId, code, command.groupName(),
                command.description(), command.sortNo(), command.status());
        RoleGroupAggregate persisted = roleGroupRepository.save(group);
        publish(persisted.getId(), tenantId, ChangeType.CREATED);
        return RoleGroupVO.from(persisted, 0L);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public RoleGroupVO update(Long id, UpdateRoleGroupCommand command) {
        Long tenantId = TenantContext.requireId();
        RoleGroupAggregate group = requireGroup(tenantId, id);
        // 启停变更与一般字段更新区分事件类型，消费方按精确类型匹配
        boolean statusChanged = command.status() != null && command.status() != group.getStatus();
        group.rename(command.groupName());
        group.changeDescription(command.description());
        if (command.sortNo() != null) {
            group.changeSortNo(command.sortNo());
        }
        if (command.status() != null) {
            group.changeStatus(command.status());
        }
        RoleGroupAggregate persisted = roleGroupRepository.save(group);
        publish(id, tenantId, statusChanged ? ChangeType.STATUS_CHANGED : ChangeType.UPDATED);
        return RoleGroupVO.from(persisted, roleGroupRepository.countRoles(tenantId, id));
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void delete(Long id) {
        Long tenantId = TenantContext.requireId();
        requireGroup(tenantId, id);
        if (roleGroupRepository.countRoles(tenantId, id) > 0) {
            throw new BizException(ErrorCode.PARAM_ERROR.getCode(), "auth.role-group.has-roles",
                    "角色组内仍有角色，请先移出后再删除");
        }
        Map<String, String> values = tenantConfigRepository.findValues(tenantId, DefaultRoleGroupKeys.ALL);
        boolean referenced = values.values().stream()
                .filter(Objects::nonNull)
                .flatMap(value -> DefaultRoleGroupKeys.parseGroupIds(value).stream())
                .anyMatch(id::equals);
        if (referenced) {
            throw new BizException(ErrorCode.PARAM_ERROR.getCode(), "auth.role-group.used-by-default",
                    "角色组正被默认角色配置引用，请先修改租户配置");
        }
        roleGroupRepository.deleteById(tenantId, id);
        publish(id, tenantId, ChangeType.DELETED);
    }

    @Override
    public List<Long> listRoleIds(Long id) {
        Long tenantId = TenantContext.requireId();
        requireGroup(tenantId, id);
        return roleGroupRepository.listRoleIds(tenantId, id);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void assignRoles(Long id, List<Long> roleIds) {
        Long tenantId = TenantContext.requireId();
        requireGroup(tenantId, id);
        List<Long> normalized = roleIds == null ? List.of()
                : roleIds.stream().filter(Objects::nonNull).distinct().toList();
        if (!normalized.isEmpty()) {
            if (roleRepository.countByIds(normalized) != normalized.size()) {
                throw new BizException(ErrorCode.PARAM_ERROR.getCode(), "auth.role-group.role-invalid",
                        "存在无效的角色ID");
            }
            List<RoleAggregate> enabled = roleRepository.listEnabledByIds(normalized);
            List<RoleAggregate> tenantRoles = enabled.stream()
                    .filter(role -> tenantId.equals(role.getTenantId()))
                    .toList();
            if (tenantRoles.size() != normalized.size()) {
                throw new BizException(ErrorCode.PARAM_ERROR.getCode(), "auth.role-group.role-invalid",
                        "存在停用或不属于当前租户的角色");
            }
            boolean hasThreeAdmin = tenantRoles.stream().anyMatch(RoleAggregate::isThreeAdmin);
            if (hasThreeAdmin) {
                throw new BizException(ErrorCode.PARAM_ERROR.getCode(), "auth.role-group.role-three-admin",
                        "三员角色不允许加入角色组");
            }
        }
        roleGroupRepository.replaceRoles(tenantId, id, normalized);
        publish(id, tenantId, ChangeType.GROUP_ROLES_ASSIGNED);
    }

    /**
     * 发布角色组领域事件，供审计事件流消费。
     *
     * @param groupId 角色组 ID
     * @param tenantId 租户 ID
     * @param type 变更类型
     */
    private void publish(Long groupId, Long tenantId, ChangeType type) {
        domainEventPublisher.publish(new RoleGroupDomainEvent(groupId, tenantId, type,
                System.currentTimeMillis()));
    }

    /**
     * 查询当前租户角色组，不存在时抛出参数错误
     *
     * @param tenantId 租户 ID
     * @param id 角色组 ID
     * @return 角色组聚合
     */
    private RoleGroupAggregate requireGroup(Long tenantId, Long id) {
        return roleGroupRepository.findById(tenantId, id)
                .orElseThrow(() -> new BizException(ErrorCode.PARAM_ERROR.getCode(),
                        "auth.role-group.not-found", "角色组不存在"));
    }
}
