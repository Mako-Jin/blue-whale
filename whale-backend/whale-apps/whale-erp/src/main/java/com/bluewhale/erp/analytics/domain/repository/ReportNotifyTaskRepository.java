package com.bluewhale.erp.analytics.domain.repository;

import com.bluewhale.erp.analytics.domain.model.ReportNotifyTask;

import java.time.LocalDateTime;
import java.util.List;

/**
 * 报表计划通知任务仓储。
 *
 * @author BlueWhale
 */
public interface ReportNotifyTaskRepository {

    /**
     * 新增通知任务。
     *
     * @param task 通知任务
     */
    void insert(ReportNotifyTask task);

    /**
     * 更新通知任务。
     *
     * @param task 通知任务
     */
    void update(ReportNotifyTask task);

    /**
     * 查询到期待投递任务（状态 PENDING 且下次尝试时间不晚于当前）。
     *
     * @param now   当前时间
     * @param limit 单次最大条数
     * @return 到期任务（按下次尝试时间升序）
     */
    List<ReportNotifyTask> listDue(LocalDateTime now, int limit);

    /**
     * 按主键查询通知任务。
     *
     * @param id 主键
     * @return 通知任务；不存在返回 {@code null}
     */
    ReportNotifyTask findById(Long id);

    /**
     * 分页查询通知任务。
     *
     * @param status  状态（空表示全部）
     * @param channel 渠道（空表示全部）
     * @param keyword 关键字（空格分词，匹配计划/报表编号或名称、接收人）
     * @param current 页码（从 1 开始）
     * @param size    每页条数
     * @return 任务列表（创建时间倒序）
     */
    List<ReportNotifyTask> pageTasks(String status, String channel, String keyword, long current, long size);

    /**
     * 统计通知任务数。
     *
     * @param status  状态（空表示全部）
     * @param channel 渠道（空表示全部）
     * @param keyword 关键字（空格分词，匹配计划/报表编号或名称、接收人）
     * @return 总数
     */
    long countTasks(String status, String channel, String keyword);

    /**
     * 查询拼音检索列为空的任务（用于存量回填）。
     *
     * @param limit 单批最大条数
     * @return 待回填任务（创建时间升序）
     */
    List<ReportNotifyTask> listMissingPinyin(int limit);

    /**
     * 回填拼音检索列。
     *
     * @param id                 任务ID
     * @param scheduleNamePinyin 计划名称检索串
     * @param reportNamePinyin   报表名称检索串
     * @param recipientsPinyin   接收人检索串
     * @return 受影响行数
     */
    int updatePinyin(Long id, String scheduleNamePinyin, String reportNamePinyin, String recipientsPinyin);

    /**
     * 查询早于阈值的终态任务（SUCCESS / FAILED）。
     *
     * @param threshold 更新时间阈值
     * @param limit     单次最大条数
     * @return 终态任务（更新时间升序）
     */
    List<ReportNotifyTask> listTerminalBefore(LocalDateTime threshold, int limit);

    /**
     * 物理删除通知任务。
     *
     * @param id 主键
     */
    void deleteById(Long id);
}
