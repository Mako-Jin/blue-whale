package com.bluewhale.erp.hr.application.view;

import com.bluewhale.erp.hr.domain.model.Candidate;
import lombok.Data;

import java.math.BigDecimal;

/**
 * 招聘候选人视图。
 *
 * @author BlueWhale
 */
@Data
public class CandidateView {

    /** 主键 */
    private Long id;

    /** 候选人编号 */
    private String candidateNo;

    /** 姓名 */
    private String name;

    /** 性别 */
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

    /** 状态 */
    private String status;

    /** 备注 */
    private String remark;

    /**
     * 由领域对象构建视图。
     *
     * @param candidate 候选人
     * @return 视图
     */
    public static CandidateView of(Candidate candidate) {
        CandidateView view = new CandidateView();
        view.setId(candidate.getId());
        view.setCandidateNo(candidate.getCandidateNo());
        view.setName(candidate.getName());
        view.setGender(candidate.getGender());
        view.setPhone(candidate.getPhone());
        view.setEmail(candidate.getEmail());
        view.setApplyPosition(candidate.getApplyPosition());
        view.setOrgCode(candidate.getOrgCode());
        view.setSource(candidate.getSource());
        view.setExpectedSalary(candidate.getExpectedSalary());
        view.setStatus(candidate.getStatus());
        view.setRemark(candidate.getRemark());
        return view;
    }
}
