package com.bluewhale.erp.hr.application.service;

import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.erp.hr.application.command.CandidateCreateCommand;
import com.bluewhale.erp.hr.application.command.CandidateStatusCommand;
import com.bluewhale.erp.hr.application.command.HireCommand;
import com.bluewhale.erp.hr.application.command.InterviewCreateCommand;
import com.bluewhale.erp.hr.application.command.OfferCreateCommand;
import com.bluewhale.erp.hr.application.view.CandidateDetailView;
import com.bluewhale.erp.hr.application.view.CandidateView;
import com.bluewhale.erp.hr.application.view.EmployeeView;
import com.bluewhale.erp.hr.application.view.InterviewView;
import com.bluewhale.erp.hr.application.view.OfferView;
import com.bluewhale.erp.hr.domain.model.HrQuery;

/**
 * 招聘与入职应用服务：候选人、面试、Offer 与入职办理。
 *
 * @author BlueWhale
 */
public interface RecruitmentAppService {

    /**
     * 候选人分页。
     *
     * @param query 查询条件
     * @return 候选人分页
     */
    PageResult<CandidateView> pageCandidates(HrQuery query);

    /**
     * 候选人详情（含面试记录与 Offer）。
     *
     * @param id 候选人主键
     * @return 详情视图
     */
    CandidateDetailView detail(Long id);

    /**
     * 候选人建档（自动生成候选人编号）。
     *
     * @param command 建档命令
     * @return 候选人视图
     */
    CandidateView createCandidate(CandidateCreateCommand command);

    /**
     * 推进候选人状态。
     *
     * @param id      候选人主键
     * @param command 状态命令
     * @return 候选人视图
     */
    CandidateView updateStatus(Long id, CandidateStatusCommand command);

    /**
     * 登记面试，并推进候选人至面试中。
     *
     * @param id      候选人主键
     * @param command 面试命令
     * @return 面试记录视图
     */
    InterviewView addInterview(Long id, InterviewCreateCommand command);

    /**
     * 创建 Offer，并推进候选人至已发 Offer。
     *
     * @param id      候选人主键
     * @param command Offer 命令
     * @return Offer 视图
     */
    OfferView createOffer(Long id, OfferCreateCommand command);

    /**
     * 发送 Offer。
     *
     * @param offerId Offer 主键
     * @return Offer 视图
     */
    OfferView sendOffer(Long offerId);

    /**
     * 接受 Offer。
     *
     * @param offerId Offer 主键
     * @return Offer 视图
     */
    OfferView acceptOffer(Long offerId);

    /**
     * 拒绝 Offer，并淘汰候选人。
     *
     * @param offerId Offer 主键
     * @return Offer 视图
     */
    OfferView rejectOffer(Long offerId);

    /**
     * 接受后的入职办理：创建员工档案并将候选人置为已入职。
     *
     * @param offerId Offer 主键
     * @param command 入职命令
     * @return 员工视图
     */
    EmployeeView hire(Long offerId, HireCommand command);
}
