package com.bluewhale.erp.qc.application.service.impl;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.erp.common.ErpErrorCode;
import com.bluewhale.erp.qc.application.command.FmeaSaveCommand;
import com.bluewhale.erp.qc.application.view.FmeaView;
import com.bluewhale.erp.qc.domain.model.Fmea;
import com.bluewhale.erp.qc.domain.model.QcStatus;
import com.bluewhale.erp.qc.domain.repository.FmeaRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * {@link FmeaAppServiceImpl} 单元测试。
 *
 * @author BlueWhale
 */
class FmeaAppServiceImplTest {

    private final FmeaRepository fmeaRepository = mock(FmeaRepository.class);

    private final FmeaAppServiceImpl service = new FmeaAppServiceImpl(fmeaRepository);

    @Test
    @DisplayName("新增生成编号并写入 RPN 与风险等级")
    void shouldCreateFmeaWithNumberAndRpn() {
        when(fmeaRepository.nextFmeaNo(any())).thenReturn("FMEA-202612-0001");

        FmeaView view = service.createFmea(command(10, 10, 10));

        assertEquals("FMEA-202612-0001", view.getFmeaNo());
        assertEquals(1000, view.getRpn());
        assertEquals(QcStatus.RISK_HIGH, view.getRiskLevel());
        assertEquals(QcStatus.FMEA_OPEN, view.getStatus());
        verify(fmeaRepository).insert(any(Fmea.class));
    }

    @Test
    @DisplayName("编辑不存在的条目拒绝")
    void shouldRejectMissingFmea() {
        when(fmeaRepository.findById(99L)).thenReturn(Optional.empty());

        BizException exception = assertThrows(BizException.class,
                () -> service.updateFmea(99L, command(4, 5, 6)));

        assertEquals(ErpErrorCode.FMEA_NOT_FOUND, exception.getCode());
        verify(fmeaRepository, never()).update(any(Fmea.class));
    }

    @Test
    @DisplayName("已关闭条目不可重新打开")
    void shouldRejectReopenClosedFmea() {
        Fmea existing = existingFmea(QcStatus.FMEA_CLOSED);
        when(fmeaRepository.findById(1L)).thenReturn(Optional.of(existing));
        FmeaSaveCommand command = command(4, 5, 6);
        command.setStatus(QcStatus.FMEA_IN_PROGRESS);
        command.setActionPlan("已改进");

        BizException exception = assertThrows(BizException.class,
                () -> service.updateFmea(1L, command));

        assertEquals(ErpErrorCode.QC_STATE_CONFLICT, exception.getCode());
    }

    @Test
    @DisplayName("编辑重算 RPN 并保存")
    void shouldRecomputeRpnOnUpdate() {
        Fmea existing = existingFmea(QcStatus.FMEA_OPEN);
        when(fmeaRepository.findById(1L)).thenReturn(Optional.of(existing));

        FmeaView view = service.updateFmea(1L, command(5, 5, 5));

        assertEquals(125, view.getRpn());
        verify(fmeaRepository).update(existing);
    }

    /**
     * 构造保存命令。
     *
     * @param severity 严重度
     * @param occurrence 频度
     * @param detection 探测度
     * @return 命令
     */
    private FmeaSaveCommand command(int severity, int occurrence, int detection) {
        FmeaSaveCommand command = new FmeaSaveCommand();
        command.setItemCode("ITEM-001");
        command.setProcessName("钻孔");
        command.setFailureMode("孔径超差");
        command.setSeverity(severity);
        command.setOccurrence(occurrence);
        command.setDetection(detection);
        return command;
    }

    /**
     * 构造已存在条目。
     *
     * @param status 状态
     * @return 条目
     */
    private Fmea existingFmea(String status) {
        Fmea fmea = new Fmea();
        fmea.setId(1L);
        fmea.setFmeaNo("FMEA-202612-0001");
        fmea.setItemCode("ITEM-001");
        fmea.setProcessName("钻孔");
        fmea.setFailureMode("孔径超差");
        fmea.setSeverity(4);
        fmea.setOccurrence(5);
        fmea.setDetection(6);
        fmea.setRpn(120);
        fmea.setStatus(status);
        return fmea;
    }
}
