package com.bluewhale.erp.scm.application.view;

import lombok.Data;

import java.util.ArrayList;
import java.util.List;

/**
 * 批次追溯视图：批次信息 + 入库来源 + 出库去向。
 *
 * <p>反向追溯看 {@code inbound}（采购收货 / 生产完工入库），
 * 正向追溯看 {@code outbound}（销售发货 / 生产领料等出库流水）。</p>
 *
 * @author BlueWhale
 */
@Data
public class BatchTraceView {

    /** 批次信息 */
    private StockBatchView batch;

    /** 入库流水（批次来源） */
    private List<StockMovementView> inbound = new ArrayList<>();

    /** 出库流水（批次去向） */
    private List<StockMovementView> outbound = new ArrayList<>();
}
