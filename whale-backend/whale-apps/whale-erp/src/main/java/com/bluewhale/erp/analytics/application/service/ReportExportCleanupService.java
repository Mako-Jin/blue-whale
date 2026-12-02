package com.bluewhale.erp.analytics.application.service;

/**
 * 报表异步导出过期清理应用服务。
 *
 * @author BlueWhale
 */
public interface ReportExportCleanupService {

    /**
     * 清理超过保留期的导出任务记录与文件（单次最多 {@code cleanup-batch-size} 条）。
     *
     * @return 成功清理的任务数
     */
    int cleanupExpired();
}
