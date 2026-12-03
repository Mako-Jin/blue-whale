package com.bluewhale.auth.application.model.vo;

import lombok.Data;

import java.io.Serializable;
import java.util.List;

/**
 * 用户数据范围视图对象（RBAC + ABAC）。
 *
 * <p>供内网接口 {@code GET /user/v1/internal/{id}/data-scope} 返回：业务服务（CRM 客户分页、
 * MES 生产看板等）据此把查询收口到「本人 / 本部门 / 本部门及下级 / 全量」。auth 只提供
 * 原始材料与一个默认范围，不替业务服务决定「哪些角色算主管」这类业务规则。</p>
 *
 * @author BlueWhale
 */
@Data
public class UserDataScopeVO implements Serializable {

    private static final long serialVersionUID = 1L;

    /** 用户 ID */
    private Long userId;

    /** 用户所属部门 ID，未归属部门时为空 */
    private Long deptId;

    /** 可见部门 ID 集合：{@code deptId} + 其全部下级；未归属部门时为空列表 */
    private List<Long> deptIds;

    /** 用户的角色编码（仅启用角色） */
    private List<String> roleCodes;

    /** 用户 ABAC 属性（用户 + 权限点维度） */
    private List<Attribute> attributes;

    /**
     * 默认数据范围：{@code ALL} / {@code DEPT_AND_CHILD} / {@code DEPT} / {@code SELF}。
     *
     * <p>取值优先级：ABAC 属性 {@code dataScope}（多条时取最宽）→ 角色含
     * {@code super_admin}/{@code tenant_admin} 时为 {@code ALL} → 其余 {@code SELF}。
     * 业务角色细分（如「销售主管看下级」）由调用方按 {@link #roleCodes} 自行判定。</p>
     */
    private String scope;

    /**
     * ABAC 属性项
     */
    @Data
    public static class Attribute implements Serializable {

        private static final long serialVersionUID = 1L;

        /** 权限点 ID */
        private Long permissionId;

        /** 属性键，如 {@code dataScope} / {@code deptId} */
        private String attrKey;

        /** 属性值，如 {@code ALL} / {@code SELF} */
        private String attrValue;
    }
}
