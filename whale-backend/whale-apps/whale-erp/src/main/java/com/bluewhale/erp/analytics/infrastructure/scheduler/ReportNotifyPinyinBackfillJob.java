package com.bluewhale.erp.analytics.infrastructure.scheduler;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.exception.ErrorCode;
import com.bluewhale.erp.common.ReportNotifyProperties;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;
import org.springframework.stereotype.Component;

/**
 * 通知任务拼音检索列回填任务（V66 存量数据）。
 *
 * <p>应用启动完成后（默认开启）立即在后台线程回填一轮，之后每天 03:50 兜底执行；
 * 多实例经 {@link ReportNotifyPinyinBackfillLockRunner} 的 Redisson 锁互斥；
 * 单轮批次数 {@code <=0} 表示不限。可通过
 * {@code whale.erp.message.retry.pinyin-backfill-enabled=false} 关闭。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Component
@ConditionalOnProperty(name = "whale.erp.message.retry.pinyin-backfill-enabled", havingValue = "true",
        matchIfMissing = true)
public class ReportNotifyPinyinBackfillJob {

    private final ReportNotifyPinyinBackfillLockRunner reportNotifyPinyinBackfillLockRunner;

    private final ReportNotifyProperties properties;

    private final ThreadPoolTaskExecutor executor;

    /**
     * 构造拼音回填任务。
     *
     * @param reportNotifyPinyinBackfillLockRunner 回填锁边界
     * @param properties                           通知配置
     * @param executor                             单线程回填执行器
     */
    public ReportNotifyPinyinBackfillJob(ReportNotifyPinyinBackfillLockRunner reportNotifyPinyinBackfillLockRunner,
                                         ReportNotifyProperties properties,
                                         @Qualifier("reportNotifyPinyinBackfillExecutor")
                                         ThreadPoolTaskExecutor executor) {
        this.reportNotifyPinyinBackfillLockRunner = reportNotifyPinyinBackfillLockRunner;
        this.properties = properties;
        this.executor = executor;
    }

    /**
     * 启动完成后异步回填一轮，不阻塞应用就绪。
     */
    @EventListener(ApplicationReadyEvent.class)
    public void backfillOnStartup() {
        if (!properties.getRetry().isPinyinBackfillOnStartup()) {
            return;
        }
        log.info("[ERP] 通知任务拼音回填：启动后异步执行一轮");
        executor.execute(this::runBackfill);
    }

    /**
     * 定时兜底回填存量通知任务拼音列。
     */
    @Scheduled(cron = "${whale.erp.message.retry.pinyin-backfill-cron:0 50 3 * * *}")
    public void backfillPinyin() {
        runBackfill();
    }

    /**
     * 执行回填并处理多实例锁冲突。
     */
    private void runBackfill() {
        try {
            int updated = reportNotifyPinyinBackfillLockRunner.backfillPinyin();
            if (updated > 0) {
                log.info("[ERP] 通知任务拼音回填任务完成: updated={}", updated);
            }
        } catch (BizException exception) {
            if (exception.getCode() == ErrorCode.LOCK_ACQUIRE_FAILED.getCode()) {
                log.debug("[ERP] 通知任务拼音回填锁被其他实例持有，跳过本轮");
                return;
            }
            throw exception;
        }
    }
}
