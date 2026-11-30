package com.bluewhale.erp.hr.application.service.impl;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.erp.common.ErpErrorCode;
import com.bluewhale.erp.hr.application.command.CandidateCreateCommand;
import com.bluewhale.erp.hr.application.command.CandidateStatusCommand;
import com.bluewhale.erp.hr.application.command.HireCommand;
import com.bluewhale.erp.hr.application.command.InterviewCreateCommand;
import com.bluewhale.erp.hr.application.command.OfferCreateCommand;
import com.bluewhale.erp.hr.domain.model.Candidate;
import com.bluewhale.erp.hr.domain.model.Employee;
import com.bluewhale.erp.hr.domain.model.HrStatus;
import com.bluewhale.erp.hr.domain.model.Interview;
import com.bluewhale.erp.hr.domain.model.Offer;
import com.bluewhale.erp.hr.domain.model.OrgUnit;
import com.bluewhale.erp.hr.domain.repository.CandidateRepository;
import com.bluewhale.erp.hr.domain.repository.EmployeeRepository;
import com.bluewhale.erp.hr.domain.repository.HrOrgRepository;
import com.bluewhale.erp.hr.domain.repository.InterviewRepository;
import com.bluewhale.erp.hr.domain.repository.OfferRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * {@link RecruitmentAppServiceImpl} 单元测试。
 *
 * @author BlueWhale
 */
class RecruitmentAppServiceImplTest {

    private final CandidateRepository candidateRepository = mock(CandidateRepository.class);

    private final InterviewRepository interviewRepository = mock(InterviewRepository.class);

    private final OfferRepository offerRepository = mock(OfferRepository.class);

    private final EmployeeRepository employeeRepository = mock(EmployeeRepository.class);

    private final HrOrgRepository orgRepository = mock(HrOrgRepository.class);

    private final RecruitmentAppServiceImpl service = new RecruitmentAppServiceImpl(
            candidateRepository, interviewRepository, offerRepository, employeeRepository, orgRepository);

    @Test
    @DisplayName("建档：自动生成候选人编号并落库")
    void shouldCreateCandidate() {
        when(candidateRepository.nextCandidateNo()).thenReturn("RC-20261130-0001");

        var view = service.createCandidate(createCommand());

        assertEquals("RC-20261130-0001", view.getCandidateNo());
        assertEquals("张三", view.getName());
        assertEquals(HrStatus.CANDIDATE_NEW, view.getStatus());
        verify(candidateRepository).insert(any(Candidate.class));
    }

    @Test
    @DisplayName("状态推进：候选人不存在时拒绝")
    void shouldRejectMissingCandidate() {
        when(candidateRepository.findById(9L)).thenReturn(Optional.empty());

        assertEquals(ErpErrorCode.CANDIDATE_NOT_FOUND, assertThrows(BizException.class,
                () -> service.updateStatus(9L, statusCommand(HrStatus.CANDIDATE_SCREENING))).getCode());
    }

    @Test
    @DisplayName("状态推进：筛选 → 面试")
    void shouldUpdateStatus() {
        Candidate candidate = candidate(HrStatus.CANDIDATE_SCREENING);
        when(candidateRepository.findById(1L)).thenReturn(Optional.of(candidate));

        var view = service.updateStatus(1L, statusCommand(HrStatus.CANDIDATE_INTERVIEW));

        assertEquals(HrStatus.CANDIDATE_INTERVIEW, view.getStatus());
        verify(candidateRepository).update(candidate);
    }

    @Test
    @DisplayName("面试登记：自动生成轮次并推进候选人至面试中")
    void shouldAddInterview() {
        Candidate candidate = candidate(HrStatus.CANDIDATE_NEW);
        when(candidateRepository.findById(1L)).thenReturn(Optional.of(candidate));
        when(interviewRepository.nextRoundNo(1L)).thenReturn(1);

        var view = service.addInterview(1L, interviewCommand());

        assertEquals(1, view.getRoundNo());
        assertEquals("李四", view.getInterviewer());
        assertEquals(HrStatus.INTERVIEW_PASS, view.getResult());
        assertEquals(HrStatus.CANDIDATE_INTERVIEW, candidate.getStatus());
        verify(interviewRepository).insert(any(Interview.class));
        verify(candidateRepository).update(candidate);
    }

    @Test
    @DisplayName("Offer 创建：推进候选人至已发 Offer")
    void shouldCreateOffer() {
        Candidate candidate = candidate(HrStatus.CANDIDATE_INTERVIEW);
        when(candidateRepository.findById(1L)).thenReturn(Optional.of(candidate));
        when(offerRepository.findByCandidateId(1L)).thenReturn(Optional.empty());

        var view = service.createOffer(1L, offerCommand());

        assertEquals(HrStatus.OFFER_DRAFT, view.getStatus());
        assertEquals(HrStatus.CANDIDATE_OFFER, candidate.getStatus());
        verify(offerRepository).insert(any(Offer.class));
        verify(candidateRepository).update(candidate);
    }

    @Test
    @DisplayName("Offer 创建：候选人已有 Offer 时拒绝")
    void shouldRejectDuplicateOffer() {
        Candidate candidate = candidate(HrStatus.CANDIDATE_INTERVIEW);
        when(candidateRepository.findById(1L)).thenReturn(Optional.of(candidate));
        when(offerRepository.findByCandidateId(1L)).thenReturn(Optional.of(offer(HrStatus.OFFER_DRAFT)));

        assertEquals(ErpErrorCode.HR_RECRUIT_INVALID, assertThrows(BizException.class,
                () -> service.createOffer(1L, offerCommand())).getCode());
        verify(offerRepository, never()).insert(any());
    }

    @Test
    @DisplayName("Offer 发送：草稿 → 已发送")
    void shouldSendOffer() {
        Offer offer = offer(HrStatus.OFFER_DRAFT);
        when(offerRepository.findById(1L)).thenReturn(Optional.of(offer));

        assertEquals(HrStatus.OFFER_SENT, service.sendOffer(1L).getStatus());
        verify(offerRepository).update(offer);
    }

    @Test
    @DisplayName("Offer 接受：已发送 → 已接受")
    void shouldAcceptOffer() {
        Offer offer = offer(HrStatus.OFFER_SENT);
        when(offerRepository.findById(1L)).thenReturn(Optional.of(offer));

        assertEquals(HrStatus.OFFER_ACCEPTED, service.acceptOffer(1L).getStatus());
        verify(offerRepository).update(offer);
    }

    @Test
    @DisplayName("Offer 拒绝：候选人与 Offer 同步淘汰")
    void shouldRejectOfferAndCandidate() {
        Offer offer = offer(HrStatus.OFFER_SENT);
        Candidate candidate = candidate(HrStatus.CANDIDATE_OFFER);
        when(offerRepository.findById(1L)).thenReturn(Optional.of(offer));
        when(candidateRepository.findById(1L)).thenReturn(Optional.of(candidate));

        assertEquals(HrStatus.OFFER_REJECTED, service.rejectOffer(1L).getStatus());
        assertEquals(HrStatus.CANDIDATE_REJECTED, candidate.getStatus());
        verify(offerRepository).update(offer);
        verify(candidateRepository).update(candidate);
    }

    @Test
    @DisplayName("入职：已接受 Offer 创建员工并回写候选人已入职")
    void shouldHire() {
        Offer offer = offer(HrStatus.OFFER_ACCEPTED);
        Candidate candidate = candidate(HrStatus.CANDIDATE_OFFER);
        when(offerRepository.findById(1L)).thenReturn(Optional.of(offer));
        when(employeeRepository.findByEmployeeNo("E100")).thenReturn(Optional.empty());
        when(orgRepository.findByCode("ORG-01")).thenReturn(Optional.of(enabledOrg()));
        when(candidateRepository.findById(1L)).thenReturn(Optional.of(candidate));

        var view = service.hire(1L, hireCommand());

        assertEquals("E100", view.getEmployeeNo());
        assertEquals("张三", view.getName());
        assertEquals("ORG-01", view.getOrgCode());
        assertEquals(HrStatus.CANDIDATE_HIRED, candidate.getStatus());
        verify(employeeRepository).insert(any(Employee.class));
        verify(candidateRepository).update(candidate);
    }

    @Test
    @DisplayName("入职：Offer 未接受时拒绝")
    void shouldRejectHireUnacceptedOffer() {
        when(offerRepository.findById(1L)).thenReturn(Optional.of(offer(HrStatus.OFFER_SENT)));

        assertEquals(ErpErrorCode.OFFER_STATE_CONFLICT, assertThrows(BizException.class,
                () -> service.hire(1L, hireCommand())).getCode());
        verify(employeeRepository, never()).insert(any());
    }

    @Test
    @DisplayName("入职：员工编号已存在时拒绝")
    void shouldRejectDuplicateEmployeeNo() {
        when(offerRepository.findById(1L)).thenReturn(Optional.of(offer(HrStatus.OFFER_ACCEPTED)));
        when(employeeRepository.findByEmployeeNo("E100")).thenReturn(Optional.of(new Employee()));

        assertEquals(ErpErrorCode.EMPLOYEE_CODE_CONFLICT, assertThrows(BizException.class,
                () -> service.hire(1L, hireCommand())).getCode());
        verify(employeeRepository, never()).insert(any());
    }

    @Test
    @DisplayName("入职：组织已停用时拒绝")
    void shouldRejectHireDisabledOrg() {
        Offer offer = offer(HrStatus.OFFER_ACCEPTED);
        OrgUnit disabled = enabledOrg();
        disabled.setStatus(HrStatus.ORG_DISABLED);
        when(offerRepository.findById(1L)).thenReturn(Optional.of(offer));
        when(employeeRepository.findByEmployeeNo("E100")).thenReturn(Optional.empty());
        when(orgRepository.findByCode("ORG-01")).thenReturn(Optional.of(disabled));

        assertEquals(ErpErrorCode.HR_INVALID, assertThrows(BizException.class,
                () -> service.hire(1L, hireCommand())).getCode());
        verify(employeeRepository, never()).insert(any());
    }

    @Test
    @DisplayName("详情：汇总候选人、面试与 Offer")
    void shouldReturnDetail() {
        Candidate candidate = candidate(HrStatus.CANDIDATE_OFFER);
        when(candidateRepository.findById(1L)).thenReturn(Optional.of(candidate));
        when(interviewRepository.listByCandidateId(1L))
                .thenReturn(List.of(Interview.create(1L, 1, "李四",
                        LocalDateTime.of(2026, 11, 20, 10, 0), HrStatus.INTERVIEW_PASS, 88, "通过")));
        when(offerRepository.findByCandidateId(1L)).thenReturn(Optional.of(offer(HrStatus.OFFER_SENT)));

        var detail = service.detail(1L);

        assertEquals(1, detail.getInterviews().size());
        assertEquals(HrStatus.OFFER_SENT, detail.getOffer().getStatus());
    }

    /**
     * 构造候选人建档命令。
     *
     * @return 命令
     */
    private CandidateCreateCommand createCommand() {
        CandidateCreateCommand command = new CandidateCreateCommand();
        command.setName("张三");
        command.setGender("MALE");
        command.setPhone("13800000000");
        command.setApplyPosition("Java 工程师");
        command.setOrgCode("ORG-01");
        command.setExpectedSalary(new BigDecimal("12000.00"));
        return command;
    }

    /**
     * 构造状态命令。
     *
     * @param status 目标状态
     * @return 命令
     */
    private CandidateStatusCommand statusCommand(String status) {
        CandidateStatusCommand command = new CandidateStatusCommand();
        command.setStatus(status);
        return command;
    }

    /**
     * 构造面试命令。
     *
     * @return 命令
     */
    private InterviewCreateCommand interviewCommand() {
        InterviewCreateCommand command = new InterviewCreateCommand();
        command.setInterviewer("李四");
        command.setInterviewTime(LocalDateTime.of(2026, 11, 20, 10, 0));
        command.setResult(HrStatus.INTERVIEW_PASS);
        command.setScore(88);
        return command;
    }

    /**
     * 构造 Offer 创建命令。
     *
     * @return 命令
     */
    private OfferCreateCommand offerCommand() {
        OfferCreateCommand command = new OfferCreateCommand();
        command.setOrgCode("ORG-01");
        command.setPosition("Java 工程师");
        command.setMonthlySalary(new BigDecimal("15000.00"));
        command.setExpectedHireDate(LocalDate.of(2026, 12, 1));
        command.setProbationMonths(3);
        return command;
    }

    /**
     * 构造入职命令。
     *
     * @return 命令
     */
    private HireCommand hireCommand() {
        HireCommand command = new HireCommand();
        command.setEmployeeNo("E100");
        command.setHireDate(LocalDate.of(2026, 12, 1));
        return command;
    }

    /**
     * 构造指定状态候选人。
     *
     * @param status 状态
     * @return 候选人
     */
    private Candidate candidate(String status) {
        Candidate candidate = Candidate.create("RC-20261130-0001", "张三", "MALE", "13800000000",
                "zhangsan@example.com", "Java 工程师", "ORG-01", "内推",
                new BigDecimal("12000.00"), null);
        candidate.setId(1L);
        candidate.setStatus(status);
        return candidate;
    }

    /**
     * 构造指定状态 Offer。
     *
     * @param status 状态
     * @return Offer
     */
    private Offer offer(String status) {
        Offer offer = Offer.create(1L, "ORG-01", "Java 工程师", new BigDecimal("15000.00"),
                LocalDate.of(2026, 12, 1), 3, null);
        offer.setId(1L);
        offer.setStatus(status);
        return offer;
    }

    /**
     * 构造启用组织。
     *
     * @return 组织
     */
    private OrgUnit enabledOrg() {
        OrgUnit org = new OrgUnit();
        org.setCode("ORG-01");
        org.setName("研发部");
        org.setStatus(HrStatus.ORG_ENABLED);
        return org;
    }
}
