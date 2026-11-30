package com.bluewhale.erp.finance.application.service;

import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.erp.finance.application.command.CostAllocationCommand;
import com.bluewhale.erp.finance.application.command.CostCollectionSaveCommand;
import com.bluewhale.erp.finance.application.view.CostAllocationView;
import com.bluewhale.erp.finance.application.view.CostCollectionView;
import com.bluewhale.erp.finance.domain.model.CostCollectionQuery;

import java.util.List;

/**
 * 成本核算应用服务：归集录入、分摊运行与结果查询。
 *
 * @author BlueWhale
 */
public interface CostAppService {

    /**
     * 成本归集分页。
     *
     * @param query 查询条件
     * @return 归集分页
     */
    PageResult<CostCollectionView> collectionPage(CostCollectionQuery query);

    /**
     * 归集录入（同期间 + 成本中心 + 成本类型已存在时更新金额）。
     *
     * @param command 录入命令
     * @return 归集视图
     */
    CostCollectionView saveCollection(CostCollectionSaveCommand command);

    /**
     * 查询期间分摊结果。
     *
     * @param periodCode 期间 yyyyMM
     * @return 分摊结果
     */
    List<CostAllocationView> allocations(String periodCode);

    /**
     * 运行成本分摊（同期间只允许一次）。
     *
     * @param command 分摊命令
     * @return 分摊结果
     */
    List<CostAllocationView> runAllocation(CostAllocationCommand command);
}
