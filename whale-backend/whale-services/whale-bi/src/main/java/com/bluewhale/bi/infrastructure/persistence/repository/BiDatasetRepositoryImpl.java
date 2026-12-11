package com.bluewhale.bi.infrastructure.persistence.repository;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.bluewhale.bi.domain.model.BiDataset;
import com.bluewhale.bi.domain.repository.BiDatasetRepository;
import com.bluewhale.bi.infrastructure.persistence.mapper.BiDatasetMapper;
import com.bluewhale.bi.infrastructure.persistence.po.BiDatasetPo;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;
import org.springframework.util.StringUtils;

import java.util.List;
import java.util.Optional;
import java.util.Set;

/**
 * 数据集仓储实现（MyBatis-Plus，租户级隔离）。
 *
 * @author BlueWhale
 */
@Repository
@RequiredArgsConstructor
public class BiDatasetRepositoryImpl implements BiDatasetRepository {

    private final BiDatasetMapper datasetMapper;

    @Override
    public List<BiDataset> page(String keyword, Long datasourceId, int current, int size) {
        Page<BiDatasetPo> page = datasetMapper.selectPage(new Page<>(current, size),
                wrapper(keyword, datasourceId));
        return page.getRecords().stream().map(this::toDomain).toList();
    }

    @Override
    public long count(String keyword, Long datasourceId) {
        Long total = datasetMapper.selectCount(wrapper(keyword, datasourceId));
        return total == null ? 0L : total;
    }

    @Override
    public long countAll() {
        Long total = datasetMapper.selectCount(null);
        return total == null ? 0L : total;
    }

    @Override
    public Optional<BiDataset> findById(Long id) {
        return Optional.ofNullable(datasetMapper.selectById(id)).map(this::toDomain);
    }

    @Override
    public List<BiDataset> listByIds(Set<Long> ids) {
        if (ids == null || ids.isEmpty()) {
            return List.of();
        }
        return datasetMapper.selectByIds(ids).stream().map(this::toDomain).toList();
    }

    @Override
    public Optional<BiDataset> findByCode(String code) {
        return Optional.ofNullable(datasetMapper.selectOne(new LambdaQueryWrapper<BiDatasetPo>()
                .eq(BiDatasetPo::getDatasetCode, code))).map(this::toDomain);
    }

    @Override
    public boolean existsByDatasourceId(Long datasourceId) {
        Long total = datasetMapper.selectCount(new LambdaQueryWrapper<BiDatasetPo>()
                .eq(BiDatasetPo::getDatasourceId, datasourceId));
        return total != null && total > 0;
    }

    @Override
    public void insert(BiDataset dataset) {
        BiDatasetPo po = new BiDatasetPo();
        fill(po, dataset);
        datasetMapper.insert(po);
        dataset.setId(po.getId());
        dataset.setCreateTime(po.getCreateTime());
        dataset.setUpdateTime(po.getUpdateTime());
    }

    @Override
    public void update(BiDataset dataset) {
        BiDatasetPo po = new BiDatasetPo();
        po.setId(dataset.getId());
        fill(po, dataset);
        datasetMapper.updateById(po);
    }

    @Override
    public void deleteById(Long id) {
        datasetMapper.deleteById(id);
    }

    /**
     * 构造列表查询条件。
     *
     * @param keyword 关键字（编码或名称，可空）
     * @param datasourceId 数据源过滤（可空）
     * @return 查询条件
     */
    private LambdaQueryWrapper<BiDatasetPo> wrapper(String keyword, Long datasourceId) {
        LambdaQueryWrapper<BiDatasetPo> wrapper = new LambdaQueryWrapper<>();
        if (datasourceId != null) {
            wrapper.eq(BiDatasetPo::getDatasourceId, datasourceId);
        }
        if (StringUtils.hasText(keyword)) {
            String like = keyword.trim();
            wrapper.and(inner -> inner.like(BiDatasetPo::getDatasetCode, like)
                    .or().like(BiDatasetPo::getDatasetName, like));
        }
        wrapper.orderByDesc(BiDatasetPo::getId);
        return wrapper;
    }

    /**
     * 实体转领域对象。
     *
     * @param po 实体
     * @return 数据集
     */
    private BiDataset toDomain(BiDatasetPo po) {
        BiDataset dataset = new BiDataset();
        dataset.setId(po.getId());
        dataset.setDatasourceId(po.getDatasourceId());
        dataset.setCode(po.getDatasetCode());
        dataset.setName(po.getDatasetName());
        dataset.setSourceMode(po.getSourceMode());
        dataset.setExtractTable(po.getExtractTable());
        dataset.setSqlText(po.getSqlText());
        dataset.setParamJson(po.getParamJson());
        dataset.setTenantColumn(po.getTenantColumn());
        dataset.setScopeType(po.getScopeType());
        dataset.setScopeColumn(po.getScopeColumn());
        dataset.setStatus(po.getStatus() == null ? 1 : po.getStatus());
        dataset.setDescription(po.getDescription());
        dataset.setCreateTime(po.getCreateTime());
        dataset.setUpdateTime(po.getUpdateTime());
        return dataset;
    }

    /**
     * 领域对象写入实体。
     *
     * @param po 实体
     * @param dataset 数据集
     */
    private void fill(BiDatasetPo po, BiDataset dataset) {
        po.setDatasourceId(dataset.getDatasourceId());
        po.setDatasetCode(dataset.getCode());
        po.setDatasetName(dataset.getName());
        po.setSourceMode(dataset.getSourceMode());
        po.setExtractTable(dataset.getExtractTable());
        po.setSqlText(dataset.getSqlText());
        po.setParamJson(dataset.getParamJson());
        po.setTenantColumn(dataset.getTenantColumn());
        po.setScopeType(dataset.getScopeType());
        po.setScopeColumn(dataset.getScopeColumn());
        po.setStatus(dataset.getStatus());
        po.setDescription(dataset.getDescription());
    }
}
