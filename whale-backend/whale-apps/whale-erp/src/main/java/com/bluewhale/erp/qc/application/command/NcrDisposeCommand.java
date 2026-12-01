package com.bluewhale.erp.qc.application.command;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * 不合格品处置命令。
 *
 * @author BlueWhale
 */
@Data
public class NcrDisposeCommand {

    /** 处置方式：REWORK / CONCESSION / SCRAP / RETURN */
    @NotBlank
    private String disposition;

    /** 处置日期 */
    @NotNull
    private LocalDate disposeDate;

    /** 质量成本金额 */
    private BigDecimal costAmount;

    /** 备注 */
    private String remark;

    /** 根本原因（8D，关闭前必填） */
    @Size(max = 500)
    private String rootCause;

    /** 责任部门/责任人 */
    @Size(max = 128)
    private String responsibility;

    /** 纠正措施（CAPA，关闭前必填） */
    @Size(max = 500)
    private String correctiveAction;

    /** 预防措施（CAPA） */
    @Size(max = 500)
    private String preventiveAction;
}
