package com.bluewhale.auth.infrastructure.persistence.repository;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.bluewhale.auth.domain.aggregate.RoleGroupAggregate;
import com.bluewhale.auth.domain.repository.RoleGroupRepository;
import com.bluewhale.auth.infrastructure.persistence.assembler.RoleGroupPersistenceAssembler;
import com.bluewhale.auth.infrastructure.persistence.mapper.SysRoleGroupMapper;
import com.bluewhale.auth.infrastructure.persistence.mapper.SysRoleMapper;
import com.bluewhale.auth.infrastructure.persistence.po.SysRoleGroupPo;
import com.bluewhale.auth.infrastructure.persistence.po.SysRolePo;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

/**
 * {@link RoleGroupRepository} 的 MyBatis-Plus 实现。
 *
 * <p>组成员关系落在 {@code sys_role.group_id}：全量覆盖时先把该组现有角色置 0，
 * 再把目标角色挂到该组，须在事务内调用。</p>
 *
 * @author BlueWhale
 */
@Repository
@RequiredArgsConstructor
public class RoleGroupRepositoryImpl implements RoleGroupRepository {

    private final SysRoleGroupMapper groupMapper;
    private final SysRoleMapper roleMapper;

    @Override
    public List<RoleGroupAggregate> listByTenant(Long tenantId) {
        return groupMapper.selectList(new LambdaQueryWrapper<SysRoleGroupPo>()
                        .eq(SysRoleGroupPo::getTenantId, tenantId)
                        .orderByAsc(SysRoleGroupPo::getSortNo)
                        .orderByAsc(SysRoleGroupPo::getId))
                .stream()
                .map(RoleGroupPersistenceAssembler::toDomain)
                .toList();
    }

    @Override
    public Optional<RoleGroupAggregate> findById(Long tenantId, Long id) {
        SysRoleGroupPo po = groupMapper.selectOne(new LambdaQueryWrapper<SysRoleGroupPo>()
                .eq(SysRoleGroupPo::getTenantId, tenantId)
                .eq(SysRoleGroupPo::getId, id));
        return Optional.ofNullable(po).map(RoleGroupPersistenceAssembler::toDomain);
    }

    @Override
    public boolean existsByCode(Long tenantId, String groupCode) {
        return groupMapper.selectCount(new LambdaQueryWrapper<SysRoleGroupPo>()
                .eq(SysRoleGroupPo::getTenantId, tenantId)
                .eq(SysRoleGroupPo::getGroupCode, groupCode)) > 0;
    }

    @Override
    public RoleGroupAggregate save(RoleGroupAggregate group) {
        SysRoleGroupPo po = RoleGroupPersistenceAssembler.toPo(group);
        if (po.getId() == null) {
            groupMapper.insert(po);
        } else if (groupMapper.updateById(po) == 0) {
            throw new IllegalStateException("更新角色组失败，记录不存在或已被删除: id=" + po.getId());
        }
        return RoleGroupPersistenceAssembler.toDomain(po);
    }

    @Override
    public void deleteById(Long tenantId, Long id) {
        groupMapper.delete(new LambdaQueryWrapper<SysRoleGroupPo>()
                .eq(SysRoleGroupPo::getTenantId, tenantId)
                .eq(SysRoleGroupPo::getId, id));
    }

    @Override
    public long countRoles(Long tenantId, Long groupId) {
        return roleMapper.selectCount(new LambdaQueryWrapper<SysRolePo>()
                .eq(SysRolePo::getTenantId, tenantId)
                .eq(SysRolePo::getGroupId, groupId));
    }

    @Override
    public List<Long> listRoleIds(Long tenantId, Long groupId) {
        return roleMapper.selectList(new LambdaQueryWrapper<SysRolePo>()
                        .eq(SysRolePo::getTenantId, tenantId)
                        .eq(SysRolePo::getGroupId, groupId)
                        .select(SysRolePo::getId))
                .stream()
                .map(SysRolePo::getId)
                .toList();
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public void replaceRoles(Long tenantId, Long groupId, List<Long> roleIds) {
        // 先清空该组现有成员，保证全量覆盖语义
        roleMapper.update(null, new LambdaUpdateWrapper<SysRolePo>()
                .eq(SysRolePo::getTenantId, tenantId)
                .eq(SysRolePo::getGroupId, groupId)
                .set(SysRolePo::getGroupId, 0L));
        if (roleIds == null || roleIds.isEmpty()) {
            return;
        }
        roleMapper.update(null, new LambdaUpdateWrapper<SysRolePo>()
                .eq(SysRolePo::getTenantId, tenantId)
                .in(SysRolePo::getId, roleIds)
                .set(SysRolePo::getGroupId, groupId));
    }
}
