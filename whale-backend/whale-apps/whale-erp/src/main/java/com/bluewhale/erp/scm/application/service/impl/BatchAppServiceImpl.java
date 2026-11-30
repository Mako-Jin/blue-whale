package com.bluewhale.erp.scm.application.service.impl;

import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.erp.common.ErpErrorCode;
import com.bluewhale.erp.scm.application.service.BatchAppService;
import com.bluewhale.erp.scm.application.view.BatchTraceView;
import com.bluewhale.erp.scm.application.view.StockBatchView;
import com.bluewhale.erp.scm.application.view.StockMovementView;
import com.bluewhale.erp.scm.domain.model.ScmQuery;
import com.bluewhale.erp.scm.domain.model.ScmStatus;
import com.bluewhale.erp.scm.domain.model.StockBatch;
import com.bluewhale.erp.scm.domain.model.StockMovement;
import com.bluewhale.erp.scm.domain.repository.StockRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.List;

/**
 * 库存批次应用服务实现。
 *
 * <p>批次可用数量由流水实时汇总（入库减出库），不额外维护批次余额表；
 * 库存余额仍按「物料 + 仓库」计价，批次只作为追溯维度。</p>
 *
 * @author BlueWhale
 */
@Service
@RequiredArgsConstructor
public class BatchAppServiceImpl implements BatchAppService {

    private final StockRepository stockRepository;

    @Override
    public PageResult<StockBatchView> page(ScmQuery query) {
        List<StockBatchView> records = stockRepository.pageBatches(query).stream()
                .map(batch -> StockBatchView.of(batch, quantityOf(batch)))
                .toList();
        return PageResult.of(records, stockRepository.countBatches(query), query.getCurrent(), query.getSize());
    }

    @Override
    public BatchTraceView trace(Long id) {
        StockBatch batch = stockRepository.findBatchById(id)
                .orElseThrow(() -> ErpErrorCode.exception(ErpErrorCode.BATCH_NOT_FOUND));
        BatchTraceView view = new BatchTraceView();
        view.setBatch(StockBatchView.of(batch, quantityOf(batch)));
        for (StockMovement movement : stockRepository.listMovementsByBatch(batch.getItemId(), batch.getBatchNo())) {
            if (ScmStatus.IN.equals(movement.getDirection())) {
                view.getInbound().add(StockMovementView.of(movement));
            } else {
                view.getOutbound().add(StockMovementView.of(movement));
            }
        }
        return view;
    }

    /**
     * 批次跨仓库可用数量。
     *
     * @param batch 批次
     * @return 可用数量
     */
    private BigDecimal quantityOf(StockBatch batch) {
        return stockRepository.batchQuantity(batch.getItemId(), null, batch.getBatchNo());
    }
}
