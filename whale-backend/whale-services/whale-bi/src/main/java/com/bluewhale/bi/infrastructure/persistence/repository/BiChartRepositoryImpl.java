package com.bluewhale.bi.infrastructure.persistence.repository;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.bluewhale.bi.domain.model.BiChart;
import com.bluewhale.bi.domain.repository.BiChartRepository;
import com.bluewhale.bi.infrastructure.persistence.mapper.BiChartMapper;
import com.bluewhale.bi.infrastructure.persistence.po.BiChartPo;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;
import org.springframework.util.StringUtils;

import java.util.List;
import java.util.Optional;

/**
 * 图表仓储实现（MyBatis-Plus，租户级隔离）。
 *
 * @author BlueWhale
 */
@Repository
@RequiredArgsConstructor
public class BiChartRepositoryImpl implements BiChartRepository {

    private final BiChartMapper chartMapper;

    @Override
    public List<BiChart> page(String keyword, Long datasetId, int current, int size) {
        Page<BiChartPo> page = chartMapper.selectPage(new Page<>(current, size), wrapper(keyword, datasetId));
        return page.getRecords().stream().map(this::toDomain).toList();
    }

    @Override
    public long count(String keyword, Long datasetId) {
        Long total = chartMapper.selectCount(wrapper(keyword, datasetId));
        return total == null ? 0L : total;
    }

    @Override
    public Optional<BiChart> findById(Long id) {
        return Optional.ofNullable(chartMapper.selectById(id)).map(this::toDomain);
    }

    @Override
    public Optional<BiChart> findByCode(String code) {
        return Optional.ofNullable(chartMapper.selectOne(new LambdaQueryWrapper<BiChartPo>()
                .eq(BiChartPo::getChartCode, code))).map(this::toDomain);
    }

    @Override
    public boolean existsByDatasetId(Long datasetId) {
        Long total = chartMapper.selectCount(new LambdaQueryWrapper<BiChartPo>()
                .eq(BiChartPo::getDatasetId, datasetId));
        return total != null && total > 0;
    }

    @Override
    public void insert(BiChart chart) {
        BiChartPo po = new BiChartPo();
        fill(po, chart);
        chartMapper.insert(po);
        chart.setId(po.getId());
        chart.setCreateTime(po.getCreateTime());
        chart.setUpdateTime(po.getUpdateTime());
    }

    @Override
    public void update(BiChart chart) {
        BiChartPo po = new BiChartPo();
        po.setId(chart.getId());
        fill(po, chart);
        chartMapper.updateById(po);
    }

    @Override
    public void deleteById(Long id) {
        chartMapper.deleteById(id);
    }

    /**
     * 构造列表查询条件。
     *
     * @param keyword 关键字（编码或名称，可空）
     * @param datasetId 数据集过滤（可空）
     * @return 查询条件
     */
    private LambdaQueryWrapper<BiChartPo> wrapper(String keyword, Long datasetId) {
        LambdaQueryWrapper<BiChartPo> wrapper = new LambdaQueryWrapper<>();
        if (datasetId != null) {
            wrapper.eq(BiChartPo::getDatasetId, datasetId);
        }
        if (StringUtils.hasText(keyword)) {
            String like = keyword.trim();
            wrapper.and(inner -> inner.like(BiChartPo::getChartCode, like)
                    .or().like(BiChartPo::getChartName, like));
        }
        wrapper.orderByDesc(BiChartPo::getId);
        return wrapper;
    }

    /**
     * 实体转领域对象。
     *
     * @param po 实体
     * @return 图表
     */
    private BiChart toDomain(BiChartPo po) {
        BiChart chart = new BiChart();
        chart.setId(po.getId());
        chart.setDatasetId(po.getDatasetId());
        chart.setCode(po.getChartCode());
        chart.setName(po.getChartName());
        chart.setChartType(po.getChartType());
        chart.setSlotJson(po.getSlotJson());
        chart.setStyleJson(po.getStyleJson());
        chart.setFilterJson(po.getFilterJson());
        chart.setTopN(po.getTopN());
        chart.setStatus(po.getStatus() == null ? 1 : po.getStatus());
        chart.setDescription(po.getDescription());
        chart.setCreateTime(po.getCreateTime());
        chart.setUpdateTime(po.getUpdateTime());
        return chart;
    }

    /**
     * 领域对象写入实体。
     *
     * @param po 实体
     * @param chart 图表
     */
    private void fill(BiChartPo po, BiChart chart) {
        po.setDatasetId(chart.getDatasetId());
        po.setChartCode(chart.getCode());
        po.setChartName(chart.getName());
        po.setChartType(chart.getChartType());
        po.setSlotJson(chart.getSlotJson());
        po.setStyleJson(chart.getStyleJson());
        po.setFilterJson(chart.getFilterJson());
        po.setTopN(chart.getTopN());
        po.setStatus(chart.getStatus());
        po.setDescription(chart.getDescription());
    }
}
