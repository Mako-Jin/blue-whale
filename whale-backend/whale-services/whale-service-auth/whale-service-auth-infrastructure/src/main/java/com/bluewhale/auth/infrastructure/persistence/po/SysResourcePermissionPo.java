package com.bluewhale.auth.infrastructure.persistence.po;

import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.io.Serializable;
import java.time.LocalDateTime;

/**
 * 资源-权限关联实体（对应 {@code sys_resource_permission}）。
 *
 * @author BlueWhale
 */
@Data
@TableName("sys_resource_permission")
public class SysResourcePermissionPo implements Serializable {

    private static final long serialVersionUID = 1L;

    private Long id;
    /** 资源 ID */
    private Long resourceId;
    /** 权限编码（逻辑关联 sys_permission.perm_code） */
    private String permCode;
    /** 绑定来源：MANIFEST / MANUAL */
    private String source;
    private LocalDateTime createTime;
    private LocalDateTime updateTime;
}
