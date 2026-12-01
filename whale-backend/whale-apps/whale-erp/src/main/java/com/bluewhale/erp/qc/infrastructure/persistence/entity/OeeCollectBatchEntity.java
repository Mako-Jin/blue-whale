package com.bluewhale.erp.qc.infrastructure.persistence.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import com.bluewhale.common.entity.BaseEntity;
import lombok.Data;
import lombok.EqualsAndHashCode;

import java.time.LocalDateTime;

/**
 * OEE 采集批次实体，对应表 {@code erp_qc_oee_collect_batch}。
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("erp_qc_oee_collect_batch")
public class OeeCollectBatchEntity extends BaseEntity {

    private static final long serialVersionUID = 1L;

    /** 采集批次号 */
    private String batchNo;

    /** 采集来源：MES / SCADA */
    private String source;

    /** 提交条数 */
    private Integer recordCount;

    /** 写入条数 */
    private Integer successCount;

    /** 批次状态 */
    private String status;

    /** 采集时间 */
    private LocalDateTime collectTime;

    /** 备注 */
    private String remark;
}
