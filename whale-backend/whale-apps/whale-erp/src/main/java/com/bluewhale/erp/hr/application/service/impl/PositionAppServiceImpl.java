package com.bluewhale.erp.hr.application.service.impl;

import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.erp.common.ErpErrorCode;
import com.bluewhale.erp.hr.application.command.PositionCreateCommand;
import com.bluewhale.erp.hr.application.command.PositionStatusCommand;
import com.bluewhale.erp.hr.application.command.PositionUpdateCommand;
import com.bluewhale.erp.hr.application.service.PositionAppService;
import com.bluewhale.erp.hr.application.view.PositionView;
import com.bluewhale.erp.hr.domain.model.HrQuery;
import com.bluewhale.erp.hr.domain.model.Position;
import com.bluewhale.erp.hr.domain.repository.HrOrgRepository;
import com.bluewhale.erp.hr.domain.repository.PositionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.util.Locale;

/**
 * 岗位职级应用服务实现。
 *
 * <p>岗位编码统一转大写后查重；所属组织非空时校验组织存在，组织可空以支持集团级通用岗位。</p>
 *
 * @author BlueWhale
 */
@Service
@RequiredArgsConstructor
public class PositionAppServiceImpl implements PositionAppService {

    private final PositionRepository positionRepository;

    private final HrOrgRepository orgRepository;

    @Override
    public PageResult<PositionView> page(HrQuery query) {
        return PageResult.of(positionRepository.page(query).stream().map(PositionView::of).toList(),
                positionRepository.count(query), query.getCurrent(), query.getSize());
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public PositionView create(PositionCreateCommand command) {
        String positionCode = command.getPositionCode().trim().toUpperCase(Locale.ROOT);
        requireOrg(command.getOrgCode());
        if (positionRepository.findByCode(positionCode).isPresent()) {
            throw ErpErrorCode.exception(ErpErrorCode.POSITION_CONFLICT);
        }
        Position position = Position.create(positionCode, command.getPositionName(), command.getJobLevel(),
                command.getJobFamily(), command.getOrgCode(), command.getRemark());
        positionRepository.insert(position);
        return PositionView.of(position);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public PositionView update(Long id, PositionUpdateCommand command) {
        Position position = positionRepository.findById(id)
                .orElseThrow(() -> ErpErrorCode.exception(ErpErrorCode.POSITION_NOT_FOUND));
        requireOrg(command.getOrgCode());
        position.adjust(command.getPositionName(), command.getJobLevel(), command.getJobFamily(),
                command.getOrgCode(), command.getRemark());
        positionRepository.update(position);
        return PositionView.of(position);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public PositionView changeStatus(Long id, PositionStatusCommand command) {
        Position position = positionRepository.findById(id)
                .orElseThrow(() -> ErpErrorCode.exception(ErpErrorCode.POSITION_NOT_FOUND));
        position.changeStatus(command.getStatus());
        positionRepository.update(position);
        return PositionView.of(position);
    }

    /**
     * 组织非空时校验其存在。
     *
     * @param orgCode 组织编码，可空
     */
    private void requireOrg(String orgCode) {
        if (StringUtils.hasText(orgCode)) {
            orgRepository.findByCode(orgCode.trim())
                    .orElseThrow(() -> ErpErrorCode.exception(ErpErrorCode.ORG_NOT_FOUND));
        }
    }
}
