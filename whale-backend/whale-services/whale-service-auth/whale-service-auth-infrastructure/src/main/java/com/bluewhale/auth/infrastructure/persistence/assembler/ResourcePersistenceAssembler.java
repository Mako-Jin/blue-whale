package com.bluewhale.auth.infrastructure.persistence.assembler;

import com.bluewhale.auth.domain.aggregate.ResourceAggregate;
import com.bluewhale.auth.infrastructure.persistence.po.SysResourcePermissionPo;
import com.bluewhale.auth.infrastructure.persistence.po.SysResourcePo;

import java.util.Collection;

/**
 * 资源聚合与其持久化对象（PO）的转换器。
 *
 * @author BlueWhale
 */
public final class ResourcePersistenceAssembler {

    /**
     * 私有构造器：工具类，禁止实例化
     */
    private ResourcePersistenceAssembler() {
    }

    /**
     * PO + 权限码集合 → 领域对象
     *
     * @param po 资源持久化对象
     * @param permCodes 已绑定权限码集合
     * @return 资源聚合
     */
    public static ResourceAggregate toDomain(SysResourcePo po, Collection<String> permCodes) {
        return ResourceAggregate.reconstitute(po.getId(), po.getResourceKey(), po.getResourceType(), po.getParentKey(),
                po.getServiceName(), po.getHttpMethod(), po.getPathPattern(), po.getResourceName(), po.getSource(),
                po.getAccessMode(), po.getVisibility(), po.getStatus(), po.getLastSeenAt(), po.getLastSeenVersion(),
                po.getCreateTime(), po.getUpdateTime(), permCodes);
    }

    /**
     * 领域对象 → PO（新增时主键为空，由 MyBatis-Plus 填充）
     *
     * @param resource 资源聚合
     * @return 资源持久化对象
     */
    public static SysResourcePo toPo(ResourceAggregate resource) {
        SysResourcePo po = new SysResourcePo();
        po.setId(resource.getId());
        po.setResourceKey(resource.getResourceKey());
        po.setResourceType(resource.getResourceType());
        po.setParentKey(resource.getParentKey());
        po.setServiceName(resource.getServiceName());
        po.setHttpMethod(resource.getHttpMethod());
        po.setPathPattern(resource.getPathPattern());
        po.setResourceName(resource.getResourceName());
        po.setSource(resource.getSource());
        po.setAccessMode(resource.getAccessMode());
        po.setVisibility(resource.getVisibility());
        po.setStatus(resource.getStatus());
        po.setLastSeenAt(resource.getLastSeenAt());
        po.setLastSeenVersion(resource.getLastSeenVersion());
        po.setCreateTime(resource.getCreateTime());
        po.setUpdateTime(resource.getUpdateTime());
        po.setDeleted(0);
        return po;
    }

    /**
     * 构造资源-权限关联 PO
     *
     * @param resourceId 资源 ID
     * @param permCode 权限码
     * @param source 绑定来源
     * @return 关联持久化对象
     */
    public static SysResourcePermissionPo toPermissionPo(Long resourceId, String permCode, String source) {
        SysResourcePermissionPo po = new SysResourcePermissionPo();
        po.setResourceId(resourceId);
        po.setPermCode(permCode);
        po.setSource(source);
        return po;
    }
}
