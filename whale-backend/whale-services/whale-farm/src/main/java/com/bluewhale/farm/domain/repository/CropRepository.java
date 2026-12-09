package com.bluewhale.farm.domain.repository;

import com.bluewhale.farm.domain.model.Crop;

import java.util.List;
import java.util.Optional;

/**
 * 作物目录仓储端口（平台级共享，不按租户隔离）。
 *
 * @author BlueWhale
 */
public interface CropRepository {

    /**
     * 查询全部作物（含停用）。
     *
     * @return 按排序号升序的作物列表
     */
    List<Crop> listAll();

    /**
     * 查询已启用作物。
     *
     * @return 已启用作物列表
     */
    List<Crop> listEnabled();

    /**
     * 按编码查询作物。
     *
     * @param cropCode 作物编码
     * @return 作物
     */
    Optional<Crop> findByCode(String cropCode);

    /**
     * 按主键查询作物。
     *
     * @param id 主键
     * @return 作物
     */
    Optional<Crop> findById(Long id);

    /**
     * 新增作物并回填主键。
     *
     * @param crop 作物
     */
    void insert(Crop crop);

    /**
     * 更新作物。
     *
     * @param crop 作物
     */
    void update(Crop crop);

    /**
     * 逻辑删除作物。
     *
     * @param id 主键
     */
    void deleteById(Long id);
}
