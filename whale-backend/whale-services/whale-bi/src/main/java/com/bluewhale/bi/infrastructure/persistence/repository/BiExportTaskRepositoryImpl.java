package com.bluewhale.bi.infrastructure.persistence.repository;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.bluewhale.bi.domain.model.BiExportTask;
import com.bluewhale.bi.domain.repository.BiExportTaskRepository;
import com.bluewhale.bi.infrastructure.persistence.mapper.BiExportTaskMapper;
import com.bluewhale.bi.infrastructure.persistence.po.BiExportTaskPo;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;
import org.springframework.util.StringUtils;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

/**
 * 导出任务仓储实现（MyBatis-Plus，租户级隔离）。
 *
 * @author BlueWhale
 */
@Repository
@RequiredArgsConstructor
public class BiExportTaskRepositoryImpl implements BiExportTaskRepository {

    private final BiExportTaskMapper mapper;

    @Override
    public List<BiExportTask> page(String status, int current, int size) {
        Page<BiExportTaskPo> page = mapper.selectPage(new Page<>(current, size), wrapper(status));
        return page.getRecords().stream().map(this::toDomain).toList();
    }

    @Override
    public long count(String status) {
        Long total = mapper.selectCount(wrapper(status));
        return total == null ? 0L : total;
    }

    @Override
    public Optional<BiExportTask> findById(Long id) {
        return Optional.ofNullable(mapper.selectById(id)).map(this::toDomain);
    }

    @Override
    public void insert(BiExportTask task) {
        BiExportTaskPo po = new BiExportTaskPo();
        fill(po, task);
        mapper.insert(po);
        task.setId(po.getId());
        task.setCreateTime(po.getCreateTime());
        task.setUpdateTime(po.getUpdateTime());
    }

    @Override
    public void update(BiExportTask task) {
        BiExportTaskPo po = new BiExportTaskPo();
        po.setId(task.getId());
        fill(po, task);
        mapper.updateById(po);
    }

    @Override
    public List<BiExportTask> listExpired(LocalDateTime before, int limit) {
        LambdaQueryWrapper<BiExportTaskPo> wrapper = new LambdaQueryWrapper<BiExportTaskPo>()
                .in(BiExportTaskPo::getStatus, BiExportTask.STATUS_SUCCESS, BiExportTask.STATUS_FAILED)
                .lt(BiExportTaskPo::getFinishedAt, before)
                .orderByAsc(BiExportTaskPo::getId);
        Page<BiExportTaskPo> page = mapper.selectPage(new Page<>(1, Math.max(limit, 1), false), wrapper);
        return page.getRecords().stream().map(this::toDomain).toList();
    }

    @Override
    public List<BiExportTask> listStale(LocalDateTime before, int limit) {
        LambdaQueryWrapper<BiExportTaskPo> wrapper = new LambdaQueryWrapper<BiExportTaskPo>()
                .apply("((status = 'PENDING' AND create_time < {0})"
                        + " OR (status = 'RUNNING' AND started_at < {0}))", before)
                .orderByAsc(BiExportTaskPo::getId);
        Page<BiExportTaskPo> page = mapper.selectPage(new Page<>(1, Math.max(limit, 1), false), wrapper);
        return page.getRecords().stream().map(this::toDomain).toList();
    }

    @Override
    public void deleteById(Long id) {
        mapper.deleteById(id);
    }

    /**
     * 构造列表查询条件。
     *
     * @param status 状态过滤（可空）
     * @return 查询条件
     */
    private LambdaQueryWrapper<BiExportTaskPo> wrapper(String status) {
        LambdaQueryWrapper<BiExportTaskPo> wrapper = new LambdaQueryWrapper<>();
        if (StringUtils.hasText(status)) {
            wrapper.eq(BiExportTaskPo::getStatus, status.trim().toUpperCase(java.util.Locale.ROOT));
        }
        wrapper.orderByDesc(BiExportTaskPo::getId);
        return wrapper;
    }

    /**
     * 实体转领域对象。
     *
     * @param po 实体
     * @return 导出任务
     */
    private BiExportTask toDomain(BiExportTaskPo po) {
        BiExportTask task = new BiExportTask();
        task.setId(po.getId());
        task.setTenantId(po.getTenantId());
        task.setTargetType(po.getTargetType());
        task.setChartId(po.getChartId());
        task.setDatasetId(po.getDatasetId());
        task.setFormat(po.getExportFormat());
        task.setFileId(po.getFileId());
        task.setFileName(po.getFileName());
        task.setRowCount(po.getRowCount() == null ? 0L : po.getRowCount());
        task.setStatus(po.getStatus());
        task.setErrorMessage(po.getErrorMessage());
        task.setCostMs(po.getCostMs() == null ? 0L : po.getCostMs());
        task.setStartedAt(po.getStartedAt());
        task.setFinishedAt(po.getFinishedAt());
        task.setCreateTime(po.getCreateTime());
        task.setUpdateTime(po.getUpdateTime());
        return task;
    }

    /**
     * 领域对象写入实体。
     *
     * @param po 实体
     * @param task 导出任务
     */
    private void fill(BiExportTaskPo po, BiExportTask task) {
        po.setTenantId(task.getTenantId());
        po.setTargetType(task.getTargetType());
        po.setChartId(task.getChartId());
        po.setDatasetId(task.getDatasetId());
        po.setExportFormat(task.getFormat());
        po.setFileId(task.getFileId());
        po.setFileName(task.getFileName());
        po.setRowCount(task.getRowCount());
        po.setStatus(task.getStatus());
        po.setErrorMessage(task.getErrorMessage());
        po.setCostMs(task.getCostMs());
        po.setStartedAt(task.getStartedAt());
        po.setFinishedAt(task.getFinishedAt());
    }
}
