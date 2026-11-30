package com.bluewhale.erp.hr.domain.model;

import com.bluewhale.erp.common.ErpErrorCode;
import lombok.Data;

import java.math.BigDecimal;

/**
 * 招聘候选人聚合。
 *
 * <p>不变量：候选人编号与姓名非空；期望月薪不得为负；
 * 状态按 NEW → SCREENING → INTERVIEW → OFFER → HIRED 单向推进，任意未入职状态可淘汰为 REJECTED；
 * 仅已发 Offer 的候选人可入职，入职后不可再次操作。</p>
 *
 * @author BlueWhale
 */
@Data
public class Candidate {

    /** 主键 */
    private Long id;

    /** 候选人编号 */
    private String candidateNo;

    /** 姓名 */
    private String name;

    /** 性别：MALE / FEMALE / UNKNOWN */
    private String gender;

    /** 手机号 */
    private String phone;

    /** 邮箱 */
    private String email;

    /** 应聘岗位 */
    private String applyPosition;

    /** 意向组织编码 */
    private String orgCode;

    /** 来源 */
    private String source;

    /** 期望月薪 */
    private BigDecimal expectedSalary;

    /** 状态：NEW / SCREENING / INTERVIEW / OFFER / HIRED / REJECTED */
    private String status;

    /** 备注 */
    private String remark;

    /**
     * 新建候选人，初始为 NEW。
     *
     * @param candidateNo    候选人编号
     * @param name           姓名
     * @param gender         性别
     * @param phone          手机号
     * @param email          邮箱
     * @param applyPosition  应聘岗位
     * @param orgCode        意向组织编码
     * @param source         来源
     * @param expectedSalary 期望月薪
     * @param remark         备注
     * @return 候选人
     */
    public static Candidate create(String candidateNo, String name, String gender, String phone,
                                   String email, String applyPosition, String orgCode, String source,
                                   BigDecimal expectedSalary, String remark) {
        Candidate candidate = new Candidate();
        candidate.setCandidateNo(requireText(candidateNo, "候选人编号"));
        candidate.setName(requireText(name, "候选人姓名"));
        candidate.setGender(gender);
        candidate.setPhone(phone);
        candidate.setEmail(email);
        candidate.setApplyPosition(applyPosition);
        candidate.setOrgCode(orgCode);
        candidate.setSource(source);
        candidate.setExpectedSalary(requireNonNegative(expectedSalary, "期望月薪"));
        candidate.setStatus(HrStatus.CANDIDATE_NEW);
        candidate.setRemark(remark);
        return candidate;
    }

    /**
     * 按状态机推进候选人状态。
     *
     * @param targetStatus 目标状态
     */
    public void changeStatus(String targetStatus) {
        if (HrStatus.CANDIDATE_SCREENING.equals(targetStatus)
                && HrStatus.CANDIDATE_NEW.equals(status)) {
            status = targetStatus;
            return;
        }
        if (HrStatus.CANDIDATE_INTERVIEW.equals(targetStatus)
                && HrStatus.CANDIDATE_SCREENING.equals(status)) {
            status = targetStatus;
            return;
        }
        if (HrStatus.CANDIDATE_OFFER.equals(targetStatus)
                && HrStatus.CANDIDATE_INTERVIEW.equals(status)) {
            status = targetStatus;
            return;
        }
        if (HrStatus.CANDIDATE_REJECTED.equals(targetStatus) && canReject()) {
            status = targetStatus;
            return;
        }
        throw ErpErrorCode.exception(ErpErrorCode.CANDIDATE_STATE_CONFLICT,
                "候选人当前状态 " + status + " 不能变更为 " + targetStatus);
    }

    /**
     * 登记面试时推进为面试中：允许 NEW / SCREENING / INTERVIEW。
     */
    public void markInterviewing() {
        if (!HrStatus.CANDIDATE_NEW.equals(status)
                && !HrStatus.CANDIDATE_SCREENING.equals(status)
                && !HrStatus.CANDIDATE_INTERVIEW.equals(status)) {
            throw ErpErrorCode.exception(ErpErrorCode.CANDIDATE_STATE_CONFLICT,
                    "候选人当前状态 " + status + " 不能登记面试");
        }
        status = HrStatus.CANDIDATE_INTERVIEW;
    }

    /**
     * 创建 Offer 时推进为已发 Offer：允许 INTERVIEW / OFFER（重复创建由应用层拦截）。
     */
    public void markOffer() {
        if (!HrStatus.CANDIDATE_INTERVIEW.equals(status) && !HrStatus.CANDIDATE_OFFER.equals(status)) {
            throw ErpErrorCode.exception(ErpErrorCode.CANDIDATE_STATE_CONFLICT,
                    "候选人当前状态 " + status + " 不能发放 Offer");
        }
        status = HrStatus.CANDIDATE_OFFER;
    }

    /**
     * 入职：仅已发 Offer 的候选人可入职，且只能办理一次。
     */
    public void hire() {
        if (!HrStatus.CANDIDATE_OFFER.equals(status)) {
            throw ErpErrorCode.exception(ErpErrorCode.CANDIDATE_STATE_CONFLICT,
                    "候选人当前状态 " + status + " 不能办理入职");
        }
        status = HrStatus.CANDIDATE_HIRED;
    }

    /**
     * 判断是否允许淘汰。
     *
     * @return 尚未入职且未淘汰时为真
     */
    private boolean canReject() {
        return !HrStatus.CANDIDATE_HIRED.equals(status) && !HrStatus.CANDIDATE_REJECTED.equals(status);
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
            throw ErpErrorCode.exception(ErpErrorCode.HR_RECRUIT_INVALID, field + "不能为空");
        }
        return value.trim();
    }

    /**
     * 校验金额非负。
     *
     * @param value 金额
     * @param field 字段名
     * @return 金额
     */
    private static BigDecimal requireNonNegative(BigDecimal value, String field) {
        if (value != null && value.signum() < 0) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_RECRUIT_INVALID, field + "不能为负数");
        }
        return value;
    }
}
