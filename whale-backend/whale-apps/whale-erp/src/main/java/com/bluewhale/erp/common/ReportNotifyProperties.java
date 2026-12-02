package com.bluewhale.erp.common;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

/**
 * 报表计划通知配置（前缀 {@code whale.erp.message}）。
 *
 * <p>与 {@code ReportNotificationClient} 的 {@code @Value} 共享同一前缀；
 * 本类负责开关与重试队列参数。</p>
 *
 * @author BlueWhale
 */
@Data
@Component
@ConfigurationProperties(prefix = "whale.erp.message")
public class ReportNotifyProperties {

    /** 通知开关；关闭时不写重试任务，也不外发 */
    private boolean enabled = true;

    /** 重试队列参数 */
    private Retry retry = new Retry();

    /**
     * 重试队列参数。
     */
    @Data
    public static class Retry {

        /** 最大失败尝试次数（达到即置 FAILED） */
        private int maxAttempts = 5;

        /** 退避基准秒数（第 n 次失败等待 base * 2^(n-1)） */
        private long baseDelaySeconds = 30L;

        /** 退避上限秒数 */
        private long maxDelaySeconds = 1800L;

        /** 单轮扫描最大任务数 */
        private int batchSize = 50;

        /** 入队后首次立即投递的并发宽限秒数（避免首投与扫描同时命中） */
        private long dispatchGraceSeconds = 30L;

        /** 终态任务（SUCCESS/FAILED）保留天数；{@code <=0} 表示关闭清理 */
        private long retentionDays = 30L;

        /** 单次清理最大任务数 */
        private int cleanupBatchSize = 200;

        /** 拼音检索列回填开关 */
        private boolean pinyinBackfillEnabled = true;

        /** 拼音回填单批条数 */
        private int pinyinBackfillBatchSize = 200;

        /** 拼音回填单轮最大批次数；{@code <=0} 表示不限（一次跑完） */
        private int pinyinBackfillMaxBatches = 0;

        /** 应用启动完成后是否立即回填一轮 */
        private boolean pinyinBackfillOnStartup = true;
    }
}
