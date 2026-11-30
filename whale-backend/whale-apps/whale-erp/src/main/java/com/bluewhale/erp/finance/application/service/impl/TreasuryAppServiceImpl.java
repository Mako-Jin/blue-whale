package com.bluewhale.erp.finance.application.service.impl;

import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.erp.common.ErpErrorCode;
import com.bluewhale.erp.finance.application.command.BankAccountSaveCommand;
import com.bluewhale.erp.finance.application.command.FundPlanSaveCommand;
import com.bluewhale.erp.finance.application.service.TreasuryAppService;
import com.bluewhale.erp.finance.application.view.BankAccountView;
import com.bluewhale.erp.finance.application.view.CashFlowItemView;
import com.bluewhale.erp.finance.application.view.CashFlowView;
import com.bluewhale.erp.finance.application.view.FundPlanView;
import com.bluewhale.erp.finance.domain.model.BankAccount;
import com.bluewhale.erp.finance.domain.model.BankAccountQuery;
import com.bluewhale.erp.finance.domain.model.FinanceStatus;
import com.bluewhale.erp.finance.domain.model.FundPlan;
import com.bluewhale.erp.finance.domain.model.FundPlanQuery;
import com.bluewhale.erp.finance.domain.model.Payable;
import com.bluewhale.erp.finance.domain.model.Receivable;
import com.bluewhale.erp.finance.domain.repository.BankAccountRepository;
import com.bluewhale.erp.finance.domain.repository.FundPlanRepository;
import com.bluewhale.erp.finance.domain.repository.PayableRepository;
import com.bluewhale.erp.finance.domain.repository.ReceivableRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import java.util.Optional;

/**
 * 资金管理应用服务实现。
 *
 * <p>资金计划按「期间 + 银行账户 + 方向 + 类别」幂等写入；现金流预测为只读汇总，
 * 计划部分取期内资金计划，应收/应付部分取未结台账按到期日落入期间未结金额。</p>
 *
 * @author BlueWhale
 */
@Service
@RequiredArgsConstructor
public class TreasuryAppServiceImpl implements TreasuryAppService {

    private final BankAccountRepository bankAccountRepository;

    private final FundPlanRepository fundPlanRepository;

    private final ReceivableRepository receivableRepository;

    private final PayableRepository payableRepository;

    @Override
    public PageResult<BankAccountView> pageBankAccounts(BankAccountQuery query) {
        List<BankAccountView> records = bankAccountRepository.page(query).stream()
                .map(BankAccountView::of)
                .toList();
        return PageResult.of(records, bankAccountRepository.count(query), query.getCurrent(), query.getSize());
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public BankAccountView saveBankAccount(BankAccountSaveCommand command) {
        BankAccount account = BankAccount.create(command.getAccountNo(), command.getAccountName(),
                command.getBankName(), command.getAccountNumber(), command.getCurrency(), command.getRemark());
        if (bankAccountRepository.findByAccountNo(account.getAccountNo()).isPresent()) {
            throw ErpErrorCode.exception(ErpErrorCode.BANK_ACCOUNT_CODE_CONFLICT);
        }
        bankAccountRepository.insert(account);
        return BankAccountView.of(account);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public BankAccountView changeBankAccountStatus(Long id, String status) {
        BankAccount account = bankAccountRepository.findById(id)
                .orElseThrow(() -> ErpErrorCode.exception(ErpErrorCode.BANK_ACCOUNT_NOT_FOUND));
        account.changeStatus(status);
        bankAccountRepository.update(account);
        return BankAccountView.of(account);
    }

    @Override
    public PageResult<FundPlanView> pageFundPlans(FundPlanQuery query) {
        List<FundPlanView> records = fundPlanRepository.page(query).stream()
                .map(FundPlanView::of)
                .toList();
        return PageResult.of(records, fundPlanRepository.count(query), query.getCurrent(), query.getSize());
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public FundPlanView saveFundPlan(FundPlanSaveCommand command) {
        BankAccount account = bankAccountRepository.findById(command.getAccountId())
                .orElseThrow(() -> ErpErrorCode.exception(ErpErrorCode.BANK_ACCOUNT_NOT_FOUND));
        if (!FinanceStatus.BANK_ACCOUNT_ENABLED.equals(account.getStatus())) {
            throw ErpErrorCode.exception(ErpErrorCode.FUND_INVALID, "银行账户已停用，不能编制资金计划");
        }
        FundPlan plan = FundPlan.create(command.getPeriodCode(), account.getId(), account.getAccountNo(),
                account.getAccountName(), command.getDirection(), command.getCategory(),
                command.getPlanAmount(), command.getRemark());
        Optional<FundPlan> existing = fundPlanRepository.find(plan.getPeriodCode(), plan.getAccountId(),
                plan.getDirection(), plan.getCategory());
        if (existing.isPresent()) {
            FundPlan target = existing.get();
            target.update(plan.getAccountNo(), plan.getAccountName(), plan.getPlanAmount(), plan.getRemark());
            fundPlanRepository.update(target);
            return FundPlanView.of(target);
        }
        fundPlanRepository.insert(plan);
        return FundPlanView.of(plan);
    }

    @Override
    public CashFlowView cashFlow(String periodCode) {
        String period = FundPlan.normalizePeriod(periodCode);
        YearMonth month = FundPlan.parseMonth(period);
        LocalDate start = month.atDay(1);
        LocalDate end = month.atEndOfMonth();

        List<FundPlan> plans = fundPlanRepository.listByPeriod(period);
        BigDecimal planInflow = sumDirection(plans, FinanceStatus.FUND_DIRECTION_IN);
        BigDecimal planOutflow = sumDirection(plans, FinanceStatus.FUND_DIRECTION_OUT);

        List<Receivable> receivables = receivableRepository.listOutstanding().stream()
                .filter(receivable -> inPeriod(receivable.getDueDate(), start, end))
                .toList();
        List<Payable> payables = payableRepository.listOutstanding().stream()
                .filter(payable -> inPeriod(payable.getDueDate(), start, end))
                .toList();
        BigDecimal receivableDue = receivables.stream()
                .map(Receivable::remaining)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal payableDue = payables.stream()
                .map(Payable::remaining)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        CashFlowView view = new CashFlowView();
        view.setPeriodCode(period);
        view.setPlanInflow(planInflow);
        view.setPlanOutflow(planOutflow);
        view.setPlanNet(planInflow.subtract(planOutflow));
        view.setReceivableDue(receivableDue);
        view.setPayableDue(payableDue);
        view.setTotalInflow(planInflow.add(receivableDue));
        view.setTotalOutflow(planOutflow.add(payableDue));
        view.setNetCashFlow(view.getTotalInflow().subtract(view.getTotalOutflow()));
        view.setPlans(plans.stream().map(FundPlanView::of).toList());
        view.setReceivables(receivables.stream()
                .map(receivable -> CashFlowItemView.of(receivable.getDocNo(), receivable.getCustomerName(),
                        receivable.getDueDate(), receivable.remaining()))
                .toList());
        view.setPayables(payables.stream()
                .map(payable -> CashFlowItemView.of(payable.getDocNo(), payable.getSupplierName(),
                        payable.getDueDate(), payable.remaining()))
                .toList());
        return view;
    }

    /**
     * 汇总指定方向的计划金额。
     *
     * @param plans     资金计划
     * @param direction 方向
     * @return 合计金额
     */
    private BigDecimal sumDirection(List<FundPlan> plans, String direction) {
        return plans.stream()
                .filter(plan -> direction.equals(plan.getDirection()))
                .map(FundPlan::getPlanAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    /**
     * 判断到期日是否落在期间内。
     *
     * @param dueDate 到期日
     * @param start   期间开始日
     * @param end     期间结束日
     * @return 是否落入期间
     */
    private boolean inPeriod(LocalDate dueDate, LocalDate start, LocalDate end) {
        return dueDate != null && !dueDate.isBefore(start) && !dueDate.isAfter(end);
    }
}
