package com.bluewhale.file.po;

import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.io.Serializable;
import java.time.LocalDateTime;

/**
 * 租户配额覆盖实体，对应表 {@code file_tenant_quota}。
 *
 * <p>不继承 {@code BaseEntity}：该表没有逻辑删除列，继承会让 MyBatis-Plus 的
 * 逻辑删除插件追加不存在的 {@code deleted} 条件。</p>
 *
 * @author BlueWhale
 */
@Data
@TableName("file_tenant_quota")
public class TenantQuotaPo implements Serializable {

    private static final long serialVersionUID = 1L;

    private Long id;
    private Long tenantId;
    private Long tenantBytes;
    private Long bucketBytes;
    private LocalDateTime createTime;
    private LocalDateTime updateTime;
}
