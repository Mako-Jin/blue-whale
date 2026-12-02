package com.bluewhale.erp.analytics.infrastructure.persistence.repository;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.bluewhale.erp.analytics.domain.model.ReportNotifyStatus;
import com.bluewhale.erp.analytics.domain.model.ReportNotifyTask;
import com.bluewhale.erp.analytics.domain.repository.ReportNotifyTaskRepository;
import com.bluewhale.erp.analytics.infrastructure.persistence.entity.ReportNotifyTaskEntity;
import com.bluewhale.erp.analytics.infrastructure.persistence.mapper.ReportNotifyTaskMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;

/**
 * 报表计划通知任务仓储实现（MyBatis-Plus）。
 *
 * @author BlueWhale
 */
@Repository
@RequiredArgsConstructor
public class ReportNotifyTaskRepositoryImpl implements ReportNotifyTaskRepository {

    private final ReportNotifyTaskMapper reportNotifyTaskMapper;

    @Override
    public void insert(ReportNotifyTask task) {
        ReportNotifyTaskEntity entity = toEntity(task);
        reportNotifyTaskMapper.insert(entity);
        task.setId(entity.getId());
        task.setCreateTime(entity.getCreateTime());
        task.setUpdateTime(entity.getUpdateTime());
    }

    @Override
    public void update(ReportNotifyTask task) {
        reportNotifyTaskMapper.updateById(toEntity(task));
    }

    @Override
    public List<ReportNotifyTask> listDue(LocalDateTime now, int limit) {
        return reportNotifyTaskMapper.selectList(new LambdaQueryWrapper<ReportNotifyTaskEntity>()
                        .eq(ReportNotifyTaskEntity::getStatus, ReportNotifyStatus.PENDING.name())
                        .le(ReportNotifyTaskEntity::getNextRetryTime, now)
                        .orderByAsc(ReportNotifyTaskEntity::getNextRetryTime)
                        .last("limit " + Math.max(limit, 1)))
                .stream().map(this::toDomain).toList();
    }

    /**
     * 实体转领域模型。
     *
     * @param entity 实体
     * @return 通知任务
     */
    private ReportNotifyTask toDomain(ReportNotifyTaskEntity entity) {
        ReportNotifyTask task = new ReportNotifyTask();
        task.setId(entity.getId());
        task.setScheduleNo(entity.getScheduleNo());
        task.setScheduleName(entity.getScheduleName());
        task.setReportNo(entity.getReportNo());
        task.setReportName(entity.getReportName());
        task.setChannel(entity.getChannel());
        task.setRecipients(entity.getRecipients());
        task.setRunTime(entity.getRunTime());
        task.setStatus(ReportNotifyStatus.from(entity.getStatus()));
        task.setAttemptCount(entity.getAttemptCount());
        task.setNextRetryTime(entity.getNextRetryTime());
        task.setLastError(entity.getLastError());
        task.setCreateTime(entity.getCreateTime());
        task.setUpdateTime(entity.getUpdateTime());
        return task;
    }

    /**
     * 领域模型转实体。
     *
     * @param task 通知任务
     * @return 实体
     */
    private ReportNotifyTaskEntity toEntity(ReportNotifyTask task) {
        ReportNotifyTaskEntity entity = new ReportNotifyTaskEntity();
        entity.setId(task.getId());
        entity.setScheduleNo(task.getScheduleNo());
        entity.setScheduleName(task.getScheduleName());
        entity.setReportNo(task.getReportNo());
        entity.setReportName(task.getReportName());
        entity.setChannel(task.getChannel());
        entity.setRecipients(task.getRecipients());
        entity.setRunTime(task.getRunTime());
        entity.setStatus(task.getStatus() == null ? null : task.getStatus().name());
        entity.setAttemptCount(task.getAttemptCount());
        entity.setNextRetryTime(task.getNextRetryTime());
        entity.setLastError(task.getLastError());
        return entity;
    }
}
