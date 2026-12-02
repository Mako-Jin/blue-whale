package com.bluewhale.erp.analytics.infrastructure.scheduler;

import com.bluewhale.erp.analytics.application.service.ReportAppService;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * 报表计划本地调度器。
 *
 * <p>按固定间隔扫描到期未执行的启用计划并顺延执行时间；默认关闭，
 * 通过 {@code erp.analytics.report-scheduler.enabled=true} 开启。
 * 外部推送渠道（EMAIL/MESSAGE）仍由 whale-message 负责。</p>
 *
 * @author BlueWhale
 */
@Component
@RequiredArgsConstructor
@ConditionalOnProperty(name = "erp.analytics.report-scheduler.enabled", havingValue = "true")
public class ReportSchedulerJob {

    private final ReportAppService reportAppService;

    /**
     * 执行到期报表计划。
     */
    @Scheduled(fixedDelayString = "${erp.analytics.report-scheduler.fixed-delay-ms:60000}")
    public void runDueSchedules() {
        reportAppService.runDueSchedules();
    }
}
