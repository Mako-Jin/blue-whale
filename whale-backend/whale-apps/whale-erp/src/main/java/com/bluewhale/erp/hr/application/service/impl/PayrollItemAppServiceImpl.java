package com.bluewhale.erp.hr.application.service.impl;

import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.erp.common.ErpErrorCode;
import com.bluewhale.erp.hr.application.command.PayrollItemCreateCommand;
import com.bluewhale.erp.hr.application.command.PayrollItemStatusCommand;
import com.bluewhale.erp.hr.application.service.PayrollItemAppService;
import com.bluewhale.erp.hr.application.view.PayrollItemView;
import com.bluewhale.erp.hr.domain.model.HrQuery;
import com.bluewhale.erp.hr.domain.model.PayrollItem;
import com.bluewhale.erp.hr.domain.repository.PayrollItemRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Locale;

/**
 * 自定义薪资项应用服务实现。
 *
 * @author BlueWhale
 */
@Service
@RequiredArgsConstructor
public class PayrollItemAppServiceImpl implements PayrollItemAppService {

    private final PayrollItemRepository payrollItemRepository;

    @Override
    public PageResult<PayrollItemView> page(HrQuery query) {
        List<PayrollItemView> records = payrollItemRepository.page(query).stream()
                .map(PayrollItemView::of).toList();
        return PageResult.of(records, payrollItemRepository.count(query), query.getCurrent(), query.getSize());
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public PayrollItemView create(PayrollItemCreateCommand command) {
        String itemCode = command.getItemCode().trim().toUpperCase(Locale.ROOT);
        if (payrollItemRepository.findByCode(itemCode).isPresent()) {
            throw ErpErrorCode.exception(ErpErrorCode.PAYROLL_ITEM_CONFLICT);
        }
        PayrollItem item = PayrollItem.create(itemCode, command.getItemName(), command.getItemType(),
                command.getAmount(), command.getRemark());
        payrollItemRepository.insert(item);
        return PayrollItemView.of(item);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public PayrollItemView changeStatus(Long id, PayrollItemStatusCommand command) {
        PayrollItem item = payrollItemRepository.findById(id)
                .orElseThrow(() -> ErpErrorCode.exception(ErpErrorCode.PAYROLL_ITEM_NOT_FOUND));
        item.changeStatus(command.getStatus());
        payrollItemRepository.update(item);
        return PayrollItemView.of(item);
    }
}
