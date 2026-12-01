package com.bluewhale.erp.hr.application.view;

import com.bluewhale.erp.hr.domain.model.LaborContract;
import lombok.Data;

import java.time.LocalDate;

/**
 * 劳动合同视图。
 *
 * @author BlueWhale
 */
@Data
public class ContractView {

    /** 主键 */
    private Long id;

    /** 合同编号 */
    private String contractNo;

    /** 员工编号 */
    private String employeeNo;

    /** 员工姓名快照 */
    private String employeeName;

    /** 合同类型 */
    private String contractType;

    /** 合同开始日期 */
    private LocalDate startDate;

    /** 合同结束日期 */
    private LocalDate endDate;

    /** 签订日期 */
    private LocalDate signDate;

    /** 状态 */
    private String status;

    /** 终止日期 */
    private LocalDate terminatedDate;

    /** 终止原因 */
    private String terminationReason;

    /** 备注 */
    private String remark;

    /** 合同档案附件地址 */
    private String attachmentUrl;

    /**
     * 由领域对象构建视图。
     *
     * @param contract 劳动合同
     * @return 视图
     */
    public static ContractView of(LaborContract contract) {
        ContractView view = new ContractView();
        view.setId(contract.getId());
        view.setContractNo(contract.getContractNo());
        view.setEmployeeNo(contract.getEmployeeNo());
        view.setEmployeeName(contract.getEmployeeName());
        view.setContractType(contract.getContractType());
        view.setStartDate(contract.getStartDate());
        view.setEndDate(contract.getEndDate());
        view.setSignDate(contract.getSignDate());
        view.setStatus(contract.getStatus());
        view.setTerminatedDate(contract.getTerminatedDate());
        view.setTerminationReason(contract.getTerminationReason());
        view.setRemark(contract.getRemark());
        view.setAttachmentUrl(contract.getAttachmentUrl());
        return view;
    }
}
