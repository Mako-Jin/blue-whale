package com.bluewhale.bi.domain.repository;

import com.bluewhale.bi.domain.model.BiExportTask;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

/**
 * 导出任务仓储端口。
 *
 * @author BlueWhale
 */
public interface BiExportTaskRepository {

    /**
     * 分页查询（按创建时间倒序）。
     *
     * @param status 状态过滤（可空）
     * @param current 页码
     * @param size 每页条数
     * @return 当前页数据
     */
    List<BiExportTask> page(String status, int current, int size);

    /**
     * 统计总数。
     *
     * @param status 状态过滤（可空）
     * @return 总数
     */
    long count(String status);

    /**
     * 按主键查询。
     *
     * @param id 主键
     * @return 导出任务
     */
    Optional<BiExportTask> findById(Long id);

    /**
     * 插入并回填主键。
     *
     * @param task 导出任务
     */
    void insert(BiExportTask task);

    /**
     * 更新（含可置空字段）。
     *
     * @param task 导出任务
     */
    void update(BiExportTask task);

    /**
     * 查询已完成且完成时间早于截止时刻的任务（保留期清理用）。
     *
     * <p>不带租户条件：调度线程没有租户上下文，清理要跨租户扫描，调用方逐条绑定租户
     * 后再删文件与记录。</p>
     *
     * @param before 完成时间上限
     * @param limit 单次最多返回条数
     * @return 到期任务（按主键升序）
     */
    List<BiExportTask> listExpired(LocalDateTime before, int limit);

    /**
     * 查询卡在 PENDING/RUNNING 且超过阈值仍未结束的任务。
     *
     * <p>PENDING 以创建时间为判定基准、RUNNING 以开始时间为判定基准：前者说明任务
     * 一直没被线程池捡起，后者说明执行线程已消失（进程重启 / 线程被 kill）。</p>
     *
     * @param before 判定基准上限
     * @param limit 单次最多返回条数
     * @return 卡死任务（按主键升序）
     */
    List<BiExportTask> listStale(LocalDateTime before, int limit);

    /**
     * 逻辑删除任务记录。
     *
     * @param id 主键
     */
    void deleteById(Long id);
}
