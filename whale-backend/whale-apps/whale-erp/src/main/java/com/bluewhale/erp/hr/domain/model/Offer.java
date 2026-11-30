package com.bluewhale.erp.hr.domain.model;

import com.bluewhale.erp.common.ErpErrorCode;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * 招聘录用 Offer 聚合。
 *
 * <p>不变量：候选人、录用组织、岗位、月薪与预计入职日期必填；月薪必须大于 0，
 * 试用期月数不得为负；状态按 DRAFT → SENT → ACCEPTED / REJECTED 流转，
 * 草稿也可直接拒绝；仅 SENT 可接受，仅 ACCEPTED 可办理入职。</p>
 *
 * @author BlueWhale
 */
@Data
public class Offer {

    /** 主键 */
    private Long id;

    /** 候选人主键 */
    private Long candidateId;

    /** 录用组织编码 */
    private String orgCode;

    /** 录用岗位 */
    private String position;

    /** 录用月薪 */
    private BigDecimal monthlySalary;

    /** 预计入职日期 */
    private LocalDate expectedHireDate;

    /** 试用期月数 */
    private Integer probationMonths;

    /** 状态：DRAFT / SENT / ACCEPTED / REJECTED */
    private String status;

    /** 备注 */
    private String remark;

    /**
     * 新建 Offer，初始为草稿。
     *
     * @param candidateId       候选人主键
     * @param orgCode           录用组织编码
     * @param position          录用岗位
     * @param monthlySalary     录用月薪
     * @param expectedHireDate  预计入职日期
     * @param probationMonths   试用期月数
     * @param remark            备注
     * @return Offer
     */
    public static Offer create(Long candidateId, String orgCode, String position,
                               BigDecimal monthlySalary, LocalDate expectedHireDate,
                               Integer probationMonths, String remark) {
        if (candidateId == null) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_RECRUIT_INVALID, "Offer 候选人不能为空");
        }
        if (monthlySalary == null || monthlySalary.signum() <= 0) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_RECRUIT_INVALID, "录用月薪必须大于 0");
        }
        Offer offer = new Offer();
        offer.setCandidateId(candidateId);
        offer.setOrgCode(requireText(orgCode, "录用组织"));
        offer.setPosition(requireText(position, "录用岗位"));
        offer.setMonthlySalary(monthlySalary);
        if (expectedHireDate == null) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_RECRUIT_INVALID, "预计入职日期不能为空");
        }
        offer.setExpectedHireDate(expectedHireDate);
        int months = probationMonths == null ? 0 : probationMonths;
        if (months < 0) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_RECRUIT_INVALID, "试用期月数不能为负数");
        }
        offer.setProbationMonths(months);
        offer.setStatus(HrStatus.OFFER_DRAFT);
        offer.setRemark(remark);
        return offer;
    }

    /**
     * 发送 Offer：仅草稿可发送。
     */
    public void send() {
        if (!HrStatus.OFFER_DRAFT.equals(status)) {
            throw ErpErrorCode.exception(ErpErrorCode.OFFER_STATE_CONFLICT, "只有草稿 Offer 可以发送");
        }
        status = HrStatus.OFFER_SENT;
    }

    /**
     * 接受 Offer：仅已发送可接受。
     */
    public void accept() {
        if (!HrStatus.OFFER_SENT.equals(status)) {
            throw ErpErrorCode.exception(ErpErrorCode.OFFER_STATE_CONFLICT, "只有已发送 Offer 可以被接受");
        }
        status = HrStatus.OFFER_ACCEPTED;
    }

    /**
     * 拒绝 Offer：草稿或已发送可拒绝，已接受或已拒绝不可再操作。
     */
    public void reject() {
        if (!HrStatus.OFFER_DRAFT.equals(status) && !HrStatus.OFFER_SENT.equals(status)) {
            throw ErpErrorCode.exception(ErpErrorCode.OFFER_STATE_CONFLICT, "当前 Offer 状态不允许拒绝");
        }
        status = HrStatus.OFFER_REJECTED;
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
}
