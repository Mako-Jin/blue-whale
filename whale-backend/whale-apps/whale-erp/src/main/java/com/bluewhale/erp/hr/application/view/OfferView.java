package com.bluewhale.erp.hr.application.view;

import com.bluewhale.erp.hr.domain.model.Offer;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * 招聘录用 Offer 视图。
 *
 * @author BlueWhale
 */
@Data
public class OfferView {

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

    /** 状态 */
    private String status;

    /** 备注 */
    private String remark;

    /**
     * 由领域对象构建视图。
     *
     * @param offer Offer
     * @return 视图
     */
    public static OfferView of(Offer offer) {
        OfferView view = new OfferView();
        view.setId(offer.getId());
        view.setCandidateId(offer.getCandidateId());
        view.setOrgCode(offer.getOrgCode());
        view.setPosition(offer.getPosition());
        view.setMonthlySalary(offer.getMonthlySalary());
        view.setExpectedHireDate(offer.getExpectedHireDate());
        view.setProbationMonths(offer.getProbationMonths());
        view.setStatus(offer.getStatus());
        view.setRemark(offer.getRemark());
        return view;
    }
}
