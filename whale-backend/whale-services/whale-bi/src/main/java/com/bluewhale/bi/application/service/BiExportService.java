package com.bluewhale.bi.application.service;

import com.bluewhale.bi.application.command.ExportCommand;
import com.bluewhale.bi.application.view.ExportFileView;
import com.bluewhale.bi.application.view.ExportTaskView;
import com.bluewhale.common.core.result.PageResult;

/**
 * BI 导出用例端口。
 *
 * <p>提交与执行分离：提交只落任务并返回 {@code PENDING}，实际取数 / 生成 CSV / 上传
 * 在后台线程完成，前端按 {@code id} 轮询状态——大结果集同步导出会撞网关 60s 超时。</p>
 *
 * @author BlueWhale
 */
public interface BiExportService {

    /**
     * 分页查询导出任务。
     *
     * @param current 页码
     * @param size 每页条数
     * @param status 状态过滤（可空）
     * @return 分页结果
     */
    PageResult<ExportTaskView> page(int current, int size, String status);

    /**
     * 提交导出任务（异步执行）。
     *
     * @param command 导出命令
     * @param userId 发起人（导出文件归属）
     * @return 任务（初始为 {@code PENDING}）
     */
    ExportTaskView submit(ExportCommand command, Long userId);

    /**
     * 任务详情（前端轮询状态）。
     *
     * @param id 主键
     * @return 任务视图
     */
    ExportTaskView detail(Long id);

    /**
     * 下载导出文件（代理 whale-file 内网内容端点）。
     *
     * @param id 主键
     * @return 文件内容与文件名
     */
    ExportFileView download(Long id);

    /**
     * 清理超过保留期的导出任务与文件（调度任务调用）。
     *
     * <p>先删文件再删记录：反过来的话文件ID只存在于即将消失的记录里，文件会变成孤儿。
     * 单条失败只记日志继续下一条，不让一条坏数据卡住整批清理。</p>
     *
     * @return 本轮清理的任务条数
     */
    int purgeExpired();

    /**
     * 回收卡死的导出任务（调度任务调用）。
     *
     * <p>进程重启或执行线程被 kill 时 {@code run()} 的 finally 不会执行，任务会永久停在
     * PENDING/RUNNING；这里按阈值统一置为 FAILED 并写明原因，避免前端永远转圈、
     * 也避免这些记录永远进不了保留期清理。</p>
     *
     * @return 本轮回收的任务条数
     */
    int recoverStale();
}
