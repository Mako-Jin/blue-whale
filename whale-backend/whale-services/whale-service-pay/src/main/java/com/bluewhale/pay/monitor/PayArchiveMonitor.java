package com.bluewhale.pay.monitor;

import com.bluewhale.pay.config.PayArchiveProperties;
import com.bluewhale.pay.mapper.PayArchiveMapper;
import io.micrometer.core.instrument.Gauge;
import io.micrometer.core.instrument.MeterRegistry;
import lombok.extern.slf4j.Slf4j;
import net.javacrumbs.shedlock.spring.annotation.SchedulerLock;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.concurrent.atomic.AtomicLong;
import java.util.function.LongSupplier;

/**
 * 支付归档可观测性（{@code pay.archive.*}），把「归档只在日志里存在」补成指标 + 告警。
 *
 * <p><b>为什么这几个指标必须存在：</b>归档是无人值守的后台作业，它的失败形态是
 * 「什么都不发生」——热表继续涨、日志里一条 ERROR 被淹没、直到某天凌晨的慢查询暴增
 * 才有人回头看。所以这里把三件事暴露成可告警的正数：</p>
 *
 * <ul>
 *   <li>{@code pay.archive.stale.days}：距上次<b>完整成功</b>多少天。
 *       {@code -1} 表示本进程启动后从未成功（部署后首轮 3 点归档之前就是这个值），
 *       告警规则必须排除该值，否则每次发版都会假报。断流即「调度没触发」或「一直失败」。</li>
 *   <li>{@code pay.archive.hot.backlog{table}}：热表里已过保留期、还没搬走的行数。
 *       持续为正说明单轮归档追不上写入，或 {@code max-batches-per-run} 被顶穿。</li>
 *   <li>{@code pay.archive.history.rows{table}} / {@code .overdue{table}}：归档表容量，
 *       以及已超出合规保留期（默认 5 年）的行数。<b>超期不自动删</b>——支付流水是
 *       资金证据，物理清理必须走人工评估，指标只负责把「该评估了」说出来。</li>
 * </ul>
 *
 * <p><b>为什么计数查询走定时任务而不是 Gauge 回调：</b>{@code COUNT(*)} 在百万行表上是
 * 秒级扫描，而 Prometheus 15 秒抓一次；把查询放进回调等于让监控自己压垮数据库。
 * 定时刷新 + {@link AtomicLong} 快照把抓取频率与查询频率彻底解耦（沿用
 * {@code AuditArchiveBacklogGauge} 的既有取舍）。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Component
public class PayArchiveMonitor {

    /** 指标标签：支付/退款流水 */
    public static final String TABLE_TRANSACTION = "transaction";

    /** 指标标签：业务通知任务 */
    public static final String TABLE_NOTIFY_TASK = "notify_task";

    /** 从未成功 / 尚未刷新时的指标值（Prometheus 中可据此区分「没数据」与「真是 0」） */
    public static final long UNINITIALIZED = -1L;

    private final PayArchiveMapper payArchiveMapper;

    private final PayArchiveProperties properties;

    private final MeterRegistry meterRegistry;

    /** 热表积压：已过保留期未搬迁的行数 */
    private final AtomicLong backlogTransaction = new AtomicLong(UNINITIALIZED);

    private final AtomicLong backlogNotifyTask = new AtomicLong(UNINITIALIZED);

    /** 归档表容量：总行数 */
    private final AtomicLong historyTransaction = new AtomicLong(UNINITIALIZED);

    private final AtomicLong historyNotifyTask = new AtomicLong(UNINITIALIZED);

    /** 归档表超期：已过合规保留期的行数（只告警，不删） */
    private final AtomicLong historyOverdueTransaction = new AtomicLong(UNINITIALIZED);

    private final AtomicLong historyOverdueNotifyTask = new AtomicLong(UNINITIALIZED);

    /** 上次完整成功时刻（毫秒）；{@code 0} 表示本进程内从未成功 */
    private final AtomicLong lastSuccessAtMillis = new AtomicLong(0L);

    /**
     * 注册指标并保存查询依赖
     *
     * @param payArchiveMapper 归档 Mapper（积压 / 容量查询）
     * @param properties       归档配置（提供保留期与合规保留期）
     * @param meterRegistry    指标注册表
     */
    public PayArchiveMonitor(PayArchiveMapper payArchiveMapper, PayArchiveProperties properties,
                             MeterRegistry meterRegistry) {
        this.payArchiveMapper = payArchiveMapper;
        this.properties = properties;
        this.meterRegistry = meterRegistry;
        /* Gauge 用「持有本对象引用 + 函数」的重载而不是 Supplier lambda：
           Gauge 对 lambda 只持弱引用，被回收后指标会静默变成 NaN。 */
        Gauge.builder("pay.archive.stale.days", this, PayArchiveMonitor::staleDays)
                .description("距上次完整成功归档的天数（-1=本进程内从未成功）")
                .register(meterRegistry);
        register("pay.archive.hot.backlog", backlogTransaction, TABLE_TRANSACTION,
                "热表中已过保留期但尚未归档的支付流水行数");
        register("pay.archive.hot.backlog", backlogNotifyTask, TABLE_NOTIFY_TASK,
                "热表中已过保留期但尚未归档的成功通知行数");
        register("pay.archive.history.rows", historyTransaction, TABLE_TRANSACTION,
                "支付流水归档表总行数");
        register("pay.archive.history.rows", historyNotifyTask, TABLE_NOTIFY_TASK,
                "通知归档表总行数");
        register("pay.archive.history.overdue", historyOverdueTransaction, TABLE_TRANSACTION,
                "支付流水归档表中已超合规保留期的行数（不自动删除，需人工评估）");
        register("pay.archive.history.overdue", historyOverdueNotifyTask, TABLE_NOTIFY_TASK,
                "通知归档表中已超合规保留期的行数（不自动删除，需人工评估）");
    }

    /**
     * 注册一个「按表分标签」的持有型 Gauge
     *
     * @param name        指标名
     * @param value       值容器
     * @param table       表标签
     * @param description 指标说明
     */
    private void register(String name, AtomicLong value, String table, String description) {
        Gauge.builder(name, value, AtomicLong::doubleValue)
                .tag("table", table)
                .description(description)
                .register(meterRegistry);
    }

    /**
     * 记录一轮归档搬走了多少行
     *
     * @param table 表标签，见 {@link #TABLE_TRANSACTION} / {@link #TABLE_NOTIFY_TASK}
     * @param rows  搬迁行数
     */
    public void recordArchived(String table, int rows) {
        meterRegistry.counter("pay.archive.rows", "table", table).increment(rows);
    }

    /**
     * 记录一轮归档失败
     *
     * @param table 表标签
     */
    public void recordFailure(String table) {
        meterRegistry.counter("pay.archive.failures", "table", table).increment();
    }

    /**
     * 记录一轮归档完整成功（两个阶段都没抛异常）
     *
     * <p>「完整」是刻意的：只搬走流水、通知阶段失败时数据并没有全部归位，
     * 不该刷新成功时间，否则断流告警永远不会响。</p>
     */
    public void recordSuccess() {
        lastSuccessAtMillis.set(System.currentTimeMillis());
    }

    /**
     * 距上次完整成功的天数
     *
     * @return 天数；本进程内从未成功返回 {@link #UNINITIALIZED}（-1）
     */
    public long staleDays() {
        long last = lastSuccessAtMillis.get();
        if (last <= 0L) {
            return UNINITIALIZED;
        }
        // 时钟回拨可能算出负数：当作刚成功，不制造假告警
        return Math.max(Duration.ofMillis(System.currentTimeMillis() - last).toDays(), 0L);
    }

    /**
     * 热表积压合计（概览告警用）
     *
     * <p>两个标签值相加：概览只关心「有多少行该搬没搬」，不区分流水与通知。
     * 尚未刷新过的 {@link #UNINITIALIZED} 按 0 计，避免概览把「没数」显示成一个负数。</p>
     *
     * @return 积压合计行数
     */
    public long hotBacklogTotal() {
        return nonNegative(backlogTransaction.get()) + nonNegative(backlogNotifyTask.get());
    }

    /**
     * 刷新热表积压（默认每 10 分钟一次，走 create_time 索引）
     */
    @Scheduled(cron = "${whale.pay.archive.backlog-cron:0 */10 * * * ?}")
    @SchedulerLock(name = "pay-archive-backlog", lockAtMostFor = "5m")
    public void refreshBacklog() {
        LocalDateTime transactionCutoff = cutoff(properties.getTransactionRetentionDays());
        LocalDateTime notifyCutoff = cutoff(properties.getNotifySuccessRetentionDays());
        setOrKeep(backlogTransaction, () -> payArchiveMapper.countTransactionBacklog(transactionCutoff),
                "pay.archive.hot.backlog{table=transaction}");
        setOrKeep(backlogNotifyTask, () -> payArchiveMapper.countNotifyTaskBacklog(notifyCutoff),
                "pay.archive.hot.backlog{table=notify_task}");
    }

    /**
     * 刷新归档表容量与超期行数（默认每小时一次：{@code COUNT(*)} 是无谓词扫描，
     * 频次必须低于积压查询，否则监控自己就成了慢查询来源）
     */
    @Scheduled(cron = "${whale.pay.archive.capacity-cron:0 20 * * * ?}")
    @SchedulerLock(name = "pay-archive-capacity", lockAtMostFor = "10m")
    public void refreshCapacity() {
        LocalDateTime complianceCutoff = cutoff(properties.getComplianceRetentionDays());
        setOrKeep(historyTransaction, payArchiveMapper::countTransactionHistory,
                "pay.archive.history.rows{table=transaction}");
        setOrKeep(historyNotifyTask, payArchiveMapper::countNotifyTaskHistory,
                "pay.archive.history.rows{table=notify_task}");
        setOrKeep(historyOverdueTransaction,
                () -> payArchiveMapper.countTransactionHistoryOverdue(complianceCutoff),
                "pay.archive.history.overdue{table=transaction}");
        setOrKeep(historyOverdueNotifyTask,
                () -> payArchiveMapper.countNotifyTaskHistoryOverdue(complianceCutoff),
                "pay.archive.history.overdue{table=notify_task}");
    }

    /**
     * 算保留期截止时刻
     *
     * @param days 保留天数
     * @return 早于该时刻的数据视为过期
     */
    private LocalDateTime cutoff(long days) {
        return LocalDateTime.now().minusDays(Math.max(days, 0L));
    }

    /**
     * 查询并写入快照；查询失败沿用上次值（指标断更比指标错更糟：错值会误触发清理动作）
     *
     * @param target 值容器
     * @param query  查询
     * @param metric 指标名（仅用于日志）
     */
    private void setOrKeep(AtomicLong target, LongSupplier query, String metric) {
        try {
            target.set(query.getAsLong());
        } catch (RuntimeException e) {
            log.warn("归档指标刷新失败，沿用上次值: metric={}, reason={}", metric, e.getMessage());
        }
    }

    /**
     * 未初始化值归零
     *
     * @param value 指标值
     * @return 非负值
     */
    private long nonNegative(long value) {
        return value < 0L ? 0L : value;
    }
}
