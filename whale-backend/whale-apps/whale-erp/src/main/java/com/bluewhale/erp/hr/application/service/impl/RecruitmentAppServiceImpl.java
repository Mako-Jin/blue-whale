package com.bluewhale.erp.hr.application.service.impl;

import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.erp.common.ErpErrorCode;
import com.bluewhale.erp.hr.application.command.CandidateCreateCommand;
import com.bluewhale.erp.hr.application.command.CandidateStatusCommand;
import com.bluewhale.erp.hr.application.command.HireCommand;
import com.bluewhale.erp.hr.application.command.InterviewCreateCommand;
import com.bluewhale.erp.hr.application.command.OfferCreateCommand;
import com.bluewhale.erp.hr.application.service.RecruitmentAppService;
import com.bluewhale.erp.hr.application.view.CandidateDetailView;
import com.bluewhale.erp.hr.application.view.CandidateView;
import com.bluewhale.erp.hr.application.view.EmployeeView;
import com.bluewhale.erp.hr.application.view.InterviewView;
import com.bluewhale.erp.hr.application.view.OfferView;
import com.bluewhale.erp.hr.domain.model.Candidate;
import com.bluewhale.erp.hr.domain.model.Employee;
import com.bluewhale.erp.hr.domain.model.HrQuery;
import com.bluewhale.erp.hr.domain.model.HrStatus;
import com.bluewhale.erp.hr.domain.model.Interview;
import com.bluewhale.erp.hr.domain.model.Offer;
import com.bluewhale.erp.hr.domain.model.OrgUnit;
import com.bluewhale.erp.hr.domain.repository.CandidateRepository;
import com.bluewhale.erp.hr.domain.repository.EmployeeRepository;
import com.bluewhale.erp.hr.domain.repository.HrOrgRepository;
import com.bluewhale.erp.hr.domain.repository.InterviewRepository;
import com.bluewhale.erp.hr.domain.repository.OfferRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;

/**
 * 招聘与入职应用服务实现。
 *
 * <p>候选人、面试与 Offer 各自独立持久化，跨聚合编排放应用层；
 * Offer 接受后仅允许办理一次入职，入职创建员工档案并回写候选人状态。</p>
 *
 * @author BlueWhale
 */
@Service
@RequiredArgsConstructor
public class RecruitmentAppServiceImpl implements RecruitmentAppService {

    private final CandidateRepository candidateRepository;

    private final InterviewRepository interviewRepository;

    private final OfferRepository offerRepository;

    private final EmployeeRepository employeeRepository;

    private final HrOrgRepository orgRepository;

    @Override
    public PageResult<CandidateView> pageCandidates(HrQuery query) {
        List<CandidateView> records = candidateRepository.page(query).stream()
                .map(CandidateView::of)
                .toList();
        return PageResult.of(records, candidateRepository.count(query), query.getCurrent(), query.getSize());
    }

    @Override
    public CandidateDetailView detail(Long id) {
        Candidate candidate = requireCandidate(id);
        CandidateDetailView view = new CandidateDetailView();
        view.setCandidate(CandidateView.of(candidate));
        view.setInterviews(interviewRepository.listByCandidateId(id).stream()
                .map(InterviewView::of)
                .toList());
        view.setOffer(offerRepository.findByCandidateId(id).map(OfferView::of).orElse(null));
        return view;
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public CandidateView createCandidate(CandidateCreateCommand command) {
        Candidate candidate = Candidate.create(candidateRepository.nextCandidateNo(), command.getName(),
                command.getGender(), command.getPhone(), command.getEmail(), command.getApplyPosition(),
                command.getOrgCode(), command.getSource(), command.getExpectedSalary(), command.getRemark());
        candidateRepository.insert(candidate);
        return CandidateView.of(candidate);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public CandidateView updateStatus(Long id, CandidateStatusCommand command) {
        Candidate candidate = requireCandidate(id);
        candidate.changeStatus(command.getStatus());
        candidateRepository.update(candidate);
        return CandidateView.of(candidate);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public InterviewView addInterview(Long id, InterviewCreateCommand command) {
        Candidate candidate = requireCandidate(id);
        candidate.markInterviewing();
        Interview interview = Interview.create(candidate.getId(),
                interviewRepository.nextRoundNo(candidate.getId()), command.getInterviewer(),
                command.getInterviewTime(), command.getResult(), command.getScore(), command.getComment());
        interviewRepository.insert(interview);
        candidateRepository.update(candidate);
        return InterviewView.of(interview);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public OfferView createOffer(Long id, OfferCreateCommand command) {
        Candidate candidate = requireCandidate(id);
        if (offerRepository.findByCandidateId(id).isPresent()) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_RECRUIT_INVALID, "该候选人已存在 Offer，请勿重复创建");
        }
        candidate.markOffer();
        Offer offer = Offer.create(candidate.getId(), command.getOrgCode(), command.getPosition(),
                command.getMonthlySalary(), command.getExpectedHireDate(), command.getProbationMonths(),
                command.getRemark());
        offerRepository.insert(offer);
        candidateRepository.update(candidate);
        return OfferView.of(offer);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public OfferView sendOffer(Long offerId) {
        Offer offer = requireOffer(offerId);
        offer.send();
        offerRepository.update(offer);
        return OfferView.of(offer);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public OfferView acceptOffer(Long offerId) {
        Offer offer = requireOffer(offerId);
        offer.accept();
        offerRepository.update(offer);
        return OfferView.of(offer);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public OfferView rejectOffer(Long offerId) {
        Offer offer = requireOffer(offerId);
        offer.reject();
        Candidate candidate = requireCandidate(offer.getCandidateId());
        candidate.changeStatus(HrStatus.CANDIDATE_REJECTED);
        candidateRepository.update(candidate);
        offerRepository.update(offer);
        return OfferView.of(offer);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public EmployeeView hire(Long offerId, HireCommand command) {
        Offer offer = requireOffer(offerId);
        if (!HrStatus.OFFER_ACCEPTED.equals(offer.getStatus())) {
            throw ErpErrorCode.exception(ErpErrorCode.OFFER_STATE_CONFLICT, "只有已接受的 Offer 可以办理入职");
        }
        if (employeeRepository.findByEmployeeNo(command.getEmployeeNo()).isPresent()) {
            throw ErpErrorCode.exception(ErpErrorCode.EMPLOYEE_CODE_CONFLICT);
        }
        requireEnabledOrg(offer.getOrgCode());
        Candidate candidate = requireCandidate(offer.getCandidateId());
        candidate.hire();
        Employee employee = new Employee();
        employee.setEmployeeNo(command.getEmployeeNo().trim());
        employee.setName(candidate.getName());
        employee.setGender(candidate.getGender());
        employee.setPhone(candidate.getPhone());
        employee.setEmail(candidate.getEmail());
        employee.setOrgCode(offer.getOrgCode());
        employee.setPosition(offer.getPosition());
        employee.setHireDate(command.getHireDate());
        employee.setStatus(HrStatus.EMPLOYEE_ACTIVE);
        employee.setBaseSalary(command.getBaseSalary() == null ? offer.getMonthlySalary() : command.getBaseSalary());
        employee.setAllowance(BigDecimal.ZERO);
        employee.setSocialBase(BigDecimal.ZERO);
        employee.setRemark(command.getRemark());
        employee.validateForCreate();
        employeeRepository.insert(employee);
        candidateRepository.update(candidate);
        return EmployeeView.of(employee);
    }

    /**
     * 查询候选人，不存在按 404 处理。
     *
     * @param id 候选人主键
     * @return 候选人
     */
    private Candidate requireCandidate(Long id) {
        return candidateRepository.findById(id)
                .orElseThrow(() -> ErpErrorCode.exception(ErpErrorCode.CANDIDATE_NOT_FOUND));
    }

    /**
     * 查询 Offer，不存在按 404 处理。
     *
     * @param id Offer 主键
     * @return Offer
     */
    private Offer requireOffer(Long id) {
        return offerRepository.findById(id)
                .orElseThrow(() -> ErpErrorCode.exception(ErpErrorCode.OFFER_NOT_FOUND));
    }

    /**
     * 校验组织存在且启用。
     *
     * @param orgCode 组织编码
     */
    private void requireEnabledOrg(String orgCode) {
        OrgUnit org = orgRepository.findByCode(orgCode)
                .orElseThrow(() -> ErpErrorCode.exception(ErpErrorCode.ORG_NOT_FOUND,
                        "组织 " + orgCode + " 不存在"));
        if (!org.enabled()) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_INVALID, "组织 " + orgCode + " 已停用");
        }
    }
}
