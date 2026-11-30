package com.bluewhale.erp.hr.application.service.impl;

import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.erp.common.ErpErrorCode;
import com.bluewhale.erp.hr.application.command.ShiftCreateCommand;
import com.bluewhale.erp.hr.application.command.ShiftStatusCommand;
import com.bluewhale.erp.hr.application.service.ShiftAppService;
import com.bluewhale.erp.hr.application.view.ShiftView;
import com.bluewhale.erp.hr.domain.model.HrQuery;
import com.bluewhale.erp.hr.domain.model.Shift;
import com.bluewhale.erp.hr.domain.repository.ShiftRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/**
 * 考勤班次应用服务实现。
 *
 * @author BlueWhale
 */
@Service
@RequiredArgsConstructor
public class ShiftAppServiceImpl implements ShiftAppService {

    private final ShiftRepository shiftRepository;

    @Override
    public PageResult<ShiftView> page(HrQuery query) {
        List<ShiftView> records = shiftRepository.page(query).stream()
                .map(ShiftView::of).toList();
        return PageResult.of(records, shiftRepository.count(query), query.getCurrent(), query.getSize());
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public ShiftView create(ShiftCreateCommand command) {
        String shiftCode = command.getShiftCode().trim();
        if (shiftRepository.findByCode(shiftCode).isPresent()) {
            throw ErpErrorCode.exception(ErpErrorCode.SHIFT_CODE_CONFLICT);
        }
        Shift shift = Shift.create(shiftCode, command.getName(), command.getStartTime(),
                command.getEndTime(), command.getWorkHours(), command.getRemark());
        shiftRepository.insert(shift);
        return ShiftView.of(shift);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public ShiftView changeStatus(Long id, ShiftStatusCommand command) {
        Shift shift = shiftRepository.findById(id)
                .orElseThrow(() -> ErpErrorCode.exception(ErpErrorCode.SHIFT_NOT_FOUND));
        shift.changeStatus(command.getStatus());
        shiftRepository.update(shift);
        return ShiftView.of(shift);
    }
}
