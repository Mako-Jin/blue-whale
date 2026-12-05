package com.bluewhale.auth.infrastructure.persistence.assembler;

import com.bluewhale.auth.domain.aggregate.RoleGroupAggregate;
import com.bluewhale.auth.infrastructure.persistence.po.SysRoleGroupPo;

/**
 * 角色组 PO ↔ 领域对象转换器
 *
 * @author BlueWhale
 */
public final class RoleGroupPersistenceAssembler {

    /**
     * 私有构造器：工具类禁止实例化
     */
    private RoleGroupPersistenceAssembler() {
    }

    /**
     * PO 转领域聚合
     *
     * @param po 持久化对象
     * @return 领域聚合
     */
    public static RoleGroupAggregate toDomain(SysRoleGroupPo po) {
        return RoleGroupAggregate.reconstitute(po.getId(), po.getTenantId(), po.getGroupCode(), po.getGroupName(),
                po.getDescription(), po.getSortNo(), po.getStatus(), po.getCreateTime(), po.getUpdateTime());
    }

    /**
     * 领域聚合转 PO
     *
     * @param group 领域聚合
     * @return 持久化对象
     */
    public static SysRoleGroupPo toPo(RoleGroupAggregate group) {
        SysRoleGroupPo po = new SysRoleGroupPo();
        po.setId(group.getId());
        po.setTenantId(group.getTenantId());
        po.setGroupCode(group.getGroupCode());
        po.setGroupName(group.getGroupName());
        po.setDescription(group.getDescription());
        po.setSortNo(group.getSortNo());
        po.setStatus(group.getStatus());
        return po;
    }
}
