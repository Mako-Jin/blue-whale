package com.bluewhale.erp.hr.application.service.impl;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.erp.common.ErpErrorCode;
import com.bluewhale.erp.common.HrPayrollProperties;
import com.bluewhale.erp.hr.application.command.AnnualSettlementGenerateCommand;
import com.bluewhale.erp.hr.application.view.AnnualSettlementGenerationView;
import com.bluewhale.erp.hr.application.view.AnnualSettlementView;
import com.bluewhale.erp.hr.domain.model.AnnualSettlement;
import com.bluewhale.erp.hr.domain.model.HrQuery;
import com.bluewhale.erp.hr.domain.model.HrStatus;
import com.bluewhale.erp.hr.domain.model.Payslip;
import com.bluewhale.erp.hr.domain.repository.AnnualSettlementRepository;
import com.bluewhale.erp.hr.domain.repository.PayrollRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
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
 * {@link AnnualSettlementAppServiceImpl} 单元测试。
 *
 * @author BlueWhale
 */
class AnnualSettlementAppServiceImplTest {

    private final AnnualSettlementRepository annualSettlementRepository =
            mock(AnnualSettlementRepository.class);

    private final PayrollRepository payrollRepository = mock(PayrollRepository.class);

    private final HrPayrollProperties payrollProperties = mock(HrPayrollProperties.class);

    private final AnnualSettlementAppServiceImpl service = new AnnualSettlementAppServiceImpl(
            annualSettlementRepository, payrollRepository, payrollProperties);

    @BeforeEach
    void setUp() {
        when(payrollProperties.getTaxThreshold()).thenReturn(new BigDecimal("5000"));
    }

    @Test
    @DisplayName("汇总已确认工资条生成年度汇算并跳过已存在与零收入")
    void shouldGenerateFromYear() {
        when(payrollRepository.listFinalizedPayslipsByYear(2026)).thenReturn(List.of(
                payslip("E001", "张三", "50000", "3000", "2000", "1000", "0"),
                payslip("E001", "张三", "50000", "3000", "2000", "1000", "0"),
                payslip("E002", "李四", "40000", "0", "0", "0", "500"),
                payslip("E003", "王五", "0", "0", "0", "0", "0")));
        when(annualSettlementRepository.findByEmployeeAndYear("E001", 2026)).thenReturn(Optional.empty());
        when(annualSettlementRepository.findByEmployeeAndYear("E002", 2026))
                .thenReturn(Optional.of(new AnnualSettlement()));
        when(annualSettlementRepository.findByEmployeeAndYear("E003", 2026)).thenReturn(Optional.empty());

        AnnualSettlementGenerationView view = service.generateFromYear(command());

        assertEquals(1, view.getCreatedCount());
        assertEquals(2, view.getSkippedCount());
        AnnualSettlementView created = view.getCreated().get(0);
        assertEquals(0, created.getTotalIncome().compareTo(new BigDecimal("100000.00")));
        assertEquals(0, created.getAnnualThreshold().compareTo(new BigDecimal("60000.00")));
        assertEquals(0, created.getAnnualTaxable().compareTo(new BigDecimal("28000.00")));
        assertEquals(0, created.getAnnualTax().compareTo(new BigDecimal("840.00")));
        assertEquals(0, created.getSettleAmount().compareTo(new BigDecimal("840.00")));
        assertEquals("该员工该纳税年度汇算已存在", view.getSkipped().get(0).getReason());
        assertEquals("年度收入为零", view.getSkipped().get(1).getReason());
        verify(annualSettlementRepository).insert(any(AnnualSettlement.class));
    }

    @Test
    @DisplayName("该年度没有已确认工资条拒绝生成")
    void shouldRejectGenerationWithoutFinalizedPayslips() {
        when(payrollRepository.listFinalizedPayslipsByYear(2026)).thenReturn(List.of());

        BizException exception = assertThrows(BizException.class,
                () -> service.generateFromYear(command()));

        assertEquals(ErpErrorCode.HR_INVALID, exception.getCode());
        verify(annualSettlementRepository, never()).insert(any());
    }

    @Test
    @DisplayName("草稿汇算可确认")
    void shouldConfirmDraft() {
        AnnualSettlement settlement = settlement();
        when(annualSettlementRepository.findById(1L)).thenReturn(Optional.of(settlement));

        AnnualSettlementView view = service.confirm(1L);

        assertEquals(HrStatus.SETTLE_CONFIRMED, view.getStatus());
        verify(annualSettlementRepository).update(settlement);
    }

    @Test
    @DisplayName("非草稿汇算确认拒绝")
    void shouldRejectConfirmOfNonDraft() {
        AnnualSettlement settlement = settlement();
        settlement.confirm();
        when(annualSettlementRepository.findById(1L)).thenReturn(Optional.of(settlement));

        assertEquals(ErpErrorCode.HR_STATE_CONFLICT, assertThrows(BizException.class,
                () -> service.confirm(1L)).getCode());
    }

    @Test
    @DisplayName("草稿汇算可取消")
    void shouldCancelDraft() {
        AnnualSettlement settlement = settlement();
        when(annualSettlementRepository.findById(1L)).thenReturn(Optional.of(settlement));

        AnnualSettlementView view = service.cancel(1L);

        assertEquals(HrStatus.SETTLE_CANCELLED, view.getStatus());
        verify(annualSettlementRepository).update(settlement);
    }

    @Test
    @DisplayName("汇算记录不存在按 404 处理")
    void shouldRejectMissingSettlement() {
        when(annualSettlementRepository.findById(1L)).thenReturn(Optional.empty());

        assertEquals(ErpErrorCode.ANNUAL_SETTLE_NOT_FOUND, assertThrows(BizException.class,
                () -> service.confirm(1L)).getCode());
        assertEquals(ErpErrorCode.ANNUAL_SETTLE_NOT_FOUND, assertThrows(BizException.class,
                () -> service.cancel(1L)).getCode());
    }

    @Test
    @DisplayName("年度汇算按条件分页")
    void shouldPage() {
        HrQuery query = new HrQuery();
        when(annualSettlementRepository.page(query)).thenReturn(List.of(settlement()));
        when(annualSettlementRepository.count(query)).thenReturn(1L);

        PageResult<AnnualSettlementView> page = service.page(query);

        assertEquals(1, page.getRecords().size());
        assertEquals(1L, page.getTotal());
    }

    /**
     * 构造年度汇算生成命令。
     *
     * @return 命令
     */
    private AnnualSettlementGenerateCommand command() {
        AnnualSettlementGenerateCommand command = new AnnualSettlementGenerateCommand();
        command.setTaxYear(2026);
        command.setRemark("年度汇算");
        return command;
    }

    /**
     * 构造工资条。
     *
     * @param employeeNo      员工编号
     * @param employeeName    姓名
     * @param grossPay        应发
     * @param socialInsurance 社保
     * @param housingFund     公积金
     * @param specialDeduction 专项附加扣除
     * @param tax             个税
     * @return 工资条
     */
    private Payslip payslip(String employeeNo, String employeeName, String grossPay, String socialInsurance,
                            String housingFund, String specialDeduction, String tax) {
        Payslip payslip = new Payslip();
        payslip.setEmployeeNo(employeeNo);
        payslip.setEmployeeName(employeeName);
        payslip.setGrossPay(new BigDecimal(grossPay));
        payslip.setSocialInsurance(new BigDecimal(socialInsurance));
        payslip.setHousingFund(new BigDecimal(housingFund));
        payslip.setSpecialDeduction(new BigDecimal(specialDeduction));
        payslip.setTax(new BigDecimal(tax));
        return payslip;
    }

    /**
     * 构造草稿年度汇算。
     *
     * @return 年度汇算
     */
    private AnnualSettlement settlement() {
        AnnualSettlement settlement = AnnualSettlement.create("E001", "张三", 2026,
                new BigDecimal("240000"), new BigDecimal("24000"), new BigDecimal("12000"),
                new BigDecimal("12000"), new BigDecimal("10000"), new BigDecimal("60000"), null);
        settlement.setId(1L);
        return settlement;
    }
}
