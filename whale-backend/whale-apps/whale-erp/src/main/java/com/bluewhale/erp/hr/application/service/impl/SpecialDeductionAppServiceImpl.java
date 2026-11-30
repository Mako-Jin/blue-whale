package com.bluewhale.erp.hr.application.service.impl;

import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.erp.common.ErpErrorCode;
import com.bluewhale.erp.hr.application.command.SpecialDeductionCreateCommand;
import com.bluewhale.erp.hr.application.command.SpecialDeductionStatusCommand;
import com.bluewhale.erp.hr.application.service.SpecialDeductionAppService;
import com.bluewhale.erp.hr.application.view.SpecialDeductionView;
import com.bluewhale.erp.hr.domain.model.HrQuery;
import com.bluewhale.erp.hr.domain.model.SpecialDeduction;
import com.bluewhale.erp.hr.domain.repository.EmployeeRepository;
import com.bluewhale.erp.hr.domain.repository.SpecialDeductionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/**
 * 专项附加扣除应用服务实现。
 *
 * @author BlueWhale
 */
@Service
@RequiredArgsConstructor
public class SpecialDeductionAppServiceImpl implements SpecialDeductionAppService {

    private final SpecialDeductionRepository specialDeductionRepository;

    private final EmployeeRepository employeeRepository;

    @Override
    public PageResult<SpecialDeductionView> page(HrQuery query) {
        List<SpecialDeductionView> records = specialDeductionRepository.page(query).stream()
                .map(SpecialDeductionView::of).toList();
        return PageResult.of(records, specialDeductionRepository.count(query),
                query.getCurrent(), query.getSize());
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public SpecialDeductionView create(SpecialDeductionCreateCommand command) {
        String employeeNo = command.getEmployeeNo().trim();
        employeeRepository.findByEmployeeNo(employeeNo)
                .orElseThrow(() -> ErpErrorCode.exception(ErpErrorCode.EMPLOYEE_NOT_FOUND,
                        "员工编号不存在"));
        String deductionType = command.getDeductionType().trim();
        if (specialDeductionRepository.findByEmployeeAndType(employeeNo, deductionType).isPresent()) {
            throw ErpErrorCode.exception(ErpErrorCode.DEDUCTION_CONFLICT);
        }
        SpecialDeduction deduction = SpecialDeduction.create(employeeNo, deductionType,
                command.getMonthlyAmount(), command.getRemark());
        specialDeductionRepository.insert(deduction);
        return SpecialDeductionView.of(deduction);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public SpecialDeductionView changeStatus(Long id, SpecialDeductionStatusCommand command) {
        SpecialDeduction deduction = specialDeductionRepository.findById(id)
                .orElseThrow(() -> ErpErrorCode.exception(ErpErrorCode.DEDUCTION_NOT_FOUND));
        deduction.changeStatus(command.getStatus());
        specialDeductionRepository.update(deduction);
        return SpecialDeductionView.of(deduction);
    }
}
