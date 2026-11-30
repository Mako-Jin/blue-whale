package com.bluewhale.erp.scm.application.service;

import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.erp.scm.application.view.BatchTraceView;
import com.bluewhale.erp.scm.application.view.StockBatchView;
import com.bluewhale.erp.scm.domain.model.ScmQuery;

/**
 * 库存批次应用服务：批次分页与正反向追溯。
 *
 * @author BlueWhale
 */
public interface BatchAppService {

    /**
     * 分页查询批次登记（含批次可用数量）。
     *
     * @param query 查询条件
     * @return 批次分页
     */
    PageResult<StockBatchView> page(ScmQuery query);

    /**
     * 批次追溯：返回批次信息与全部入库/出库流水。
     *
     * @param id 批次主键
     * @return 追溯结果
     */
    BatchTraceView trace(Long id);
}
