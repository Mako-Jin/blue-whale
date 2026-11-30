package com.bluewhale.erp.finance.domain.repository;

import com.bluewhale.erp.finance.domain.model.CostAllocationResult;
import com.bluewhale.erp.finance.domain.model.CostCollection;
import com.bluewhale.erp.finance.domain.model.CostCollectionQuery;

import java.util.List;
import java.util.Optional;

/**
 * 成本核算仓储。
 *
 * @author BlueWhale
 */
public interface CostRepository {

    /**
     * 分页查询成本归集。
     *
     * @param query 查询条件
     * @return 归集记录
     */
    List<CostCollection> pageCollections(CostCollectionQuery query);

    /**
     * 统计归集记录数量。
     *
     * @param query 查询条件
     * @return 总条数
     */
    long countCollections(CostCollectionQuery query);

    /**
     * 按期间 + 成本中心 + 成本类型查询归集记录。
     *
     * @param periodCode 期间
     * @param costCenter 成本中心
     * @param costType   成本类型
     * @return 归集记录
     */
    Optional<CostCollection> findCollection(String periodCode, String costCenter, String costType);

    /**
     * 新增归集记录。
     *
     * @param collection 归集记录
     */
    void insertCollection(CostCollection collection);

    /**
     * 更新归集记录。
     *
     * @param collection 归集记录
     */
    void updateCollection(CostCollection collection);

    /**
     * 查询期间内全部归集记录。
     *
     * @param periodCode 期间
     * @return 归集记录
     */
    List<CostCollection> listCollections(String periodCode);

    /**
     * 指定期间是否已生成分摊结果。
     *
     * @param periodCode 期间
     * @return true 表示已分摊
     */
    boolean existsAllocation(String periodCode);

    /**
     * 批量写入分摊结果。
     *
     * @param results 分摊结果
     */
    void insertAllocations(List<CostAllocationResult> results);

    /**
     * 查询期间分摊结果（产品编码升序）。
     *
     * @param periodCode 期间
     * @return 分摊结果
     */
    List<CostAllocationResult> listAllocations(String periodCode);
}
