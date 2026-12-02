package com.bluewhale.erp.analytics.application.listener;

import com.bluewhale.erp.analytics.application.event.ReportExportTaskCreatedEvent;
import com.bluewhale.erp.analytics.application.service.impl.ReportExportTaskWorker;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.core.task.TaskExecutor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * 报表异步导出任务创建监听器。
 *
 * <p>事务提交后把任务提交到专用线程池执行，确保异步线程能读到已落库的任务行；
 * 无事务调用（如测试）时 {@code fallbackExecution = true} 立即触发。</p>
 *
 * @author BlueWhale
 */
@Component
public class ReportExportTaskCreatedListener {

    private final ReportExportTaskWorker reportExportTaskWorker;

    private final TaskExecutor reportExportExecutor;

    /**
     * 构造监听器。
     *
     * @param reportExportTaskWorker 导出任务执行器
     * @param reportExportExecutor   报表导出专用线程池
     */
    public ReportExportTaskCreatedListener(ReportExportTaskWorker reportExportTaskWorker,
                                           @Qualifier("reportExportExecutor")
                                           TaskExecutor reportExportExecutor) {
        this.reportExportTaskWorker = reportExportTaskWorker;
        this.reportExportExecutor = reportExportExecutor;
    }

    /**
     * 处理导出任务创建事件。
     *
     * @param event 任务创建事件
     */
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void onCreated(ReportExportTaskCreatedEvent event) {
        reportExportExecutor.execute(() ->
                reportExportTaskWorker.run(event.taskNo(), event.tenantId(), event.requestedBy()));
    }
}
