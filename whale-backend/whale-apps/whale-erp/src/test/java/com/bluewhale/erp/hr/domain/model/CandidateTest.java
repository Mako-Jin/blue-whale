package com.bluewhale.erp.hr.domain.model;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.erp.common.ErpErrorCode;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

/**
 * {@link Candidate} 单元测试。
 *
 * @author BlueWhale
 */
class CandidateTest {

    @Test
    @DisplayName("建档：初始为 NEW 且字段完整")
    void shouldCreateCandidate() {
        Candidate candidate = candidate();

        assertEquals("RC-20261130-0001", candidate.getCandidateNo());
        assertEquals("张三", candidate.getName());
        assertEquals(HrStatus.CANDIDATE_NEW, candidate.getStatus());
        assertEquals(new BigDecimal("12000.00"), candidate.getExpectedSalary());
    }

    @Test
    @DisplayName("建档：姓名为空或期望月薪为负拒绝")
    void shouldRejectInvalidCandidate() {
        assertEquals(ErpErrorCode.HR_RECRUIT_INVALID, assertThrows(BizException.class,
                () -> Candidate.create("RC-1", " ", null, null, null, null, null, null,
                        null, null)).getCode());
        assertEquals(ErpErrorCode.HR_RECRUIT_INVALID, assertThrows(BizException.class,
                () -> Candidate.create("RC-1", "张三", null, null, null, null, null, null,
                        new BigDecimal("-1"), null)).getCode());
    }

    @Test
    @DisplayName("状态推进：新建 → 筛选 → 面试 → 已发 Offer")
    void shouldAdvanceStatus() {
        Candidate candidate = candidate();

        candidate.changeStatus(HrStatus.CANDIDATE_SCREENING);
        candidate.changeStatus(HrStatus.CANDIDATE_INTERVIEW);
        candidate.markOffer();

        assertEquals(HrStatus.CANDIDATE_OFFER, candidate.getStatus());
    }

    @Test
    @DisplayName("状态推进：跨级流转拒绝")
    void shouldRejectIllegalTransition() {
        Candidate candidate = candidate();

        assertEquals(ErpErrorCode.CANDIDATE_STATE_CONFLICT, assertThrows(BizException.class,
                () -> candidate.changeStatus(HrStatus.CANDIDATE_OFFER)).getCode());
    }

    @Test
    @DisplayName("淘汰：未入职候选人可淘汰，入职后不可再淘汰")
    void shouldRejectAfterHired() {
        Candidate candidate = candidate();
        candidate.changeStatus(HrStatus.CANDIDATE_SCREENING);
        candidate.changeStatus(HrStatus.CANDIDATE_INTERVIEW);
        candidate.markOffer();
        candidate.hire();

        assertEquals(HrStatus.CANDIDATE_HIRED, candidate.getStatus());
        assertEquals(ErpErrorCode.CANDIDATE_STATE_CONFLICT, assertThrows(BizException.class,
                () -> candidate.changeStatus(HrStatus.CANDIDATE_REJECTED)).getCode());
    }

    @Test
    @DisplayName("入职：仅已发 Offer 可办理且只能一次")
    void shouldHireOnlyOnce() {
        Candidate candidate = candidate();
        assertEquals(ErpErrorCode.CANDIDATE_STATE_CONFLICT, assertThrows(BizException.class,
                candidate::hire).getCode());

        candidate.changeStatus(HrStatus.CANDIDATE_SCREENING);
        candidate.changeStatus(HrStatus.CANDIDATE_INTERVIEW);
        candidate.markOffer();
        candidate.hire();

        assertEquals(ErpErrorCode.CANDIDATE_STATE_CONFLICT, assertThrows(BizException.class,
                candidate::hire).getCode());
    }

    /**
     * 构造候选人。
     *
     * @return 候选人
     */
    private Candidate candidate() {
        return Candidate.create("RC-20261130-0001", "张三", "MALE", "13800000000",
                "zhangsan@example.com", "Java 工程师", "ORG-01", "内推",
                new BigDecimal("12000.00"), null);
    }
}
