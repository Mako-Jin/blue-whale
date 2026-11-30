package com.bluewhale.erp.hr.application.service.impl;

import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.erp.common.ErpErrorCode;
import com.bluewhale.erp.finance.application.command.AutoVoucherCommand;
import com.bluewhale.erp.finance.application.service.AutoVoucherAppService;
import com.bluewhale.erp.hr.application.command.AnnualBonusCreateCommand;
import com.bluewhale.erp.hr.application.service.AnnualBonusAppService;
import com.bluewhale.erp.hr.application.view.AnnualBonusView;
import com.bluewhale.erp.hr.domain.model.AnnualBonus;
import com.bluewhale.erp.hr.domain.model.Employee;
import com.bluewhale.erp.hr.domain.model.HrQuery;
import com.bluewhale.erp.hr.domain.model.HrStatus;
import com.bluewhale.erp.hr.domain.repository.AnnualBonusRepository;
import com.bluewhale.erp.hr.domain.repository.EmployeeRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

/**
 * 年终奖应用服务实现。
 *
 * @author BlueWhale
 */
@Service
@RequiredArgsConstructor
public class AnnualBonusAppServiceImpl implements AnnualBonusAppService {

    private final AnnualBonusRepository annualBonusRepository;

    private final EmployeeRepository employeeRepository;

    private final AutoVoucherAppService autoVoucherAppService;

    @Override
    public PageResult<AnnualBonusView> page(HrQuery query) {
        List<AnnualBonusView> records = annualBonusRepository.page(query).stream()
                .map(AnnualBonusView::of).toList();
        return PageResult.of(records, annualBonusRepository.count(query), query.getCurrent(), query.getSize());
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public AnnualBonusView create(AnnualBonusCreateCommand command) {
        Employee employee = employeeRepository.findByEmployeeNo(command.getEmployeeNo().trim())
                .orElseThrow(() -> ErpErrorCode.exception(ErpErrorCode.EMPLOYEE_NOT_FOUND, "员工编号不存在"));
        int bonusYear = command.getBonusYear();
        if (annualBonusRepository.findByEmployeeAndYear(employee.getEmployeeNo(), bonusYear).isPresent()) {
            throw ErpErrorCode.exception(ErpErrorCode.BONUS_CONFLICT);
        }
        AnnualBonus bonus = AnnualBonus.create(employee.getEmployeeNo(), employee.getName(), bonusYear,
                command.getAmount(), command.getRemark());
        bonus.setBonusNo(annualBonusRepository.nextBonusNo(bonusYear));
        annualBonusRepository.insert(bonus);
        return AnnualBonusView.of(bonus);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public AnnualBonusView pay(Long id, Long operatorId) {
        AnnualBonus bonus = requireBonus(id);
        bonus.pay();
        String remark = "年终奖 " + bonus.getBonusYear() + " " + bonus.getEmployeeName();
        AutoVoucherCommand accrual = new AutoVoucherCommand();
        accrual.setSourceType(HrStatus.SOURCE_BONUS_ACCRUAL);
        accrual.setSourceId(bonus.getBonusNo());
        accrual.setVoucherDate(LocalDate.now());
        accrual.setAmount(bonus.getAmount());
        accrual.setOperatorId(operatorId);
        accrual.setRemark("年终奖计提 " + remark);
        autoVoucherAppService.postPayrollAccrual(accrual);
        AutoVoucherCommand payment = new AutoVoucherCommand();
        payment.setSourceType(HrStatus.SOURCE_BONUS_PAYMENT);
        payment.setSourceId(bonus.getBonusNo());
        payment.setVoucherDate(LocalDate.now());
        payment.setAmount(bonus.getAmount());
        payment.setNetAmount(bonus.getNetAmount());
        payment.setTaxAmount(bonus.getTax());
        payment.setWithholdingAmount(BigDecimal.ZERO);
        payment.setOperatorId(operatorId);
        payment.setRemark("年终奖发放 " + remark);
        autoVoucherAppService.postPayrollPayment(payment);
        annualBonusRepository.update(bonus);
        return AnnualBonusView.of(bonus);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public AnnualBonusView cancel(Long id) {
        AnnualBonus bonus = requireBonus(id);
        bonus.cancel();
        annualBonusRepository.update(bonus);
        return AnnualBonusView.of(bonus);
    }

    /**
     * 查询年终奖，不存在按 404 处理。
     *
     * @param id 主键
     * @return 年终奖
     */
    private AnnualBonus requireBonus(Long id) {
        return annualBonusRepository.findById(id)
                .orElseThrow(() -> ErpErrorCode.exception(ErpErrorCode.BONUS_NOT_FOUND));
    }
}
