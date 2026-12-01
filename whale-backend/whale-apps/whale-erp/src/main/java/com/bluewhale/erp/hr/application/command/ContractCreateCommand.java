package com.bluewhale.erp.hr.application.command;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.time.LocalDate;

/**
 * 劳动合同录入命令。
 *
 * @author BlueWhale
 */
@Data
public class ContractCreateCommand {

    /** 合同编号 */
    @NotBlank
    private String contractNo;

    /** 员工编号 */
    @NotBlank
    private String employeeNo;

    /** 类型：FIXED / OPEN_ENDED / INTERN */
    @NotBlank
    private String contractType;

    /** 合同开始日期 */
    @NotNull
    private LocalDate startDate;

    /** 合同结束日期（无固定期限可为空） */
    private LocalDate endDate;

    /** 签订日期 */
    @NotNull
    private LocalDate signDate;

    /** 合同档案附件地址（可选） */
    private String attachmentUrl;

    /** 备注 */
    private String remark;
}
