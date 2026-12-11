package com.bluewhale.bi.infrastructure.persistence.repository;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.bluewhale.bi.domain.exception.BiErrorCode;
import com.bluewhale.bi.domain.model.BiPreAggregate;
import com.bluewhale.bi.domain.model.PreAggregateMeasure;
import com.bluewhale.bi.domain.repository.BiPreAggregateRepository;
import com.bluewhale.bi.infrastructure.persistence.mapper.BiPreAggregateMapper;
import com.bluewhale.bi.infrastructure.persistence.po.BiPreAggregatePo;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;
import org.springframework.util.StringUtils;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

/**
 * 预聚合定义仓储实现（MyBatis-Plus，租户级隔离）。
 *
 * <p>维度与度量以 JSON 文本落库：它们是纯配置，不参与查询条件，落 JSON 比拆两张子表更省事；
 * 解析失败视为配置损坏，直接报错而不是静默返回空维度（否则会退化成「整表一个汇总行」）。</p>
 *
 * @author BlueWhale
 */
@Repository
@RequiredArgsConstructor
public class BiPreAggregateRepositoryImpl implements BiPreAggregateRepository {

    /** 定时刷新方式 */
    private static final String REFRESH_CRON = "CRON";

    private final BiPreAggregateMapper mapper;

    /** 配置 JSON 编解码（与图表服务一致：自带实例，不依赖容器里的 ObjectMapper） */
    private final ObjectMapper objectMapper = new ObjectMapper();

    @Override
    public List<BiPreAggregate> page(Long datasetId, Integer status, int current, int size) {
        Page<BiPreAggregatePo> page = mapper.selectPage(new Page<>(current, size),
                wrapper(datasetId, status));
        return page.getRecords().stream().map(this::toDomain).toList();
    }

    @Override
    public long count(Long datasetId, Integer status) {
        Long total = mapper.selectCount(wrapper(datasetId, status));
        return total == null ? 0L : total;
    }

    @Override
    public Optional<BiPreAggregate> findById(Long id) {
        return Optional.ofNullable(mapper.selectById(id)).map(this::toDomain);
    }

    @Override
    public Optional<BiPreAggregate> findByCode(String code) {
        if (!StringUtils.hasText(code)) {
            return Optional.empty();
        }
        return Optional.ofNullable(mapper.selectOne(new LambdaQueryWrapper<BiPreAggregatePo>()
                .eq(BiPreAggregatePo::getAggCode, code))).map(this::toDomain);
    }

    @Override
    public List<BiPreAggregate> listByDatasetId(Long datasetId) {
        return mapper.selectList(new LambdaQueryWrapper<BiPreAggregatePo>()
                        .eq(BiPreAggregatePo::getDatasetId, datasetId)
                        .orderByDesc(BiPreAggregatePo::getId))
                .stream().map(this::toDomain).toList();
    }

    @Override
    public List<BiPreAggregate> listSchedulable() {
        return mapper.selectList(new LambdaQueryWrapper<BiPreAggregatePo>()
                        .eq(BiPreAggregatePo::getStatus, 1)
                        .eq(BiPreAggregatePo::getRefreshMode, REFRESH_CRON)
                        .isNotNull(BiPreAggregatePo::getCron)
                        .orderByAsc(BiPreAggregatePo::getId))
                .stream().map(this::toDomain).toList();
    }

    @Override
    public void insert(BiPreAggregate aggregate) {
        BiPreAggregatePo po = new BiPreAggregatePo();
        fill(po, aggregate);
        mapper.insert(po);
        aggregate.setId(po.getId());
        aggregate.setCreateTime(po.getCreateTime());
        aggregate.setUpdateTime(po.getUpdateTime());
    }

    @Override
    public void update(BiPreAggregate aggregate) {
        BiPreAggregatePo po = new BiPreAggregatePo();
        po.setId(aggregate.getId());
        fill(po, aggregate);
        mapper.updateById(po);
    }

    @Override
    public void deleteById(Long id) {
        mapper.deletePhysically(id);
    }

    @Override
    public boolean claimSchedule(Long id, LocalDateTime expected, LocalDateTime next) {
        LambdaUpdateWrapper<BiPreAggregatePo> wrapper = new LambdaUpdateWrapper<>();
        wrapper.set(BiPreAggregatePo::getLastScheduleAt, next).eq(BiPreAggregatePo::getId, id);
        if (expected == null) {
            wrapper.isNull(BiPreAggregatePo::getLastScheduleAt);
        } else {
            wrapper.eq(BiPreAggregatePo::getLastScheduleAt, expected);
        }
        return mapper.update(null, wrapper) > 0;
    }

    /**
     * 构造列表查询条件。
     *
     * @param datasetId 数据集过滤（可空）
     * @param status 状态过滤（可空）
     * @return 查询条件
     */
    private LambdaQueryWrapper<BiPreAggregatePo> wrapper(Long datasetId, Integer status) {
        LambdaQueryWrapper<BiPreAggregatePo> wrapper = new LambdaQueryWrapper<>();
        if (datasetId != null) {
            wrapper.eq(BiPreAggregatePo::getDatasetId, datasetId);
        }
        if (status != null) {
            wrapper.eq(BiPreAggregatePo::getStatus, status);
        }
        wrapper.orderByDesc(BiPreAggregatePo::getId);
        return wrapper;
    }

    /**
     * 实体转领域对象。
     *
     * @param po 实体
     * @return 定义
     */
    private BiPreAggregate toDomain(BiPreAggregatePo po) {
        BiPreAggregate aggregate = new BiPreAggregate();
        aggregate.setId(po.getId());
        aggregate.setTenantId(po.getTenantId());
        aggregate.setDatasetId(po.getDatasetId());
        aggregate.setCode(po.getAggCode());
        aggregate.setName(po.getAggName());
        aggregate.setAggTable(po.getAggTable());
        aggregate.setDimensions(readDimensions(po.getDimensionJson()));
        aggregate.setMeasures(readMeasures(po.getMeasureJson()));
        aggregate.setRefreshMode(po.getRefreshMode());
        aggregate.setCron(po.getCron());
        aggregate.setStatus(po.getStatus() == null ? 0 : po.getStatus());
        aggregate.setLastStatus(po.getLastStatus());
        aggregate.setLastRows(po.getLastRows() == null ? 0L : po.getLastRows());
        aggregate.setLastCostMs(po.getLastCostMs() == null ? 0L : po.getLastCostMs());
        aggregate.setLastError(po.getLastError());
        aggregate.setLastRefreshAt(po.getLastRefreshAt());
        aggregate.setLastScheduleAt(po.getLastScheduleAt());
        aggregate.setDescription(po.getDescription());
        aggregate.setCreateTime(po.getCreateTime());
        aggregate.setUpdateTime(po.getUpdateTime());
        return aggregate;
    }

    /**
     * 领域对象写入实体。
     *
     * @param po 实体
     * @param aggregate 定义
     */
    private void fill(BiPreAggregatePo po, BiPreAggregate aggregate) {
        po.setTenantId(aggregate.getTenantId());
        po.setDatasetId(aggregate.getDatasetId());
        po.setAggCode(aggregate.getCode());
        po.setAggName(aggregate.getName());
        po.setAggTable(aggregate.getAggTable());
        po.setDimensionJson(writeJson(aggregate.getDimensions()));
        po.setMeasureJson(writeJson(aggregate.getMeasures()));
        po.setRefreshMode(aggregate.getRefreshMode());
        po.setCron(aggregate.getCron());
        po.setStatus(aggregate.getStatus());
        po.setLastStatus(aggregate.getLastStatus());
        po.setLastRows(aggregate.getLastRows());
        po.setLastCostMs(aggregate.getLastCostMs());
        po.setLastError(aggregate.getLastError());
        po.setLastRefreshAt(aggregate.getLastRefreshAt());
        po.setLastScheduleAt(aggregate.getLastScheduleAt());
        po.setDescription(aggregate.getDescription());
    }

    /**
     * 解析维度 JSON。
     *
     * @param json JSON 文本
     * @return 维度列表
     */
    private List<String> readDimensions(String json) {
        if (!StringUtils.hasText(json)) {
            return new java.util.ArrayList<>();
        }
        try {
            List<String> dimensions = objectMapper.readValue(json, new TypeReference<List<String>>() {
            });
            return dimensions == null ? new java.util.ArrayList<>() : dimensions;
        } catch (Exception exception) {
            throw BiErrorCode.exception(BiErrorCode.PRE_AGGREGATE_DIMENSION_INVALID,
                    "维度配置解析失败：" + exception.getMessage());
        }
    }

    /**
     * 解析度量 JSON。
     *
     * @param json JSON 文本
     * @return 度量列表
     */
    private List<PreAggregateMeasure> readMeasures(String json) {
        if (!StringUtils.hasText(json)) {
            return new java.util.ArrayList<>();
        }
        try {
            List<PreAggregateMeasure> measures = objectMapper.readValue(json,
                    new TypeReference<List<PreAggregateMeasure>>() {
                    });
            return measures == null ? new java.util.ArrayList<>() : measures;
        } catch (Exception exception) {
            throw BiErrorCode.exception(BiErrorCode.PRE_AGGREGATE_MEASURE_INVALID,
                    "度量配置解析失败：" + exception.getMessage());
        }
    }

    /**
     * 序列化配置为 JSON。
     *
     * @param value 配置对象
     * @return JSON 文本
     */
    private String writeJson(Object value) {
        try {
            return objectMapper.writeValueAsString(value == null ? List.of() : value);
        } catch (Exception exception) {
            throw BiErrorCode.exception(BiErrorCode.PRE_AGGREGATE_MEASURE_INVALID,
                    "配置序列化失败：" + exception.getMessage());
        }
    }
}
