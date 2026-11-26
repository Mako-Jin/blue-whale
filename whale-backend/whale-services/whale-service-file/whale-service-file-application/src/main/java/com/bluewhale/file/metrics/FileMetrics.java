package com.bluewhale.file.metrics;

import com.bluewhale.file.domain.storage.ChunkUploadStore;
import com.bluewhale.file.domain.storage.StoragePluginCatalog;
import com.bluewhale.file.domain.storage.StoragePluginInfo;
import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.DistributionSummary;
import io.micrometer.core.instrument.Gauge;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Timer;
import org.springframework.stereotype.Component;

import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicLong;

/**
 * 文件服务业务指标。
 *
 * <p>暴露上传、下载、回收站恢复、配额锁等待与存储插件状态；Prometheus 侧指标名分别为
 * {@code file_upload_total}、{@code file_upload_size_bytes}、{@code file_upload_duration_seconds}、
 * {@code file_download_total}、{@code file_download_size_bytes}、{@code file_download_duration_seconds}、
 * {@code file_recycle_restore_total}、{@code file_quota_lock_seconds}、
 * {@code file_chunk_session_active} 与 {@code file_storage_plugin_active}。</p>
 *
 * <p>标签只使用低基数值（上传模式、结果、存储类型），不放 bucket / contentType / 文件名，
 * 避免 Prometheus 时间序列膨胀。</p>
 *
 * @author BlueWhale
 */
@Component
public class FileMetrics {

    /** 上传指标名 */
    private static final String UPLOAD = "file.upload";

    /** 下载指标名 */
    private static final String DOWNLOAD = "file.download";

    /** 回收站恢复指标名 */
    private static final String RESTORE = "file.recycle.restore";

    /** 回收站到期清理指标名 */
    private static final String PURGE = "file.recycle.purged";

    /** 孤儿对象对账指标名 */
    private static final String ORPHAN_RECONCILE = "file.orphan.reconcile";

    /** 分享创建指标名 */
    private static final String SHARE_CREATE = "file.share.create";

    /** 分享下载指标名 */
    private static final String SHARE_DOWNLOAD = "file.share.download";

    /** 配额告警次数指标名 */
    private static final String QUOTA_ALERT = "file.quota.alert";

    private final MeterRegistry registry;

    /** 最近一轮对账发现的孤儿对象数（存储有、元数据无） */
    private final AtomicLong orphanObjects = new AtomicLong();

    /** 最近一轮对账发现的悬空元数据数（元数据有、存储无） */
    private final AtomicLong danglingMetadata = new AtomicLong();

    /** 最近一次采样的租户已用字节数 */
    private final AtomicLong tenantQuotaUsed = new AtomicLong();

    /** 最近一次采样的租户配额字节数 */
    private final AtomicLong tenantQuotaLimit = new AtomicLong();

    /** 最近一次采样的单桶最大已用字节数 */
    private final AtomicLong bucketQuotaUsed = new AtomicLong();

    /** 最近一次采样的单桶配额字节数 */
    private final AtomicLong bucketQuotaLimit = new AtomicLong();

    /**
     * 注册业务指标与状态直读 Gauge。
     *
     * @param registry Micrometer 注册中心
     * @param chunkUploadStore 分片暂存端口（活跃会话数）
     * @param storagePluginCatalog 存储插件目录（活动插件）
     */
    public FileMetrics(MeterRegistry registry, ChunkUploadStore chunkUploadStore,
                       StoragePluginCatalog storagePluginCatalog) {
        this.registry = registry;
        Gauge.builder("file.chunk.session.active", chunkUploadStore, ChunkUploadStore::sessionCount)
                .description("分片上传暂存目录中的活跃会话数量")
                .register(registry);
        for (StoragePluginInfo plugin : storagePluginCatalog.plugins()) {
            String type = plugin.type();
            Gauge.builder("file.storage.plugin.active", () -> type.equals(storagePluginCatalog.activeType()) ? 1d : 0d)
                    .description("存储插件是否为当前活动插件（1 活动 / 0 非活动）")
                    .tag("type", type)
                    .register(registry);
        }
        Gauge.builder("file.orphan.objects", orphanObjects, AtomicLong::get)
                .description("最近一轮对账发现的孤儿对象数（存储有、元数据无）")
                .register(registry);
        Gauge.builder("file.orphan.metadata", danglingMetadata, AtomicLong::get)
                .description("最近一轮对账发现的悬空元数据数（元数据有、存储无）")
                .register(registry);
        /* 配额用量按「最近一次采样」上报，Prometheus 侧按时间点连成趋势。
           标签不含 tenantId/bucket：一个实例服务多个租户，高基数标签会把时序打爆。 */
        Gauge.builder("file.quota.used.bytes", tenantQuotaUsed, AtomicLong::get)
                .description("最近一次采样的租户已用字节数")
                .tag("dimension", "tenant")
                .register(registry);
        Gauge.builder("file.quota.limit.bytes", tenantQuotaLimit, AtomicLong::get)
                .description("最近一次采样的租户配额字节数（0 不限）")
                .tag("dimension", "tenant")
                .register(registry);
        Gauge.builder("file.quota.used.bytes", bucketQuotaUsed, AtomicLong::get)
                .description("最近一次采样的单桶最大已用字节数")
                .tag("dimension", "bucket")
                .register(registry);
        Gauge.builder("file.quota.limit.bytes", bucketQuotaLimit, AtomicLong::get)
                .description("最近一次采样的单桶配额字节数（0 不限）")
                .tag("dimension", "bucket")
                .register(registry);
    }

    /**
     * 记录一次配额用量采样（个人维度不计入趋势：按用户高基数会产生大量时序）
     *
     * @param tenantUsed 租户已用字节数
     * @param tenantLimit 租户配额字节数
     * @param bucketUsed 单桶最大已用字节数
     * @param bucketLimit 单桶配额字节数
     */
    public void recordQuotaUsage(long tenantUsed, long tenantLimit, long bucketUsed, long bucketLimit) {
        tenantQuotaUsed.set(tenantUsed);
        tenantQuotaLimit.set(tenantLimit);
        bucketQuotaUsed.set(bucketUsed);
        bucketQuotaLimit.set(bucketLimit);
    }

    /**
     * 记录一次配额阈值告警
     *
     * @param dimension 维度：tenant / bucket
     * @param level 级别：warn / critical
     */
    public void recordQuotaAlert(String dimension, String level) {
        Counter.builder(QUOTA_ALERT)
                .description("配额阈值（80%/95%）告警次数")
                .tag("dimension", dimension)
                .tag("level", level)
                .register(registry)
                .increment();
    }

    /**
     * 记录一次上传。
     *
     * @param mode 上传模式：multipart / chunk / rapid
     * @param bytes 文件字节数
     * @param nanos 耗时（纳秒）
     * @param result 结果：success / failure / miss
     */
    public void recordUpload(String mode, long bytes, long nanos, String result) {
        Counter.builder(UPLOAD)
                .description("文件上传次数")
                .tag("mode", mode)
                .tag("result", result)
                .register(registry)
                .increment();
        if ("miss".equals(result)) {
            // 秒传未命中没有实际上传动作，不记录耗时与字节数，避免污染分布
            return;
        }
        Timer.builder(UPLOAD + ".duration")
                .description("文件上传耗时")
                .tag("mode", mode)
                .publishPercentileHistogram()
                .register(registry)
                .record(nanos, TimeUnit.NANOSECONDS);
        if ("success".equals(result)) {
            DistributionSummary.builder(UPLOAD + ".size")
                    .description("文件上传字节数")
                    .baseUnit("bytes")
                    .tag("mode", mode)
                    .register(registry)
                    .record(bytes);
        }
    }

    /**
     * 记录一次下载/预览内容读取。
     *
     * @param bytes 文件字节数
     * @param nanos 打开内容流耗时（纳秒）
     */
    public void recordDownload(long bytes, long nanos) {
        Counter.builder(DOWNLOAD)
                .description("文件下载/预览次数")
                .register(registry)
                .increment();
        Timer.builder(DOWNLOAD + ".duration")
                .description("文件内容流打开耗时")
                .publishPercentileHistogram()
                .register(registry)
                .record(nanos, TimeUnit.NANOSECONDS);
        DistributionSummary.builder(DOWNLOAD + ".size")
                .description("文件下载字节数")
                .baseUnit("bytes")
                .register(registry)
                .record(bytes);
    }

    /**
     * 记录一次回收站恢复。
     *
     * @param success 是否成功（含幂等已恢复）
     */
    public void recordRestore(boolean success) {
        Counter.builder(RESTORE)
                .description("回收站文件恢复次数")
                .tag("result", success ? "success" : "failure")
                .register(registry)
                .increment();
    }

    /**
     * 记录一次回收站到期物理清理。
     *
     * @param success 单条记录是否清理成功（物理对象删除 + 元数据物理删除）
     */
    public void recordPurge(boolean success) {
        Counter.builder(PURGE)
                .description("回收站到期物理清理条数")
                .tag("result", success ? "success" : "failure")
                .register(registry)
                .increment();
    }

    /**
     * 记录一轮孤儿对象对账结果。
     *
     * @param orphans 孤儿对象数（存储有、元数据无）
     * @param dangling 悬空元数据数（元数据有、存储无）
     * @param success 本轮对账是否成功完成
     */
    public void recordOrphanReconcile(long orphans, long dangling, boolean success) {
        orphanObjects.set(orphans);
        danglingMetadata.set(dangling);
        Counter.builder(ORPHAN_RECONCILE)
                .description("孤儿对象对账执行次数")
                .tag("result", success ? "success" : "failure")
                .register(registry)
                .increment();
    }

    /**
     * 记录一次分享链接创建。
     *
     * @param success 是否创建成功
     */
    public void recordShareCreate(boolean success) {
        Counter.builder(SHARE_CREATE)
                .description("文件分享链接创建次数")
                .tag("result", success ? "success" : "failure")
                .register(registry)
                .increment();
    }

    /**
     * 记录一次凭分享链接打开内容。
     *
     * @param success 是否成功打开（次数耗尽、对象读取失败计失败）
     */
    public void recordShareDownload(boolean success) {
        Counter.builder(SHARE_DOWNLOAD)
                .description("凭分享链接下载次数")
                .tag("result", success ? "success" : "failure")
                .register(registry)
                .increment();
    }
}
