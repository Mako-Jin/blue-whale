package com.bluewhale.erp.analytics.infrastructure.persistence.repository;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.bluewhale.erp.analytics.domain.model.AnalyticsQuery;
import com.bluewhale.erp.analytics.domain.model.ReportExportFormat;
import com.bluewhale.erp.analytics.domain.model.ReportExportStatus;
import com.bluewhale.erp.analytics.domain.model.ReportExportTask;
import com.bluewhale.erp.analytics.domain.repository.ReportExportTaskRepository;
import com.bluewhale.erp.analytics.infrastructure.persistence.entity.ReportExportTaskEntity;
import com.bluewhale.erp.analytics.infrastructure.persistence.mapper.ReportExportTaskMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;
import org.springframework.util.StringUtils;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

/**
 * 报表异步导出任务仓储实现（MyBatis-Plus）。
 *
 * @author BlueWhale
 */
@Repository
@RequiredArgsConstructor
public class ReportExportTaskRepositoryImpl implements ReportExportTaskRepository {

    private final ReportExportTaskMapper reportExportTaskMapper;

    @Override
    public void insert(ReportExportTask task) {
        ReportExportTaskEntity entity = toEntity(task);
        reportExportTaskMapper.insert(entity);
        task.setId(entity.getId());
        task.setCreateTime(entity.getCreateTime());
        task.setUpdateTime(entity.getUpdateTime());
    }

    @Override
    public void update(ReportExportTask task) {
        reportExportTaskMapper.updateById(toEntity(task));
    }

    @Override
    public Optional<ReportExportTask> findByTaskNo(String taskNo) {
        ReportExportTaskEntity entity = reportExportTaskMapper.selectOne(
                new LambdaQueryWrapper<ReportExportTaskEntity>()
                        .eq(ReportExportTaskEntity::getTaskNo, taskNo)
                        .last("limit 1"));
        return entity == null ? Optional.empty() : Optional.of(toDomain(entity));
    }

    @Override
    public long countByPrefix(String prefix) {
        return reportExportTaskMapper.selectCount(new LambdaQueryWrapper<ReportExportTaskEntity>()
                .likeRight(ReportExportTaskEntity::getTaskNo, prefix));
    }

    @Override
    public List<ReportExportTask> pageTasks(AnalyticsQuery query) {
        Page<ReportExportTaskEntity> page = reportExportTaskMapper.selectPage(
                new Page<>(Math.max(query.getCurrent(), 1L), Math.max(query.getSize(), 1L)),
                taskFilter(query));
        return page.getRecords().stream().map(this::toDomain).toList();
    }

    @Override
    public long countTasks(AnalyticsQuery query) {
        return reportExportTaskMapper.selectCount(taskFilter(query));
    }

    @Override
    public List<ReportExportTask> listExpired(LocalDateTime threshold, int limit) {
        return reportExportTaskMapper.selectList(new LambdaQueryWrapper<ReportExportTaskEntity>()
                        .in(ReportExportTaskEntity::getStatus,
                                ReportExportStatus.SUCCESS.name(), ReportExportStatus.FAILED.name())
                        .lt(ReportExportTaskEntity::getCreateTime, threshold)
                        .orderByAsc(ReportExportTaskEntity::getCreateTime)
                        .last("limit " + Math.max(limit, 1)))
                .stream().map(this::toDomain).toList();
    }

    @Override
    public void deleteById(Long id) {
        reportExportTaskMapper.purgeById(id);
    }

    /**
     * 构建导出任务查询条件。
     *
     * @param query 查询条件
     * @return Lambda 条件
     */
    private LambdaQueryWrapper<ReportExportTaskEntity> taskFilter(AnalyticsQuery query) {
        LambdaQueryWrapper<ReportExportTaskEntity> wrapper = new LambdaQueryWrapper<>();
        if (StringUtils.hasText(query.getKeyword())) {
            wrapper.and(w -> w.like(ReportExportTaskEntity::getTaskNo, query.getKeyword())
                    .or().like(ReportExportTaskEntity::getReportNo, query.getKeyword()));
        }
        if (StringUtils.hasText(query.getStatus())) {
            wrapper.eq(ReportExportTaskEntity::getStatus, query.getStatus());
        }
        return wrapper.orderByDesc(ReportExportTaskEntity::getCreateTime)
                .orderByDesc(ReportExportTaskEntity::getId);
    }

    /**
     * 实体转领域模型。
     *
     * @param entity 实体
     * @return 导出任务
     */
    private ReportExportTask toDomain(ReportExportTaskEntity entity) {
        ReportExportTask task = new ReportExportTask();
        task.setId(entity.getId());
        task.setTaskNo(entity.getTaskNo());
        task.setReportNo(entity.getReportNo());
        task.setFormat(ReportExportFormat.from(entity.getFormat()));
        task.setFromDate(entity.getFromDate());
        task.setToDate(entity.getToDate());
        task.setStatus(ReportExportStatus.from(entity.getStatus()));
        task.setRowCount(entity.getRowCount());
        task.setFileId(entity.getFileId());
        task.setFileName(entity.getFileName());
        task.setFileSize(entity.getFileSize());
        task.setErrorMessage(entity.getErrorMessage());
        task.setRequestedBy(entity.getRequestedBy());
        task.setStartedAt(entity.getStartedAt());
        task.setFinishedAt(entity.getFinishedAt());
        task.setCreateTime(entity.getCreateTime());
        task.setUpdateTime(entity.getUpdateTime());
        return task;
    }

    /**
     * 领域模型转实体。
     *
     * @param task 导出任务
     * @return 实体
     */
    private ReportExportTaskEntity toEntity(ReportExportTask task) {
        ReportExportTaskEntity entity = new ReportExportTaskEntity();
        entity.setId(task.getId());
        entity.setTaskNo(task.getTaskNo());
        entity.setReportNo(task.getReportNo());
        entity.setFormat(task.getFormat() == null ? null : task.getFormat().name());
        entity.setFromDate(task.getFromDate());
        entity.setToDate(task.getToDate());
        entity.setStatus(task.getStatus() == null ? null : task.getStatus().name());
        entity.setRowCount(task.getRowCount());
        entity.setFileId(task.getFileId());
        entity.setFileName(task.getFileName());
        entity.setFileSize(task.getFileSize());
        entity.setErrorMessage(task.getErrorMessage());
        entity.setRequestedBy(task.getRequestedBy());
        entity.setStartedAt(task.getStartedAt());
        entity.setFinishedAt(task.getFinishedAt());
        return entity;
    }
}
