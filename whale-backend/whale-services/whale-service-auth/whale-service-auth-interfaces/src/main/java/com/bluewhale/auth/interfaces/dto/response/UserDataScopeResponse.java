package com.bluewhale.auth.interfaces.dto.response;

import lombok.Data;

import java.io.Serializable;
import java.util.List;

/**
 * 用户数据范围内网响应：供 CRM / MES 等业务服务把列表查询收口到本人、本部门或全量。
 *
 * @author BlueWhale
 */
@Data
public class UserDataScopeResponse implements Serializable {

    private static final long serialVersionUID = 1L;

    /** 用户 ID */
    private Long userId;

    /** 用户所属部门 ID，未归属部门时为空 */
    private Long deptId;

    /** 可见部门 ID 集合（本部门 + 全部下级） */
    private List<Long> deptIds;

    /** 用户角色编码（仅启用角色） */
    private List<String> roleCodes;

    /** ABAC 属性 */
    private List<Attribute> attributes;

    /** 默认数据范围：ALL / DEPT_AND_CHILD / DEPT / SELF */
    private String scope;

    /**
     * ABAC 属性项
     */
    @Data
    public static class Attribute implements Serializable {

        private static final long serialVersionUID = 1L;

        private Long permissionId;

        private String attrKey;

        private String attrValue;
    }
}
