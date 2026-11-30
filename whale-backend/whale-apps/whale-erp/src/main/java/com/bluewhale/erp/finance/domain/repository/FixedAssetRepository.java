package com.bluewhale.erp.finance.domain.repository;

import com.bluewhale.erp.finance.domain.model.AssetDepreciation;
import com.bluewhale.erp.finance.domain.model.FixedAsset;
import com.bluewhale.erp.finance.domain.model.FixedAssetQuery;

import java.util.List;
import java.util.Optional;

/**
 * 固定资产仓储。
 *
 * @author BlueWhale
 */
public interface FixedAssetRepository {

    /**
     * 分页查询资产。
     *
     * @param query 查询条件
     * @return 资产列表
     */
    List<FixedAsset> page(FixedAssetQuery query);

    /**
     * 统计资产数量。
     *
     * @param query 查询条件
     * @return 总条数
     */
    long count(FixedAssetQuery query);

    /**
     * 按主键查询。
     *
     * @param id 主键
     * @return 资产
     */
    Optional<FixedAsset> findById(Long id);

    /**
     * 按资产编号查询（租户内）。
     *
     * @param assetNo 资产编号
     * @return 资产
     */
    Optional<FixedAsset> findByNo(String assetNo);

    /**
     * 新增资产。
     *
     * @param asset 资产
     */
    void insert(FixedAsset asset);

    /**
     * 更新资产。
     *
     * @param asset 资产
     */
    void update(FixedAsset asset);

    /**
     * 查询全部使用中资产。
     *
     * @return 使用中资产
     */
    List<FixedAsset> listInUse();

    /**
     * 指定期间是否已存在折旧记录（租户内任一资产）。
     *
     * @param periodCode 期间编码
     * @return true 表示该期间已计提过
     */
    boolean existsDepreciation(String periodCode);

    /**
     * 新增折旧记录。
     *
     * @param depreciation 折旧记录
     */
    void insertDepreciation(AssetDepreciation depreciation);

    /**
     * 查询资产的折旧记录（期间倒序）。
     *
     * @param assetId 资产主键
     * @return 折旧记录
     */
    List<AssetDepreciation> listDepreciations(Long assetId);
}
