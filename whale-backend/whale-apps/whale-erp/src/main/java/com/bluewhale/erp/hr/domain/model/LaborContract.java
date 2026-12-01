package com.bluewhale.erp.hr.domain.model;

import com.bluewhale.erp.common.ErpErrorCode;
import lombok.Data;

import java.time.LocalDate;

/**
 * 劳动合同聚合。
 *
 * <p>不变量：合同编号、员工与签订日期非空；类型在 FIXED/OPEN_ENDED/INTERN 内；
 * 固定期限与实习合同必须填写结束日期，结束日期不得早于开始日期；
 * 仅生效合同可续签或终止，终止日期不得早于开始日期且必须说明终止原因。</p>
 *
 * @author BlueWhale
 */
@Data
public class LaborContract {

    /** 主键 */
    private Long id;

    /** 合同编号 */
    private String contractNo;

    /** 员工编号 */
    private String employeeNo;

    /** 员工姓名快照 */
    private String employeeName;

    /** 类型：FIXED / OPEN_ENDED / INTERN */
    private String contractType;

    /** 合同开始日期 */
    private LocalDate startDate;

    /** 合同结束日期（无固定期限为空） */
    private LocalDate endDate;

    /** 签订日期 */
    private LocalDate signDate;

    /** 状态：ACTIVE / TERMINATED */
    private String status;

    /** 终止日期 */
    private LocalDate terminatedDate;

    /** 终止原因 */
    private String terminationReason;

    /** 备注 */
    private String remark;

    /** 合同档案附件地址（扫描件/证照影像） */
    private String attachmentUrl;

    /**
     * 新建劳动合同，初始为生效状态。
     *
     * @param contractNo   合同编号
     * @param employeeNo   员工编号
     * @param employeeName 员工姓名快照
     * @param contractType 合同类型
     * @param startDate    开始日期
     * @param endDate      结束日期（无固定期限可为空）
     * @param signDate     签订日期
     * @param attachmentUrl 合同档案附件地址
     * @param remark       备注
     * @return 劳动合同
     */
    public static LaborContract create(String contractNo, String employeeNo, String employeeName,
                                       String contractType, LocalDate startDate, LocalDate endDate,
                                       LocalDate signDate, String attachmentUrl, String remark) {
        LaborContract contract = new LaborContract();
        contract.setContractNo(requireText(contractNo, "合同编号"));
        contract.setEmployeeNo(requireText(employeeNo, "员工编号"));
        contract.setEmployeeName(requireText(employeeName, "员工姓名"));
        contract.setContractType(normalizeType(contractType));
        contract.setStartDate(requireDate(startDate, "合同开始日期"));
        contract.setSignDate(requireDate(signDate, "签订日期"));
        contract.setEndDate(endDate);
        contract.validatePeriod();
        contract.setStatus(HrStatus.CONTRACT_ACTIVE);
        contract.setAttachmentUrl(attachmentUrl);
        contract.setRemark(remark);
        return contract;
    }

    /**
     * 续签：延长合同结束日期，仅生效合同可操作。
     *
     * @param newEndDate 新的结束日期
     */
    public void renew(LocalDate newEndDate) {
        requireActive("只有生效中的合同可以续签");
        requireDate(newEndDate, "续签结束日期");
        if (newEndDate.isBefore(startDate)) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_CONTRACT_INVALID, "续签结束日期不得早于合同开始日期");
        }
        setEndDate(newEndDate);
    }

    /**
     * 终止合同，仅生效合同可操作。
     *
     * @param date   终止日期
     * @param reason 终止原因
     */
    public void terminate(LocalDate date, String reason) {
        requireActive("合同已终止，不能重复操作");
        requireDate(date, "终止日期");
        if (date.isBefore(startDate)) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_CONTRACT_INVALID, "终止日期不得早于合同开始日期");
        }
        String normalizedReason = requireText(reason, "终止原因");
        setTerminatedDate(date);
        setTerminationReason(normalizedReason);
        setStatus(HrStatus.CONTRACT_TERMINATED);
    }

    /**
     * 校验合同期限。
     */
    private void validatePeriod() {
        if (endDate != null && endDate.isBefore(startDate)) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_CONTRACT_INVALID, "合同结束日期不得早于开始日期");
        }
        if (!HrStatus.CONTRACT_OPEN_ENDED.equals(contractType) && endDate == null) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_CONTRACT_INVALID, "固定期限与实习合同必须填写结束日期");
        }
    }

    /**
     * 校验生效状态。
     *
     * @param message 失败提示
     */
    private void requireActive(String message) {
        if (!HrStatus.CONTRACT_ACTIVE.equals(status)) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_CONTRACT_STATE_CONFLICT, message);
        }
    }

    /**
     * 规范化并校验合同类型。
     *
     * @param contractType 合同类型
     * @return 合同类型
     */
    private static String normalizeType(String contractType) {
        if (!HrStatus.CONTRACT_FIXED.equals(contractType)
                && !HrStatus.CONTRACT_OPEN_ENDED.equals(contractType)
                && !HrStatus.CONTRACT_INTERN.equals(contractType)) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_CONTRACT_INVALID,
                    "合同类型仅支持 FIXED / OPEN_ENDED / INTERN");
        }
        return contractType;
    }

    /**
     * 校验文本非空。
     *
     * @param value 文本
     * @param field 字段名
     * @return 去空格后的文本
     */
    private static String requireText(String value, String field) {
        if (value == null || value.isBlank()) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_CONTRACT_INVALID, field + "不能为空");
        }
        return value.trim();
    }

    /**
     * 校验日期非空。
     *
     * @param value 日期
     * @param field 字段名
     * @return 日期
     */
    private static LocalDate requireDate(LocalDate value, String field) {
        if (value == null) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_CONTRACT_INVALID, field + "不能为空");
        }
        return value;
    }
}
