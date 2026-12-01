package com.bluewhale.erp.hr.application.service.impl;

import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.erp.common.ErpErrorCode;
import com.bluewhale.erp.hr.application.command.ContractCreateCommand;
import com.bluewhale.erp.hr.application.command.ContractRenewCommand;
import com.bluewhale.erp.hr.application.command.ContractTerminateCommand;
import com.bluewhale.erp.hr.application.service.ContractAppService;
import com.bluewhale.erp.hr.application.view.ContractView;
import com.bluewhale.erp.hr.domain.model.Employee;
import com.bluewhale.erp.hr.domain.model.HrQuery;
import com.bluewhale.erp.hr.domain.model.LaborContract;
import com.bluewhale.erp.hr.domain.repository.ContractRepository;
import com.bluewhale.erp.hr.domain.repository.EmployeeRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;

/**
 * 劳动合同应用服务实现。
 *
 * <p>合同只做状态流转不做物理删除；录入时合同编号租户内唯一，
 * 员工姓名落快照，续签与终止仅生效合同可操作。</p>
 *
 * @author BlueWhale
 */
@Service
@RequiredArgsConstructor
public class ContractAppServiceImpl implements ContractAppService {

    private final ContractRepository contractRepository;

    private final EmployeeRepository employeeRepository;

    @Override
    public PageResult<ContractView> pageContracts(HrQuery query) {
        List<ContractView> records = contractRepository.page(query).stream()
                .map(ContractView::of)
                .toList();
        return PageResult.of(records, contractRepository.count(query), query.getCurrent(), query.getSize());
    }

    @Override
    public List<ContractView> listExpiring(int days) {
        if (days <= 0) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_INVALID, "到期提醒天数必须大于 0");
        }
        LocalDate from = LocalDate.now();
        return contractRepository.listExpiring(from, from.plusDays(days)).stream()
                .map(ContractView::of)
                .toList();
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public ContractView createContract(ContractCreateCommand command) {
        if (contractRepository.findByContractNo(command.getContractNo()).isPresent()) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_CONTRACT_NO_CONFLICT);
        }
        Employee employee = employeeRepository.findByEmployeeNo(command.getEmployeeNo())
                .orElseThrow(() -> ErpErrorCode.exception(ErpErrorCode.EMPLOYEE_NOT_FOUND));
        LaborContract contract = LaborContract.create(command.getContractNo(), employee.getEmployeeNo(),
                employee.getName(), command.getContractType(), command.getStartDate(),
                command.getEndDate(), command.getSignDate(), command.getAttachmentUrl(), command.getRemark());
        contractRepository.insert(contract);
        return ContractView.of(contract);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public ContractView renewContract(Long id, ContractRenewCommand command) {
        LaborContract contract = requireContract(id);
        contract.renew(command.getEndDate());
        contractRepository.update(contract);
        return ContractView.of(contract);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public ContractView terminateContract(Long id, ContractTerminateCommand command) {
        LaborContract contract = requireContract(id);
        contract.terminate(command.getTerminatedDate(), command.getTerminationReason());
        contractRepository.update(contract);
        return ContractView.of(contract);
    }

    /**
     * 查询合同，不存在按 404 处理。
     *
     * @param id 合同主键
     * @return 劳动合同
     */
    private LaborContract requireContract(Long id) {
        return contractRepository.findById(id)
                .orElseThrow(() -> ErpErrorCode.exception(ErpErrorCode.HR_CONTRACT_NOT_FOUND));
    }
}
