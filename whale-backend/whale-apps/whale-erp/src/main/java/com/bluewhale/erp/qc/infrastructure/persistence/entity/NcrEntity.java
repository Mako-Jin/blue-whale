package com.bluewhale.erp.qc.infrastructure.persistence.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import com.bluewhale.common.entity.BaseEntity;
import lombok.Data;
import lombok.EqualsAndHashCode;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

/**
 * 不合格品单实体，对应表 {@code erp_qc_ncr}。
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("erp_qc_ncr")
public class NcrEntity extends BaseEntity {

    private static final long serialVersionUID = 1L;

    /** 不合格品单号 */
    private String ncrNo;

    /** 来源类型 */
    private String sourceType;

    /** 来源单据号 */
    private String sourceNo;

    /** 物料主键 */
    private Long itemId;

    /** 物料名称 */
    private String itemName;

    /** 批次号 */
    private String lotNo;

    /** 不合格数量 */
    private BigDecimal quantity;

    /** 缺陷描述 */
    private String defectDesc;

    /** 处置方式 */
    private String disposition;

    /** 状态 */
    private String status;

    /** 质量成本金额 */
    private BigDecimal costAmount;

    /** 处置日期 */
    private LocalDate disposeDate;

    /** 关闭日期 */
    private LocalDate closeDate;

    /** 备注 */
    private String remark;

    /** 根本原因 */
    private String rootCause;

    /** 责任部门/责任人 */
    private String responsibility;

    /** 纠正措施 */
    private String correctiveAction;

    /** 预防措施 */
    private String preventiveAction;

    /** 关闭申请人 */
    private String closeRequestBy;

    /** 关闭申请时间 */
    private LocalDateTime closeRequestTime;

    /** 关闭审批状态 */
    private String closeApprovalStatus;

    /** 关闭审批人 */
    private String closeApprovalBy;

    /** 关闭审批意见 */
    private String closeApprovalRemark;

    /** 关闭审批时间 */
    private LocalDateTime closeApprovalTime;
}
