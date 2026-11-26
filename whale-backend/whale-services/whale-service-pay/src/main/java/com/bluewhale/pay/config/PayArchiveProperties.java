package com.bluewhale.pay.config;

import jakarta.annotation.PostConstruct;
import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * 支付数据归档配置。
 *
 * <p>热表只保留近期数据：支付/退款流水按天归档，成功通知按天归档；
 * 待投递与死信任务永不归档（死信需要人工介入）。归档采用
 * {@code INSERT IGNORE ... SELECT} + {@code DELETE ... LIMIT} 分批执行，
 * 中断后重跑不会丢数据也不会重复。</p>
 *
 * <p><b>为什么热表保留期与合规保留期是两个数：</b>热表保留期是<b>性能参数</b>
 * （热表只留近期数据，查询与索引才不会被历史数据拖慢），合规保留期是<b>法律下限</b>
 * （《非银行支付机构网络支付业务管理办法》要求客户交易记录自交易完成起至少保存 5 年）。
 * 归档只是把流水从热表搬到 {@code pay_transaction_history}，数据一行不删，
 * 因此 180 天热表 + 5 年历史表同时满足性能与合规。两个数是同一件事的两端，
 * 谁都不能越过谁：热表保留期一旦 ≥ 合规保留期，归档就变成"到期即删"，
 * 校验在启动期直接拒绝，而不是让它悄悄跑起来。</p>
 *
 * @author BlueWhale
 */
@Data
@ConfigurationProperties(prefix = "whale.pay.archive")
public class PayArchiveProperties {

    /** 合规保留下限：1825 天（5 年），仅作为配置校验与容量口径的上界 */
    public static final int COMPLIANCE_FLOOR_DAYS = 1825;

    /** 支付流水保留天数（超过则归档到 pay_transaction_history） */
    private long transactionRetentionDays = 180;

    /** 成功通知任务保留天数（超过则归档到 pay_notify_task_history） */
    private long notifySuccessRetentionDays = 30;

    /** 合规保留天数：历史表数据至少留这么久，超过也不自动删除，只告警提示人工评估 */
    private long complianceRetentionDays = COMPLIANCE_FLOOR_DAYS;

    /** 单批搬迁行数 */
    private int batchSize = 500;

    /** 单次任务最多执行批次数，避免一次归档长时间占用数据库 */
    private int maxBatchesPerRun = 200;

    /**
     * 启动期校验：四组关系任一不成立即拒绝启动。
     *
     * <p>放在启动期而不是运行期：错配的保留期不会让任何请求失败，只会让归档
     * 悄悄搬错量级的数据（甚至搬完就删），跑上几个月才在审计时才被发现。
     * 抛 {@link IllegalStateException} 让配置问题在部署当场暴露。</p>
     */
    @PostConstruct
    public void validate() {
        if (batchSize < 1 || batchSize > 10_000) {
            throw new IllegalStateException(
                    "whale.pay.archive.batch-size 必须在 1..10000 之间，当前 " + batchSize);
        }
        if (maxBatchesPerRun < 1) {
            throw new IllegalStateException(
                    "whale.pay.archive.max-batches-per-run 必须 ≥ 1，当前 " + maxBatchesPerRun);
        }
        if (transactionRetentionDays < 1) {
            throw new IllegalStateException(
                    "whale.pay.archive.transaction-retention-days 必须 ≥ 1，当前 " + transactionRetentionDays);
        }
        if (notifySuccessRetentionDays < 1) {
            throw new IllegalStateException(
                    "whale.pay.archive.notify-success-retention-days 必须 ≥ 1，当前 " + notifySuccessRetentionDays);
        }
        if (complianceRetentionDays < COMPLIANCE_FLOOR_DAYS) {
            throw new IllegalStateException("whale.pay.archive.compliance-retention-days 不得低于合规下限 "
                    + COMPLIANCE_FLOOR_DAYS + " 天，当前 " + complianceRetentionDays);
        }
        if (transactionRetentionDays >= complianceRetentionDays) {
            throw new IllegalStateException("whale.pay.archive.transaction-retention-days("
                    + transactionRetentionDays + ") 必须小于 compliance-retention-days(" + complianceRetentionDays
                    + ")：热表保留期是性能参数，合规保留期是法律下限，相等即等于到期就删");
        }
        if (notifySuccessRetentionDays > transactionRetentionDays) {
            throw new IllegalStateException("whale.pay.archive.notify-success-retention-days("
                    + notifySuccessRetentionDays + ") 不得大于 transaction-retention-days(" + transactionRetentionDays
                    + ")：通知是流水的附属投递证据，不该比流水本身留得更久");
        }
    }
}
