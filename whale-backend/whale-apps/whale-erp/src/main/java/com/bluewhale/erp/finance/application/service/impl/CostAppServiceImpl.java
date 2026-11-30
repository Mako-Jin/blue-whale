package com.bluewhale.erp.finance.application.service.impl;

import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.erp.common.ErpErrorCode;
import com.bluewhale.erp.finance.application.command.CostAllocationCommand;
import com.bluewhale.erp.finance.application.command.CostCollectionSaveCommand;
import com.bluewhale.erp.finance.application.service.CostAppService;
import com.bluewhale.erp.finance.application.view.CostAllocationView;
import com.bluewhale.erp.finance.application.view.CostCollectionView;
import com.bluewhale.erp.finance.domain.model.CostAllocationCalculator;
import com.bluewhale.erp.finance.domain.model.CostAllocationLine;
import com.bluewhale.erp.finance.domain.model.CostAllocationResult;
import com.bluewhale.erp.finance.domain.model.CostCollection;
import com.bluewhale.erp.finance.domain.model.CostCollectionQuery;
import com.bluewhale.erp.finance.domain.repository.CostRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

/**
 * 成本核算应用服务实现。
 *
 * <p>归集按「期间 + 成本中心 + 成本类型」幂等写入；分摊按完工数量占比计算，
 * 同一期间只允许运行一次，避免结果被覆盖。</p>
 *
 * @author BlueWhale
 */
@Service
@RequiredArgsConstructor
public class CostAppServiceImpl implements CostAppService {

    private final CostRepository costRepository;

    @Override
    public PageResult<CostCollectionView> collectionPage(CostCollectionQuery query) {
        List<CostCollectionView> records = costRepository.pageCollections(query).stream()
                .map(CostCollectionView::of)
                .toList();
        return PageResult.of(records, costRepository.countCollections(query),
                query.getCurrent(), query.getSize());
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public CostCollectionView saveCollection(CostCollectionSaveCommand command) {
        CostCollection collection = CostCollection.create(command.getPeriodCode(), command.getCostCenter(),
                command.getCostType(), command.getAmount(), command.getRemark());
        Optional<CostCollection> existing = costRepository.findCollection(collection.getPeriodCode(),
                collection.getCostCenter(), collection.getCostType());
        if (existing.isPresent()) {
            CostCollection target = existing.get();
            target.update(collection.getAmount(), collection.getRemark());
            costRepository.updateCollection(target);
            return CostCollectionView.of(target);
        }
        costRepository.insertCollection(collection);
        return CostCollectionView.of(collection);
    }

    @Override
    public List<CostAllocationView> allocations(String periodCode) {
        String period = CostCollection.normalizePeriod(periodCode);
        return costRepository.listAllocations(period).stream()
                .map(CostAllocationView::of)
                .toList();
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public List<CostAllocationView> runAllocation(CostAllocationCommand command) {
        String period = CostCollection.normalizePeriod(command.getPeriodCode());
        if (costRepository.existsAllocation(period)) {
            throw ErpErrorCode.exception(ErpErrorCode.COST_PERIOD_ALREADY_ALLOCATED);
        }
        List<CostCollection> collections = costRepository.listCollections(period);
        if (collections.isEmpty()) {
            throw ErpErrorCode.exception(ErpErrorCode.COST_NOT_FOUND);
        }
        List<CostAllocationLine> lines = command.getLines().stream()
                .map(line -> CostAllocationLine.of(line.getProductItemId(), line.getProductCode(),
                        line.getProductName(), line.getQuantity(), line.getStandardUnitCost()))
                .toList();
        List<CostAllocationResult> results = CostAllocationCalculator.calculate(period, collections, lines);
        costRepository.insertAllocations(results);
        return results.stream().map(CostAllocationView::of).toList();
    }
}
