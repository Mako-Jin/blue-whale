package com.bluewhale.bi.infrastructure.persistence.po;

import com.baomidou.mybatisplus.annotation.TableName;
import com.baomidou.mybatisplus.annotation.Version;
import com.bluewhale.common.entity.BaseEntity;
import lombok.Data;
import lombok.EqualsAndHashCode;

/**
 * BI 目录实体，对应表 {@code bi_folder}。
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("bi_folder")
public class BiFolderPo extends BaseEntity {

    private static final long serialVersionUID = 1L;

    /** 租户ID */
    private Long tenantId;

    /** 父目录ID（0 表示根） */
    private Long parentId;

    /** 目录编码 */
    private String folderCode;

    /** 目录名称 */
    private String folderName;

    /** 排序号 */
    private Integer sortNo;

    /** 行版本号（乐观锁） */
    @Version
    private Long version;
}
