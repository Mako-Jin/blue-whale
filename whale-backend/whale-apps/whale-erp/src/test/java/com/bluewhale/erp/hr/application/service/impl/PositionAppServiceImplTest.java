package com.bluewhale.erp.hr.application.service.impl;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.erp.common.ErpErrorCode;
import com.bluewhale.erp.hr.application.command.PositionCreateCommand;
import com.bluewhale.erp.hr.application.command.PositionStatusCommand;
import com.bluewhale.erp.hr.application.command.PositionUpdateCommand;
import com.bluewhale.erp.hr.application.view.PositionView;
import com.bluewhale.erp.hr.domain.model.HrQuery;
import com.bluewhale.erp.hr.domain.model.HrStatus;
import com.bluewhale.erp.hr.domain.model.OrgUnit;
import com.bluewhale.erp.hr.domain.model.Position;
import com.bluewhale.erp.hr.domain.repository.HrOrgRepository;
import com.bluewhale.erp.hr.domain.repository.PositionRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * {@link PositionAppServiceImpl} 单元测试。
 *
 * @author BlueWhale
 */
class PositionAppServiceImplTest {

    private final PositionRepository positionRepository = mock(PositionRepository.class);

    private final HrOrgRepository orgRepository = mock(HrOrgRepository.class);

    private final PositionAppServiceImpl service = new PositionAppServiceImpl(positionRepository, orgRepository);

    @Test
    @DisplayName("建档岗位：编码转大写查重、组织存在、默认启用")
    void shouldCreate() {
        when(orgRepository.findByCode("HR")).thenReturn(Optional.of(org("HR")));
        when(positionRepository.findByCode("ENG_01")).thenReturn(Optional.empty());

        PositionView view = service.create(createCommand("eng_01", "HR"));

        assertEquals("ENG_01", view.getPositionCode());
        assertEquals("后端工程师", view.getPositionName());
        assertEquals("P5", view.getJobLevel());
        assertEquals("TECH", view.getJobFamily());
        assertEquals("HR", view.getOrgCode());
        assertEquals(HrStatus.POSITION_ENABLED, view.getStatus());
        verify(positionRepository).insert(any(Position.class));
    }

    @Test
    @DisplayName("所属组织可空，空组织不校验组织")
    void shouldCreateWithoutOrg() {
        when(positionRepository.findByCode("ENG_01")).thenReturn(Optional.empty());

        PositionView view = service.create(createCommand("ENG_01", null));

        assertEquals(null, view.getOrgCode());
        verify(orgRepository, never()).findByCode(any());
        verify(positionRepository).insert(any(Position.class));
    }

    @Test
    @DisplayName("组织不存在拒绝建档")
    void shouldRejectMissingOrg() {
        when(orgRepository.findByCode("NONE")).thenReturn(Optional.empty());

        assertEquals(ErpErrorCode.ORG_NOT_FOUND, assertThrows(BizException.class,
                () -> service.create(createCommand("ENG_01", "NONE"))).getCode());
        verify(positionRepository, never()).insert(any());
    }

    @Test
    @DisplayName("岗位编码重复拒绝建档")
    void shouldRejectDuplicateCode() {
        when(orgRepository.findByCode("HR")).thenReturn(Optional.of(org("HR")));
        when(positionRepository.findByCode("ENG_01"))
                .thenReturn(Optional.of(Position.create("ENG_01", "后端工程师", "P5", "TECH", "HR", null)));

        BizException exception = assertThrows(BizException.class,
                () -> service.create(createCommand("ENG_01", "HR")));

        assertEquals(ErpErrorCode.POSITION_CONFLICT, exception.getCode());
        verify(positionRepository, never()).insert(any());
    }

    @Test
    @DisplayName("调整岗位名称、职级、序列、组织与备注")
    void shouldUpdate() {
        Position position = Position.create("ENG_01", "后端工程师", "P5", "TECH", "HR", null);
        position.setId(1L);
        when(positionRepository.findById(1L)).thenReturn(Optional.of(position));
        when(orgRepository.findByCode("OPS")).thenReturn(Optional.of(org("OPS")));

        PositionUpdateCommand command = new PositionUpdateCommand();
        command.setPositionName("高级后端工程师");
        command.setJobLevel("P6");
        command.setJobFamily("ARCH");
        command.setOrgCode("OPS");
        command.setRemark("晋升");
        PositionView view = service.update(1L, command);

        assertEquals("ENG_01", view.getPositionCode());
        assertEquals("高级后端工程师", view.getPositionName());
        assertEquals("P6", view.getJobLevel());
        assertEquals("ARCH", view.getJobFamily());
        assertEquals("OPS", view.getOrgCode());
        assertEquals("晋升", view.getRemark());
        verify(positionRepository).update(position);
    }

    @Test
    @DisplayName("岗位不存在按 404 处理")
    void shouldRejectMissingPosition() {
        when(positionRepository.findById(1L)).thenReturn(Optional.empty());

        PositionUpdateCommand command = new PositionUpdateCommand();
        command.setPositionName("高级后端工程师");
        command.setJobLevel("P6");
        assertEquals(ErpErrorCode.POSITION_NOT_FOUND, assertThrows(BizException.class,
                () -> service.update(1L, command)).getCode());

        PositionStatusCommand statusCommand = new PositionStatusCommand();
        statusCommand.setStatus(HrStatus.POSITION_DISABLED);
        assertEquals(ErpErrorCode.POSITION_NOT_FOUND, assertThrows(BizException.class,
                () -> service.changeStatus(1L, statusCommand)).getCode());
    }

    @Test
    @DisplayName("调整时组织不存在拒绝，未更新")
    void shouldRejectInvalidOrgOnUpdate() {
        Position position = Position.create("ENG_01", "后端工程师", "P5", null, null, null);
        position.setId(1L);
        when(positionRepository.findById(1L)).thenReturn(Optional.of(position));
        when(orgRepository.findByCode("NONE")).thenReturn(Optional.empty());

        PositionUpdateCommand command = new PositionUpdateCommand();
        command.setPositionName("高级后端工程师");
        command.setJobLevel("P6");
        command.setOrgCode("NONE");
        assertEquals(ErpErrorCode.ORG_NOT_FOUND, assertThrows(BizException.class,
                () -> service.update(1L, command)).getCode());
        verify(positionRepository, never()).update(any());
    }

    @Test
    @DisplayName("切换岗位启停状态")
    void shouldChangeStatus() {
        Position position = Position.create("ENG_01", "后端工程师", "P5", null, null, null);
        position.setId(1L);
        when(positionRepository.findById(1L)).thenReturn(Optional.of(position));

        PositionStatusCommand command = new PositionStatusCommand();
        command.setStatus(HrStatus.POSITION_DISABLED);
        PositionView view = service.changeStatus(1L, command);

        assertEquals(HrStatus.POSITION_DISABLED, view.getStatus());
        verify(positionRepository).update(position);
    }

    @Test
    @DisplayName("分页返回岗位主数据")
    void shouldPage() {
        HrQuery query = new HrQuery();
        when(positionRepository.page(query)).thenReturn(List.of(
                Position.create("ENG_01", "后端工程师", "P5", "TECH", "HR", null),
                Position.create("FIN_01", "会计", "P4", "FIN", "FIN", null)));
        when(positionRepository.count(query)).thenReturn(2L);

        PageResult<PositionView> page = service.page(query);

        assertEquals(2, page.getRecords().size());
        assertEquals(2L, page.getTotal());
        assertEquals("ENG_01", page.getRecords().get(0).getPositionCode());
        assertEquals("FIN_01", page.getRecords().get(1).getPositionCode());
    }

    /**
     * 构造组织。
     *
     * @param code 组织编码
     * @return 组织
     */
    private static OrgUnit org(String code) {
        OrgUnit org = new OrgUnit();
        org.setCode(code);
        org.setName(code + "部门");
        org.setStatus(HrStatus.ORG_ENABLED);
        return org;
    }

    /**
     * 构造建档命令。
     *
     * @param positionCode 岗位编码
     * @param orgCode      组织编码
     * @return 命令
     */
    private static PositionCreateCommand createCommand(String positionCode, String orgCode) {
        PositionCreateCommand command = new PositionCreateCommand();
        command.setPositionCode(positionCode);
        command.setPositionName("后端工程师");
        command.setJobLevel("P5");
        command.setJobFamily("TECH");
        command.setOrgCode(orgCode);
        return command;
    }
}
