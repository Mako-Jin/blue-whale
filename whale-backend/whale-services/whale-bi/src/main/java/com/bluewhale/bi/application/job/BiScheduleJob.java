package com.bluewhale.bi.application.job;

import com.bluewhale.bi.application.service.BiExportService;
import com.bluewhale.bi.application.service.BiExtractService;
import com.bluewhale.bi.application.service.BiPreAggregateService;
import com.bluewhale.bi.application.service.BiSubscriptionService;
import com.bluewhale.bi.domain.model.BiExtractTask;
import com.bluewhale.bi.domain.model.BiPreAggregate;
import com.bluewhale.bi.domain.model.BiSubscription;
import com.bluewhale.bi.domain.repository.BiExtractTaskRepository;
import com.bluewhale.bi.domain.repository.BiPreAggregateRepository;
import com.bluewhale.bi.domain.repository.BiSubscriptionRepository;
import com.bluewhale.common.jobschedule.ScheduledJob;
import com.bluewhale.common.tenant.TenantContext;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.support.CronExpression;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

import java.time.LocalDateTime;
import java.util.List;

/**
 * BI 调度分发任务：每分钟扫描一次到期的抽取任务、预聚合刷新与订阅推送并执行。
 *
 * <p><b>为什么不是「一个任务一条调度中心记录」</b>：抽取任务、预聚合与订阅都是租户在界面上
 * 随建随改的配置，数量与 cron 都会变；如果每个都往 {@code whale-job} 注册一条，会出现
 * 「改 cron 要同步两套配置」、「删任务要记得反注册」的漂移。因此这里只向调度中心登记一个
 * 固定任务，内部按 {@code cron + last_schedule_at} 自行判定到期。</p>
 *
 * <p><b>多实例不重复执行</b>：到期判定后先用 {@code last_schedule_at} 做 CAS 认领，
 * 只有认领成功的实例才执行；认领失败的实例直接跳过，避免同一 cron 被两个副本各跑一遍。</p>
 *
 * <p><b>租户上下文</b>：调度线程没有网关注入的租户，扫描阶段依赖租户插件「无上下文即不过滤」读到
 * 全部租户；执行前逐条 {@link TenantContext#set(Long)} 绑定，执行后清理，避免串租户。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class BiScheduleJob {

    /** 任务编码（调度中心 {@code job_info.job_code} 引用） */
    public static final String JOB_CODE = "bi.schedule.dispatch";

    private final BiExtractTaskRepository taskRepository;

    private final BiExtractService extractService;

    private final BiPreAggregateRepository aggregateRepository;

    private final BiPreAggregateService preAggregateService;

    private final BiSubscriptionRepository subscriptionRepository;

    private final BiSubscriptionService subscriptionService;

    private final BiExportService exportService;

    /**
     * 分发一次：执行所有到期的抽取、预聚合刷新与订阅推送，清理到期导出文件并回收卡死导出任务。
     *
     * @return 执行摘要（成功/失败计数）
     */
    @ScheduledJob(code = JOB_CODE, cron = "${whale.bi.schedule.dispatch-cron:0 * * * * ?}",
            timeoutSeconds = 1800)
    public String dispatch() {
        LocalDateTime now = LocalDateTime.now().withNano(0);
        int[] extract = dispatchExtract(now);
        int[] aggregate = dispatchAggregate(now);
        int[] subscription = dispatchSubscription(now);
        int purged = purgeExport(now);
        int stale = recoverExportStale(now);
        String summary = "extract=" + extract[0] + "/failed=" + extract[1]
                + ", aggregate=" + aggregate[0] + "/failed=" + aggregate[1]
                + ", subscription=" + subscription[0] + "/failed=" + subscription[1]
                + ", export-purged=" + purged + ", export-stale=" + stale;
        log.info("BI 调度分发完成: {}", summary);
        return summary;
    }

    /**
     * 回收卡在 PENDING/RUNNING 的导出任务。
     *
     * <p>与保留期清理同源：进程重启后任务不会再有人推进，阈值到期统一置为 FAILED，
     * 前端能看到失败原因而不是一直转圈。失败不抛出，避免影响其它分发环节。</p>
     *
     * @param now 当前时刻
     * @return 本轮回收条数
     */
    private int recoverExportStale(LocalDateTime now) {
        try {
            return exportService.recoverStale();
        } catch (RuntimeException exception) {
            log.warn("BI 导出卡死任务回收失败: now={}, reason={}", now, messageOf(exception));
            return 0;
        }
    }

    /**
     * 清理超过保留期的导出任务与文件。
     *
     * <p>跟着每分钟的分发跑而不是单独登记一个日任务：清理本身只查一批到期记录，
     * 成本可忽略；保留期靠配置 {@code whale.bi.export.retention-days} 控制，
     * 不需要在调度中心多维护一条任务。失败不抛出，避免影响其它分发环节。</p>
     *
     * @param now 当前时刻
     * @return 本轮清理条数
     */
    private int purgeExport(LocalDateTime now) {
        try {
            return exportService.purgeExpired();
        } catch (RuntimeException exception) {
            log.warn("BI 导出保留期清理失败: now={}, reason={}", now, messageOf(exception));
            return 0;
        }
    }

    /**
     * 分发抽取任务。
     *
     * @param now 当前时刻
     * @return [执行成功数, 失败数]
     */
    private int[] dispatchExtract(LocalDateTime now) {
        int success = 0;
        int failed = 0;
        List<BiExtractTask> tasks = taskRepository.listSchedulable();
        for (BiExtractTask task : tasks) {
            if (!isDue(task.getCron(), task.getLastScheduleAt(), now)) {
                continue;
            }
            if (!claimTask(task, now)) {
                continue;
            }
            try {
                TenantContext.set(task.getTenantId());
                extractService.runForSchedule(task.getId());
                success++;
            } catch (RuntimeException exception) {
                failed++;
                log.warn("BI 定时抽取失败: taskId={}, tenantId={}, reason={}",
                        task.getId(), task.getTenantId(), messageOf(exception));
            } finally {
                TenantContext.clear();
            }
        }
        return new int[]{success, failed};
    }

    /**
     * 分发预聚合刷新。
     *
     * @param now 当前时刻
     * @return [执行成功数, 失败数]
     */
    private int[] dispatchAggregate(LocalDateTime now) {
        int success = 0;
        int failed = 0;
        List<BiPreAggregate> aggregates = aggregateRepository.listSchedulable();
        for (BiPreAggregate aggregate : aggregates) {
            if (!isDue(aggregate.getCron(), aggregate.getLastScheduleAt(), now)) {
                continue;
            }
            if (!aggregateRepository.claimSchedule(aggregate.getId(), aggregate.getLastScheduleAt(), now)) {
                continue;
            }
            try {
                TenantContext.set(aggregate.getTenantId());
                preAggregateService.refreshForSchedule(aggregate.getId());
                success++;
            } catch (RuntimeException exception) {
                failed++;
                log.warn("BI 定时预聚合刷新失败: id={}, tenantId={}, reason={}",
                        aggregate.getId(), aggregate.getTenantId(), messageOf(exception));
            } finally {
                TenantContext.clear();
            }
        }
        return new int[]{success, failed};
    }

    /**
     * 分发订阅推送。
     *
     * <p>订阅失败只计数并留痕（{@code last_status/last_error} 已在用例里写回），
     * 不抛出：一条订阅配置错不该拖垮同批其它订阅的推送。</p>
     *
     * @param now 当前时刻
     * @return [推送成功数, 失败数]
     */
    private int[] dispatchSubscription(LocalDateTime now) {
        int success = 0;
        int failed = 0;
        List<BiSubscription> subscriptions = subscriptionRepository.listSchedulable();
        for (BiSubscription subscription : subscriptions) {
            if (!isDue(subscription.getCron(), subscription.getLastScheduleAt(), now)) {
                continue;
            }
            if (!subscriptionRepository.claimSchedule(subscription.getId(),
                    subscription.getLastScheduleAt(), now)) {
                continue;
            }
            try {
                TenantContext.set(subscription.getTenantId());
                subscriptionService.sendForSchedule(subscription.getId());
                success++;
            } catch (RuntimeException exception) {
                failed++;
                log.warn("BI 定时订阅推送失败: id={}, tenantId={}, reason={}",
                        subscription.getId(), subscription.getTenantId(), messageOf(exception));
            } finally {
                TenantContext.clear();
            }
        }
        return new int[]{success, failed};
    }

    /**
     * 抢占抽取任务本轮调度。
     *
     * @param task 任务
     * @param now 认领时间
     * @return 抢占成功返回 {@code true}
     */
    private boolean claimTask(BiExtractTask task, LocalDateTime now) {
        return taskRepository.claimSchedule(task.getId(), task.getLastScheduleAt(), now);
    }

    /**
     * 判断 cron 是否到期。
     *
     * <p>从上一次认领时间（从未认领则从「当前时间前一分钟」）起算下一次触发时刻；
     * 该时刻不晚于当前时间即视为到期。这样新建任务不会在配置后立刻跑一次，
     * 只有真正踩到 cron 时间点才会触发。</p>
     *
     * @param cron 表达式
     * @param last 上次认领时间（可空）
     * @param now 当前时刻
     * @return 到期返回 {@code true}
     */
    boolean isDue(String cron, LocalDateTime last, LocalDateTime now) {
        if (!StringUtils.hasText(cron)) {
            return false;
        }
        CronExpression expression;
        try {
            expression = CronExpression.parse(cron.trim());
        } catch (IllegalArgumentException exception) {
            log.warn("BI 调度表达式非法，已跳过: cron={}, reason={}", cron, exception.getMessage());
            return false;
        }
        LocalDateTime base = last == null ? now.minusMinutes(1) : last;
        LocalDateTime next = expression.next(base);
        return next != null && !next.isAfter(now);
    }

    /**
     * 取异常可读信息。
     *
     * @param exception 异常
     * @return 信息
     */
    private String messageOf(RuntimeException exception) {
        String message = exception.getMessage();
        return StringUtils.hasText(message) ? message : exception.getClass().getSimpleName();
    }
}
