package com.bluewhale.bi.infrastructure.persistence.repository;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.bluewhale.bi.domain.model.BiExtractTask;
import com.bluewhale.bi.domain.repository.BiExtractTaskRepository;
import com.bluewhale.bi.infrastructure.persistence.mapper.BiExtractTaskMapper;
import com.bluewhale.bi.infrastructure.persistence.po.BiExtractTaskPo;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

/**
 * 抽取任务仓储实现（MyBatis-Plus，租户级隔离）。
 *
 * @author BlueWhale
 */
@Repository
@RequiredArgsConstructor
public class BiExtractTaskRepositoryImpl implements BiExtractTaskRepository {

    private final BiExtractTaskMapper taskMapper;

    @Override
    public List<BiExtractTask> page(Long datasetId, Integer status, int current, int size) {
        Page<BiExtractTaskPo> page = taskMapper.selectPage(new Page<>(current, size), wrapper(datasetId, status));
        return page.getRecords().stream().map(this::toDomain).toList();
    }

    @Override
    public long count(Long datasetId, Integer status) {
        Long total = taskMapper.selectCount(wrapper(datasetId, status));
        return total == null ? 0L : total;
    }

    @Override
    public Optional<BiExtractTask> findById(Long id) {
        return Optional.ofNullable(taskMapper.selectById(id)).map(this::toDomain);
    }

    @Override
    public Optional<BiExtractTask> findByDatasetId(Long datasetId) {
        return Optional.ofNullable(taskMapper.selectOne(new LambdaQueryWrapper<BiExtractTaskPo>()
                .eq(BiExtractTaskPo::getDatasetId, datasetId))).map(this::toDomain);
    }

    @Override
    public List<BiExtractTask> listSchedulable() {
        return taskMapper.selectList(new LambdaQueryWrapper<BiExtractTaskPo>()
                        .eq(BiExtractTaskPo::getStatus, 1)
                        .isNotNull(BiExtractTaskPo::getCron)
                        .orderByAsc(BiExtractTaskPo::getId))
                .stream().map(this::toDomain).toList();
    }

    @Override
    public boolean claimSchedule(Long id, LocalDateTime expected, LocalDateTime next) {
        LambdaUpdateWrapper<BiExtractTaskPo> wrapper = new LambdaUpdateWrapper<>();
        wrapper.set(BiExtractTaskPo::getLastScheduleAt, next).eq(BiExtractTaskPo::getId, id);
        if (expected == null) {
            wrapper.isNull(BiExtractTaskPo::getLastScheduleAt);
        } else {
            wrapper.eq(BiExtractTaskPo::getLastScheduleAt, expected);
        }
        return taskMapper.update(null, wrapper) > 0;
    }

    @Override
    public void insert(BiExtractTask task) {
        BiExtractTaskPo po = new BiExtractTaskPo();
        fill(po, task);
        taskMapper.insert(po);
        task.setId(po.getId());
        task.setCreateTime(po.getCreateTime());
        task.setUpdateTime(po.getUpdateTime());
    }

    @Override
    public void update(BiExtractTask task) {
        BiExtractTaskPo po = new BiExtractTaskPo();
        po.setId(task.getId());
        fill(po, task);
        taskMapper.updateById(po);
    }

    @Override
    public void deleteById(Long id) {
        taskMapper.deletePhysically(id);
    }

    /**
     * 构造列表查询条件。
     *
     * @param datasetId 数据集过滤（可空）
     * @param status 状态过滤（可空）
     * @return 查询条件
     */
    private LambdaQueryWrapper<BiExtractTaskPo> wrapper(Long datasetId, Integer status) {
        LambdaQueryWrapper<BiExtractTaskPo> wrapper = new LambdaQueryWrapper<>();
        if (datasetId != null) {
            wrapper.eq(BiExtractTaskPo::getDatasetId, datasetId);
        }
        if (status != null) {
            wrapper.eq(BiExtractTaskPo::getStatus, status);
        }
        wrapper.orderByDesc(BiExtractTaskPo::getId);
        return wrapper;
    }

    /**
     * 实体转领域对象。
     *
     * @param po 实体
     * @return 任务
     */
    private BiExtractTask toDomain(BiExtractTaskPo po) {
        BiExtractTask task = new BiExtractTask();
        task.setId(po.getId());
        task.setTenantId(po.getTenantId());
        task.setDatasetId(po.getDatasetId());
        task.setExtractMode(po.getExtractMode());
        task.setWatermarkField(po.getWatermarkField());
        task.setLastWatermark(po.getLastWatermark());
        task.setExtractTable(po.getExtractTable());
        task.setBatchSize(po.getBatchSize() == null ? 2000 : po.getBatchSize());
        task.setCron(po.getCron());
        task.setStatus(po.getStatus() == null ? 0 : po.getStatus());
        task.setLastStatus(po.getLastStatus());
        task.setLastRows(po.getLastRows() == null ? 0L : po.getLastRows());
        task.setLastCostMs(po.getLastCostMs() == null ? 0L : po.getLastCostMs());
        task.setLastError(po.getLastError());
        task.setLastRunAt(po.getLastRunAt());
        task.setLastScheduleAt(po.getLastScheduleAt());
        task.setDescription(po.getDescription());
        task.setCreateTime(po.getCreateTime());
        task.setUpdateTime(po.getUpdateTime());
        return task;
    }

    /**
     * 领域对象写入实体。
     *
     * @param po 实体
     * @param task 任务
     */
    private void fill(BiExtractTaskPo po, BiExtractTask task) {
        po.setDatasetId(task.getDatasetId());
        po.setExtractMode(task.getExtractMode());
        po.setWatermarkField(task.getWatermarkField());
        po.setLastWatermark(task.getLastWatermark());
        po.setExtractTable(task.getExtractTable());
        po.setBatchSize(task.getBatchSize());
        po.setCron(task.getCron());
        po.setStatus(task.getStatus());
        po.setLastStatus(task.getLastStatus());
        po.setLastRows(task.getLastRows());
        po.setLastCostMs(task.getLastCostMs());
        po.setLastError(task.getLastError());
        po.setLastRunAt(task.getLastRunAt());
        po.setLastScheduleAt(task.getLastScheduleAt());
        po.setDescription(task.getDescription());
    }
}
