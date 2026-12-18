package com.bluewhale.auth.infrastructure.persistence.po;

import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.io.Serializable;
import java.time.LocalDateTime;

/**
 * 接口/数据资源实体（对应 {@code sys_resource}）。
 *
 * @author BlueWhale
 */
@Data
@TableName("sys_resource")
public class SysResourcePo implements Serializable {

    private static final long serialVersionUID = 1L;

    private Long id;
    /** 资源键：API={service}:{METHOD}:{path}；数据=data:{domain}:{object}[:{field}] */
    private String resourceKey;
    /** 资源类型：API / DATA_OBJECT / FIELD / MENU / BUTTON */
    private String resourceType;
    /** 父资源键 */
    private String parentKey;
    /** 所属服务 */
    private String serviceName;
    /** HTTP 方法（仅 API） */
    private String httpMethod;
    /** 路径模板（仅 API） */
    private String pathPattern;
    /** 资源名称 */
    private String resourceName;
    /** 来源：MANIFEST / ANNOTATION / MANUAL / REPORT */
    private String source;
    /** 治理状态：PERMISSION / WHITELIST / INTERNAL / UNGOVERNED */
    private String accessMode;
    /** 可见级别：INTERNAL / EXTERNAL */
    private String visibility;
    /** 状态：1 启用 / 0 停用 */
    private Integer status;
    /** 最近上报时间 */
    private LocalDateTime lastSeenAt;
    /** 最近上报应用版本（列名与字段名不一致，显式映射） */
    @TableField("last_seen_ver")
    private String lastSeenVersion;
    private LocalDateTime createTime;
    private LocalDateTime updateTime;
    private Integer deleted;
}
