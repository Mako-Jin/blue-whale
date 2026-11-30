package com.bluewhale.erp.finance.application.service.impl;

import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.erp.finance.application.command.BudgetSaveCommand;
import com.bluewhale.erp.finance.application.service.BudgetAppService;
import com.bluewhale.erp.finance.application.view.BudgetExecutionView;
import com.bluewhale.erp.finance.application.view.BudgetView;
import com.bluewhale.erp.finance.domain.model.Budget;
import com.bluewhale.erp.finance.domain.model.BudgetQuery;
import com.bluewhale.erp.finance.domain.model.VoucherLine;
import com.bluewhale.erp.finance.domain.repository.BudgetRepository;
import com.bluewhale.erp.finance.domain.repository.VoucherRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * 预算应用服务实现。
 *
 * <p>编制按「期间 + 科目 + 部门」幂等写入；执行对比读取已记账（含已红冲）凭证分录，
 * 按科目汇总借方净额（借 − 贷），只做只读对比，不生成凭证、不做预算占用。</p>
 *
 * @author BlueWhale
 */
@Service
@RequiredArgsConstructor
public class BudgetAppServiceImpl implements BudgetAppService {

    private final BudgetRepository budgetRepository;

    private final VoucherRepository voucherRepository;

    @Override
    public PageResult<BudgetView> page(BudgetQuery query) {
        List<BudgetView> records = budgetRepository.page(query).stream()
                .map(BudgetView::of)
                .toList();
        return PageResult.of(records, budgetRepository.count(query), query.getCurrent(), query.getSize());
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public BudgetView save(BudgetSaveCommand command) {
        Budget budget = Budget.create(command.getPeriodCode(), command.getAccountCode(),
                command.getAccountName(), command.getDepartment(), command.getBudgetAmount(),
                command.getRemark());
        Optional<Budget> existing = budgetRepository.find(budget.getPeriodCode(), budget.getAccountCode(),
                budget.getDepartment());
        if (existing.isPresent()) {
            Budget target = existing.get();
            target.update(budget.getAccountName(), budget.getBudgetAmount(), budget.getRemark());
            budgetRepository.update(target);
            return BudgetView.of(target);
        }
        budgetRepository.insert(budget);
        return BudgetView.of(budget);
    }

    @Override
    public List<BudgetExecutionView> execution(String periodCode) {
        String period = Budget.normalizePeriod(periodCode);
        Map<String, BigDecimal> actuals = new HashMap<>();
        for (VoucherLine line : voucherRepository.listPostedLines(null, period, period)) {
            if (line.getAccountCode() == null) {
                continue;
            }
            actuals.merge(line.getAccountCode(), line.debit().subtract(line.credit()), BigDecimal::add);
        }
        return budgetRepository.listByPeriod(period).stream()
                .map(budget -> BudgetExecutionView.of(budget, actuals.get(budget.getAccountCode())))
                .toList();
    }
}
