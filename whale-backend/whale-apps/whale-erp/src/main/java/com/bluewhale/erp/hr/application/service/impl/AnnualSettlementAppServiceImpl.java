package com.bluewhale.erp.hr.application.service.impl;

import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.erp.common.ErpErrorCode;
import com.bluewhale.erp.common.HrPayrollProperties;
import com.bluewhale.erp.hr.application.command.AnnualSettlementGenerateCommand;
import com.bluewhale.erp.hr.application.service.AnnualSettlementAppService;
import com.bluewhale.erp.hr.application.view.AnnualSettlementGenerationView;
import com.bluewhale.erp.hr.application.view.AnnualSettlementView;
import com.bluewhale.erp.hr.domain.model.AnnualSettlement;
import com.bluewhale.erp.hr.domain.model.HrQuery;
import com.bluewhale.erp.hr.domain.model.Payslip;
import com.bluewhale.erp.hr.domain.repository.AnnualSettlementRepository;
import com.bluewhale.erp.hr.domain.repository.PayrollRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * 薪资年度汇算应用服务实现。
 *
 * @author BlueWhale
 */
@Service
@RequiredArgsConstructor
public class AnnualSettlementAppServiceImpl implements AnnualSettlementAppService {

    /** 金额精度 */
    private static final int MONEY_SCALE = 2;

    /** 备注长度上限（与表结构 varchar(255) 对齐） */
    private static final int REMARK_MAX_LENGTH = 255;

    private final AnnualSettlementRepository annualSettlementRepository;

    private final PayrollRepository payrollRepository;

    private final HrPayrollProperties payrollProperties;

    @Override
    public PageResult<AnnualSettlementView> page(HrQuery query) {
        List<AnnualSettlementView> records = annualSettlementRepository.page(query).stream()
                .map(AnnualSettlementView::of).toList();
        return PageResult.of(records, annualSettlementRepository.count(query), query.getCurrent(), query.getSize());
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public AnnualSettlementGenerationView generateFromYear(AnnualSettlementGenerateCommand command) {
        int taxYear = command.getTaxYear();
        List<Payslip> payslips = payrollRepository.listFinalizedPayslipsByYear(taxYear);
        if (payslips == null || payslips.isEmpty()) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_INVALID,
                    "该纳税年度没有已确认（已审批/已发放/已结账）的薪资批次，无法汇算");
        }
        BigDecimal annualThreshold = defaultZero(payrollProperties.getTaxThreshold())
                .multiply(BigDecimal.valueOf(12)).setScale(MONEY_SCALE, RoundingMode.HALF_UP);
        Map<String, Aggregate> groups = new LinkedHashMap<>();
        for (Payslip payslip : payslips) {
            groups.computeIfAbsent(payslip.getEmployeeNo(), key -> new Aggregate(payslip.getEmployeeName()))
                    .add(payslip);
        }
        List<AnnualSettlementView> created = new ArrayList<>();
        List<AnnualSettlementGenerationView.Skipped> skipped = new ArrayList<>();
        for (Map.Entry<String, Aggregate> entry : groups.entrySet()) {
            String employeeNo = entry.getKey();
            Aggregate aggregate = entry.getValue();
            if (annualSettlementRepository.findByEmployeeAndYear(employeeNo, taxYear).isPresent()) {
                skipped.add(AnnualSettlementGenerationView.Skipped.of(employeeNo, aggregate.employeeName,
                        "该员工该纳税年度汇算已存在"));
                continue;
            }
            if (aggregate.income.signum() <= 0) {
                skipped.add(AnnualSettlementGenerationView.Skipped.of(employeeNo, aggregate.employeeName,
                        "年度收入为零"));
                continue;
            }
            AnnualSettlement settlement = AnnualSettlement.create(employeeNo, aggregate.employeeName, taxYear,
                    aggregate.income, aggregate.social, aggregate.fund, aggregate.special, aggregate.withheld,
                    annualThreshold, normalizeRemark(command.getRemark()));
            annualSettlementRepository.insert(settlement);
            created.add(AnnualSettlementView.of(settlement));
        }
        return AnnualSettlementGenerationView.of(created, skipped);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public AnnualSettlementView confirm(Long id) {
        AnnualSettlement settlement = requireSettlement(id);
        settlement.confirm();
        annualSettlementRepository.update(settlement);
        return AnnualSettlementView.of(settlement);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public AnnualSettlementView cancel(Long id) {
        AnnualSettlement settlement = requireSettlement(id);
        settlement.cancel();
        annualSettlementRepository.update(settlement);
        return AnnualSettlementView.of(settlement);
    }

    /**
     * 金额容错：空按 0 处理。
     *
     * @param value 金额
     * @return 非空金额
     */
    private static BigDecimal defaultZero(BigDecimal value) {
        return value == null ? BigDecimal.ZERO : value;
    }

    /**
     * 归一化备注：去空格并按列宽截断。
     *
     * @param remark 原始备注
     * @return 归一化备注
     */
    private static String normalizeRemark(String remark) {
        if (remark == null || remark.isBlank()) {
            return null;
        }
        String value = remark.trim();
        return value.length() > REMARK_MAX_LENGTH ? value.substring(0, REMARK_MAX_LENGTH) : value;
    }

    /**
     * 查询年度汇算，不存在按 404 处理。
     *
     * @param id 主键
     * @return 年度汇算
     */
    private AnnualSettlement requireSettlement(Long id) {
        return annualSettlementRepository.findById(id)
                .orElseThrow(() -> ErpErrorCode.exception(ErpErrorCode.ANNUAL_SETTLE_NOT_FOUND));
    }

    /**
     * 单个员工的年度汇总。
     */
    private static final class Aggregate {

        /** 员工姓名 */
        private final String employeeName;

        /** 年度综合所得 */
        private BigDecimal income = BigDecimal.ZERO;

        /** 年度社保个人部分 */
        private BigDecimal social = BigDecimal.ZERO;

        /** 年度公积金个人部分 */
        private BigDecimal fund = BigDecimal.ZERO;

        /** 年度专项附加扣除 */
        private BigDecimal special = BigDecimal.ZERO;

        /** 年度已预扣税额 */
        private BigDecimal withheld = BigDecimal.ZERO;

        /**
         * 构造员工年度汇总。
         *
         * @param employeeName 员工姓名
         */
        private Aggregate(String employeeName) {
            this.employeeName = employeeName;
        }

        /**
         * 累加一条工资条的收入与各项扣除、预扣税额。
         *
         * @param payslip 工资条
         */
        private void add(Payslip payslip) {
            income = income.add(defaultZero(payslip.getGrossPay()));
            social = social.add(defaultZero(payslip.getSocialInsurance()));
            fund = fund.add(defaultZero(payslip.getHousingFund()));
            special = special.add(defaultZero(payslip.getSpecialDeduction()));
            withheld = withheld.add(defaultZero(payslip.getTax()));
        }
    }
}
