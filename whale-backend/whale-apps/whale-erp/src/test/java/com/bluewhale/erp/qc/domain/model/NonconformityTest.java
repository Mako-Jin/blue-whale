package com.bluewhale.erp.qc.domain.model;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.erp.common.ErpErrorCode;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * {@link Nonconformity} 不合格品单不变量单元测试。
 *
 * @author BlueWhale
 */
class NonconformityTest {

    @Test
    @DisplayName("缺陷描述为空时拒绝建单")
    void shouldRejectMissingDefect() {
        Nonconformity ncr = ncr();
        ncr.setDefectDesc(null);

        BizException exception = assertThrows(BizException.class, ncr::validateForCreate);

        assertEquals(ErpErrorCode.QC_INVALID, exception.getCode());
    }

    @Test
    @DisplayName("处置方式非法时拒绝处置")
    void shouldRejectInvalidDisposition() {
        Nonconformity ncr = ncr();

        BizException exception = assertThrows(BizException.class,
                () -> ncr.dispose("UNKNOWN", LocalDate.of(2026, 11, 4), BigDecimal.ZERO, null, null));

        assertEquals(ErpErrorCode.NCR_DISPOSITION_REQUIRED, exception.getCode());
    }

    @Test
    @DisplayName("处置待处置单后状态为 DISPOSED 并记录成本类型")
    void shouldDispose() {
        Nonconformity ncr = ncr();

        ncr.dispose(QcStatus.DISPOSITION_REWORK, LocalDate.of(2026, 11, 4), new BigDecimal("120"), "返工完成", null);

        assertEquals(QcStatus.NCR_DISPOSED, ncr.getStatus());
        assertEquals(QcStatus.COST_REWORK, ncr.costType());
        assertTrue(ncr.costRequired());
        assertEquals(LocalDate.of(2026, 11, 4), ncr.getDisposeDate());
    }

    @Test
    @DisplayName("处置时记录 8D 原因分析与 CAPA 并去空格")
    void shouldRecordAnalysis() {
        Nonconformity ncr = ncr();

        ncr.dispose(QcStatus.DISPOSITION_REWORK, LocalDate.of(2026, 11, 4), BigDecimal.ZERO, null,
                new Nonconformity.Analysis(" 刀具磨损 ", " 机加工车间 ",
                        " 更换刀具并首检 ", " 刀具寿命台账预警 "));

        assertEquals("刀具磨损", ncr.getRootCause());
        assertEquals("机加工车间", ncr.getResponsibility());
        assertEquals("更换刀具并首检", ncr.getCorrectiveAction());
        assertEquals("刀具寿命台账预警", ncr.getPreventiveAction());
    }

    @Test
    @DisplayName("根本原因超长时拒绝处置")
    void shouldRejectOversizeRootCause() {
        Nonconformity ncr = ncr();

        BizException exception = assertThrows(BizException.class,
                () -> ncr.dispose(QcStatus.DISPOSITION_REWORK, LocalDate.of(2026, 11, 4), BigDecimal.ZERO, null,
                        new Nonconformity.Analysis("原".repeat(501), null, null, null)));

        assertEquals(ErpErrorCode.QC_INVALID, exception.getCode());
    }

    @Test
    @DisplayName("报废处置归集报废质量成本")
    void shouldMapScrapCostType() {
        Nonconformity ncr = ncr();

        ncr.dispose(QcStatus.DISPOSITION_SCRAP, LocalDate.of(2026, 11, 4), BigDecimal.ZERO, null, null);

        assertEquals(QcStatus.COST_SCRAP, ncr.costType());
        assertFalse(ncr.costRequired());
    }

    @Test
    @DisplayName("未处置不可关闭")
    void shouldRejectCloseBeforeDispose() {
        Nonconformity ncr = ncr();

        BizException exception = assertThrows(BizException.class,
                () -> ncr.close(LocalDate.of(2026, 11, 5), null));

        assertEquals(ErpErrorCode.QC_STATE_CONFLICT, exception.getCode());
    }

    @Test
    @DisplayName("未填写根本原因与纠正措施时拒绝关闭")
    void shouldRejectCloseWithoutAnalysis() {
        Nonconformity ncr = ncr();
        ncr.dispose(QcStatus.DISPOSITION_RETURN, LocalDate.of(2026, 11, 4), BigDecimal.ZERO, null, null);

        BizException exception = assertThrows(BizException.class,
                () -> ncr.close(LocalDate.of(2026, 11, 5), null));

        assertEquals(ErpErrorCode.QC_INVALID, exception.getCode());
        assertEquals(QcStatus.NCR_DISPOSED, ncr.getStatus());
    }

    @Test
    @DisplayName("完成原因分析后可关闭且不可重复处置")
    void shouldCloseAfterDispose() {
        Nonconformity ncr = ncr();
        ncr.dispose(QcStatus.DISPOSITION_RETURN, LocalDate.of(2026, 11, 4), BigDecimal.ZERO, null,
                new Nonconformity.Analysis("来料尺寸超差", "供应商", "退货并索赔", "供应商加严检验"));

        ncr.close(LocalDate.of(2026, 11, 5), "已退货");

        assertEquals(QcStatus.NCR_CLOSED, ncr.getStatus());
        assertEquals(LocalDate.of(2026, 11, 5), ncr.getCloseDate());
        BizException exception = assertThrows(BizException.class,
                () -> ncr.dispose(QcStatus.DISPOSITION_SCRAP, LocalDate.of(2026, 11, 6), BigDecimal.ZERO, null, null));
        assertEquals(ErpErrorCode.QC_STATE_CONFLICT, exception.getCode());
    }

    @Test
    @DisplayName("未处置不可提交关闭审批")
    void shouldRejectCloseRequestBeforeDispose() {
        Nonconformity ncr = ncr();

        BizException exception = assertThrows(BizException.class,
                () -> ncr.requestClose("张三", "申请关闭", LocalDateTime.of(2026, 11, 5, 9, 0)));

        assertEquals(ErpErrorCode.QC_STATE_CONFLICT, exception.getCode());
    }

    @Test
    @DisplayName("提交关闭审批后进入待审批")
    void shouldRequestCloseApproval() {
        Nonconformity ncr = disposedNcr();

        ncr.requestClose(" 张三 ", "申请关闭", LocalDateTime.of(2026, 11, 5, 9, 0));

        assertEquals(QcStatus.NCR_CLOSE_PENDING, ncr.getStatus());
        assertEquals(QcStatus.APPROVAL_PENDING, ncr.getCloseApprovalStatus());
        assertEquals("张三", ncr.getCloseRequestBy());
    }

    @Test
    @DisplayName("审批通过后关闭并记录审批信息")
    void shouldApproveClose() {
        Nonconformity ncr = disposedNcr();
        ncr.requestClose("张三", null, LocalDateTime.of(2026, 11, 5, 9, 0));

        ncr.approveClose("李四", "同意关闭", LocalDateTime.of(2026, 11, 5, 14, 0),
                LocalDate.of(2026, 11, 5));

        assertEquals(QcStatus.NCR_CLOSED, ncr.getStatus());
        assertEquals(QcStatus.APPROVAL_APPROVED, ncr.getCloseApprovalStatus());
        assertEquals("李四", ncr.getCloseApprovalBy());
        assertEquals(LocalDate.of(2026, 11, 5), ncr.getCloseDate());
    }

    @Test
    @DisplayName("审批驳回后回到已处置")
    void shouldRejectClose() {
        Nonconformity ncr = disposedNcr();
        ncr.requestClose("张三", null, LocalDateTime.of(2026, 11, 5, 9, 0));

        ncr.rejectClose("李四", "措施不充分", LocalDateTime.of(2026, 11, 5, 14, 0));

        assertEquals(QcStatus.NCR_DISPOSED, ncr.getStatus());
        assertEquals(QcStatus.APPROVAL_REJECTED, ncr.getCloseApprovalStatus());
        assertEquals("措施不充分", ncr.getCloseApprovalRemark());
    }

    /**
     * 构造已处置且完成原因分析的不合格品单。
     *
     * @return 不合格品单
     */
    private Nonconformity disposedNcr() {
        Nonconformity ncr = ncr();
        ncr.dispose(QcStatus.DISPOSITION_REWORK, LocalDate.of(2026, 11, 4), BigDecimal.ZERO, null,
                new Nonconformity.Analysis("刀具磨损", "机加工车间", "更换刀具", "刀具寿命预警"));
        return ncr;
    }

    /**
     * 构造待处置不合格品单。
     *
     * @return 不合格品单
     */
    private Nonconformity ncr() {
        Nonconformity ncr = new Nonconformity();
        ncr.setNcrNo("NCR-202611-0001");
        ncr.setSourceType(QcStatus.SOURCE_INSPECTION);
        ncr.setSourceNo("QC-20261104-0001");
        ncr.setItemName("螺栓");
        ncr.setQuantity(new BigDecimal("2"));
        ncr.setDefectDesc("尺寸超差");
        ncr.setStatus(QcStatus.NCR_OPEN);
        ncr.setCostAmount(BigDecimal.ZERO);
        ncr.validateForCreate();
        return ncr;
    }
}
