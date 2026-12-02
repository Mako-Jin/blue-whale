package com.bluewhale.erp.analytics.infrastructure.scheduler;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.exception.ErrorCode;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * 通知任务拼音检索列回填任务（V66 存量数据）。
 *
 * <p>默认每天 03:50 按创建时间分批回填拼音检索串；多实例经
 * {@link ReportNotifyPinyinBackfillLockRunner} 的 Redisson 锁互斥；
 * 可通过 {@code whale.erp.message.retry.pinyin-backfill-enabled=false} 关闭。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Component
@RequiredArgsConstructor
@ConditionalOnProperty(name = "whale.erp.message.retry.pinyin-backfill-enabled", havingValue = "true",
        matchIfMissing = true)
public class ReportNotifyPinyinBackfillJob {

    private final ReportNotifyPinyinBackfillLockRunner reportNotifyPinyinBackfillLockRunner;

    /**
     * 分批回填存量通知任务拼音列。
     */
    @Scheduled(cron = "${whale.erp.message.retry.pinyin-backfill-cron:0 50 3 * * *}")
    public void backfillPinyin() {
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
