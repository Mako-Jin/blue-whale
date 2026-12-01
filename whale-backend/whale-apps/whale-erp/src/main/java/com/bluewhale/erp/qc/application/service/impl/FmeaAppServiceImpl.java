package com.bluewhale.erp.qc.application.service.impl;

import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.erp.common.ErpErrorCode;
import com.bluewhale.erp.qc.application.command.FmeaSaveCommand;
import com.bluewhale.erp.qc.application.service.FmeaAppService;
import com.bluewhale.erp.qc.application.view.FmeaView;
import com.bluewhale.erp.qc.domain.model.Fmea;
import com.bluewhale.erp.qc.domain.model.QcQuery;
import com.bluewhale.erp.qc.domain.repository.FmeaRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;

/**
 * FMEA 应用服务实现。
 *
 * @author BlueWhale
 */
@Service
@RequiredArgsConstructor
public class FmeaAppServiceImpl implements FmeaAppService {

    private final FmeaRepository fmeaRepository;

    @Override
    public PageResult<FmeaView> pageFmea(QcQuery query) {
        List<FmeaView> records = fmeaRepository.page(query).stream().map(FmeaView::of).toList();
        return PageResult.of(records, fmeaRepository.count(query), query.getCurrent(), query.getSize());
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public FmeaView createFmea(FmeaSaveCommand command) {
        Fmea fmea = build(command, new Fmea());
        fmea.validateForCreate();
        fmea.setFmeaNo(fmeaRepository.nextFmeaNo(LocalDate.now()));
        fmeaRepository.insert(fmea);
        return FmeaView.of(fmea);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public FmeaView updateFmea(Long id, FmeaSaveCommand command) {
        Fmea existing = fmeaRepository.findById(id)
                .orElseThrow(() -> ErpErrorCode.exception(ErpErrorCode.FMEA_NOT_FOUND));
        String originalStatus = existing.getStatus();
        Fmea fmea = build(command, existing);
        fmea.validateForUpdate(originalStatus);
        fmeaRepository.update(fmea);
        return FmeaView.of(fmea);
    }

    /**
     * 将命令字段写入领域对象。
     *
     * @param command 保存命令
     * @param target 目标领域对象
     * @return 领域对象
     */
    private Fmea build(FmeaSaveCommand command, Fmea target) {
        target.setItemCode(command.getItemCode());
        target.setItemName(command.getItemName());
        target.setProcessName(command.getProcessName());
        target.setFailureMode(command.getFailureMode());
        target.setFailureEffect(command.getFailureEffect());
        target.setFailureCause(command.getFailureCause());
        target.setSeverity(command.getSeverity());
        target.setOccurrence(command.getOccurrence());
        target.setDetection(command.getDetection());
        target.setActionPlan(command.getActionPlan());
        target.setResponsible(command.getResponsible());
        target.setTargetDate(command.getTargetDate());
        target.setStatus(command.getStatus());
        target.setRemark(command.getRemark());
        return target;
    }
}
