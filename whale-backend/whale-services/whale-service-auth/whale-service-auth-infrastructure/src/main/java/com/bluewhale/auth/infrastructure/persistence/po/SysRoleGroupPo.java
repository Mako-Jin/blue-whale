package com.bluewhale.auth.infrastructure.persistence.po;

import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.io.Serializable;
import java.time.LocalDateTime;

/**
 * 角色组实体（对应 sys_role_group）
 *
 * @author BlueWhale
 */
@Data
@TableName("sys_role_group")
public class SysRoleGroupPo implements Serializable {

    private static final long serialVersionUID = 1L;

    private Long id;
    /** 所属租户ID */
    private Long tenantId;
    /** 角色组编码（租户内唯一） */
    private String groupCode;
    private String groupName;
    private String description;
    private Integer sortNo;
    /** 状态：1 启用 / 0 停用 */
    private Integer status;
    private Integer deleted;
    private LocalDateTime createTime;
    private LocalDateTime updateTime;
}
