package com.bluewhale.erp.analytics.application.event;

/**
 * 报表异步导出任务已创建事件。
 *
 * <p>在创建任务的事务内发布，监听器在事务提交后把任务提交到导出线程池，
 * 避免异步线程读到未提交的任务行，也避免出站 HTTP 落在事务边界内。</p>
 *
 * @param taskNo      任务编号
 * @param tenantId    创建时的租户ID（后台线程无租户上下文）
 * @param requestedBy 发起人用户ID
 * @author BlueWhale
 */
public record ReportExportTaskCreatedEvent(String taskNo, long tenantId, Long requestedBy) {
}
