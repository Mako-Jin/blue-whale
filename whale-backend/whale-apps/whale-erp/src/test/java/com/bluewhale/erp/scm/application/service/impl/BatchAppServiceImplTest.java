package com.bluewhale.erp.scm.application.service.impl;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.erp.common.ErpErrorCode;
import com.bluewhale.erp.scm.application.view.BatchTraceView;
import com.bluewhale.erp.scm.application.view.StockBatchView;
import com.bluewhale.erp.scm.domain.model.ScmQuery;
import com.bluewhale.erp.scm.domain.model.ScmStatus;
import com.bluewhale.erp.scm.domain.model.StockBatch;
import com.bluewhale.erp.scm.domain.model.StockMovement;
import com.bluewhale.erp.scm.domain.repository.StockRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/**
 * {@link BatchAppServiceImpl} 单元测试。
 *
 * @author BlueWhale
 */
class BatchAppServiceImplTest {

    private final StockRepository stockRepository = mock(StockRepository.class);

    private final BatchAppServiceImpl service = new BatchAppServiceImpl(stockRepository);

    @Test
    @DisplayName("批次分页：同物料多批次分别返回可用数量")
    void shouldPageBatchesWithQuantity() {
        when(stockRepository.pageBatches(any())).thenReturn(List.of(batch(1L, "B1"), batch(2L, "B2")));
        when(stockRepository.countBatches(any())).thenReturn(2L);
        when(stockRepository.batchQuantity(3L, null, "B1")).thenReturn(new BigDecimal("30"));
        when(stockRepository.batchQuantity(3L, null, "B2")).thenReturn(new BigDecimal("10"));

        var page = service.page(new ScmQuery());

        assertEquals(2, page.getRecords().size());
        assertEquals(2L, page.getTotal());
        assertEquals(new BigDecimal("30"), page.getRecords().get(0).getQuantity());
        assertEquals("B2", page.getRecords().get(1).getBatchNo());
    }

    @Test
    @DisplayName("批次追溯：入库来源与出库去向分列返回")
    void shouldTraceInboundAndOutbound() {
        when(stockRepository.findBatchById(1L)).thenReturn(Optional.of(batch(1L, "B1")));
        when(stockRepository.batchQuantity(3L, null, "B1")).thenReturn(new BigDecimal("5"));
        when(stockRepository.listMovementsByBatch(3L, "B1")).thenReturn(List.of(
                movement(ScmStatus.IN, ScmStatus.SOURCE_GOODS_RECEIPT, "GR-001", "采购订单 PO-001"),
                movement(ScmStatus.OUT, ScmStatus.SOURCE_SHIPMENT, "SH-001", "销售发货 SH-001")));

        BatchTraceView view = service.trace(1L);

        assertEquals("B1", view.getBatch().getBatchNo());
        assertEquals(1, view.getInbound().size());
        assertEquals(1, view.getOutbound().size());
        assertEquals("采购订单 PO-001", view.getInbound().get(0).getRemark());
        assertEquals(ScmStatus.SOURCE_SHIPMENT, view.getOutbound().get(0).getSourceType());
    }

    @Test
    @DisplayName("批次不属于当前租户：按不存在处理")
    void shouldRejectTraceWhenBatchMissing() {
        when(stockRepository.findBatchById(9L)).thenReturn(Optional.empty());

        BizException exception = assertThrows(BizException.class, () -> service.trace(9L));

        assertEquals(ErpErrorCode.BATCH_NOT_FOUND, exception.getCode());
    }

    /**
     * 构造批次。
     *
     * @param id      主键
     * @param batchNo 批次号
     * @return 批次
     */
    private StockBatch batch(Long id, String batchNo) {
        StockBatch batch = new StockBatch();
        batch.setId(id);
        batch.setBatchNo(batchNo);
        batch.setItemId(3L);
        batch.setItemCode("ERP-001");
        batch.setItemName("物料A");
        batch.setProductionDate(LocalDate.of(2026, 11, 1));
        return batch;
    }

    /**
     * 构造流水。
     *
     * @param direction  方向
     * @param sourceType 来源类型
     * @param docNo      单据号
     * @param remark     备注
     * @return 流水
     */
    private StockMovement movement(String direction, String sourceType, String docNo, String remark) {
        StockMovement movement = new StockMovement();
        movement.setDocNo(docNo);
        movement.setSourceType(sourceType);
        movement.setSourceId(docNo);
        movement.setItemId(3L);
        movement.setBatchNo("B1");
        movement.setDirection(direction);
        movement.setQuantity(new BigDecimal("5"));
        movement.setOccurredAt(LocalDateTime.of(2026, 11, 30, 10, 0));
        movement.setRemark(remark);
        return movement;
    }
}
