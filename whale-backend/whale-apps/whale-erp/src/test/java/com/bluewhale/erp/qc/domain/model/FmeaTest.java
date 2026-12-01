package com.bluewhale.erp.qc.domain.model;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.erp.common.ErpErrorCode;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

/**
 * {@link Fmea} 领域校验单元测试。
 *
 * @author BlueWhale
 */
class FmeaTest {

    @Test
    @DisplayName("新建计算 RPN 并置为待改进")
    void shouldCalculateRpnOnCreate() {
        Fmea fmea = fmea(4, 5, 6);

        fmea.validateForCreate();

        assertEquals(120, fmea.getRpn());
        assertEquals(QcStatus.FMEA_OPEN, fmea.getStatus());
    }

    @Test
    @DisplayName("评分越界拒绝")
    void shouldRejectScoreOutOfRange() {
        Fmea zero = fmea(0, 5, 6);
        Fmea tooLarge = fmea(4, 5, 11);

        assertEquals(ErpErrorCode.QC_INVALID,
                assertThrows(BizException.class, zero::validateForCreate).getCode());
        assertEquals(ErpErrorCode.QC_INVALID,
                assertThrows(BizException.class, tooLarge::validateForCreate).getCode());
    }

    @Test
    @DisplayName("失效模式为空拒绝")
    void shouldRejectMissingFailureMode() {
        Fmea fmea = fmea(4, 5, 6);
        fmea.setFailureMode("  ");

        BizException exception = assertThrows(BizException.class, fmea::validateForCreate);

        assertEquals(ErpErrorCode.QC_INVALID, exception.getCode());
    }

    @Test
    @DisplayName("关闭前必须填写改进措施")
    void shouldRequireActionPlanBeforeClose() {
        Fmea fmea = fmea(4, 5, 6);
        fmea.setStatus(QcStatus.FMEA_CLOSED);

        BizException exception = assertThrows(BizException.class,
                () -> fmea.validateForUpdate(QcStatus.FMEA_IN_PROGRESS));

        assertEquals(ErpErrorCode.QC_INVALID, exception.getCode());
    }

    @Test
    @DisplayName("已关闭条目不可重新打开")
    void shouldRejectReopenClosedFmea() {
        Fmea fmea = fmea(4, 5, 6);
        fmea.setActionPlan("加严来料检验");
        fmea.setStatus(QcStatus.FMEA_OPEN);

        BizException exception = assertThrows(BizException.class,
                () -> fmea.validateForUpdate(QcStatus.FMEA_CLOSED));

        assertEquals(ErpErrorCode.QC_STATE_CONFLICT, exception.getCode());
    }

    @Test
    @DisplayName("改进中条目可关闭")
    void shouldCloseInProgressFmea() {
        Fmea fmea = fmea(4, 5, 6);
        fmea.setActionPlan("增加防错工装");
        fmea.setStatus(QcStatus.FMEA_CLOSED);

        fmea.validateForUpdate(QcStatus.FMEA_IN_PROGRESS);

        assertEquals(120, fmea.getRpn());
        assertEquals(QcStatus.FMEA_CLOSED, fmea.getStatus());
    }

    /**
     * 构造合法 FMEA 条目。
     *
     * @param severity 严重度
     * @param occurrence 频度
     * @param detection 探测度
     * @return 条目
     */
    private Fmea fmea(int severity, int occurrence, int detection) {
        Fmea fmea = new Fmea();
        fmea.setItemCode("ITEM-001");
        fmea.setItemName("法兰盘");
        fmea.setProcessName("钻孔");
        fmea.setFailureMode("孔径超差");
        fmea.setFailureEffect("装配干涉");
        fmea.setFailureCause("钻头磨损");
        fmea.setSeverity(severity);
        fmea.setOccurrence(occurrence);
        fmea.setDetection(detection);
        return fmea;
    }
}
