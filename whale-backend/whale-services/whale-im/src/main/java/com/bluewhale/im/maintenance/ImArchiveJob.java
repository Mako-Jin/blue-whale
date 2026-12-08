package com.bluewhale.im.maintenance;

import com.bluewhale.common.jobschedule.ScheduledJob;
import com.bluewhale.im.mapper.ImAgentRunMapper;
import com.bluewhale.im.mapper.ImMessageMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.List;

/**
 * 热表归档任务：把超期的消息与智能体运行记录搬到同构归档表。
 *
 * <p>{@code im_message} 与 {@code im_agent_run} 是只增不减的表，{@code tool_trace_json}
 * 与消息体都会持续膨胀。这里按 {@code create_time} 分批搬迁：
 * 先复制到归档表，再物理删除热表行；每批独立提交，避免长事务锁表。</p>
 *
 * <p><b>默认关闭</b>：归档会改变历史消息的可查询范围，必须由部署方显式打开并确认保留期。
 * 归档表仍可查询，只是不再走在线历史接口。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Component
public class ImArchiveJob {

    /** 单次任务最多搬迁的批数，防止异常数据导致任务长时间占用连接 */
    private static final int MAX_BATCHES_PER_RUN = 100;

    private final ImMessageMapper messageMapper;

    private final ImAgentRunMapper runMapper;

    private final boolean enabled;

    private final int retentionDays;

    private final int batchSize;

    /**
     * 构造归档任务。
     *
     * @param messageMapper 消息 Mapper
     * @param runMapper     运行记录 Mapper
     * @param enabled       是否启用
     * @param retentionDays 保留天数（早于 now - retentionDays 的数据可归档）
     * @param batchSize     单批条数
     */
    public ImArchiveJob(ImMessageMapper messageMapper, ImAgentRunMapper runMapper,
                        @Value("${whale.im.archive.enabled:false}") boolean enabled,
                        @Value("${whale.im.archive.retention-days:90}") int retentionDays,
                        @Value("${whale.im.archive.batch-size:500}") int batchSize) {
        this.messageMapper = messageMapper;
        this.runMapper = runMapper;
        this.enabled = enabled;
        this.retentionDays = Math.max(1, retentionDays);
        this.batchSize = Math.max(1, batchSize);
    }

    /**
     * 执行一次归档。
     *
     * @return 执行摘要（两类记录的搬迁条数）
     */
    @ScheduledJob(code = "im.archive", cron = "${whale.im.archive.cron:0 30 3 * * ?}",
            timeoutSeconds = 600)
    public String archive() {
        if (!enabled) {
            return "skipped: im archive disabled";
        }
        LocalDateTime cutoff = LocalDateTime.now().minusDays(retentionDays);
        int runs = archiveAgentRuns(cutoff);
        int messages = archiveMessages(cutoff);
        if (runs + messages > 0) {
            log.info("IM 热表归档完成: cutoff={}, agentRuns={}, messages={}", cutoff, runs, messages);
        }
        return "agentRuns=" + runs + ", messages=" + messages;
    }

    /**
     * 分批归档智能体运行记录。
     *
     * @param cutoff 截止时间
     * @return 搬迁条数
     */
    private int archiveAgentRuns(LocalDateTime cutoff) {
        int total = 0;
        for (int batch = 0; batch < MAX_BATCHES_PER_RUN; batch++) {
            List<Long> ids = runMapper.selectArchivableIds(cutoff, batchSize);
            if (ids.isEmpty()) {
                break;
            }
            runMapper.archiveByIds(ids);
            runMapper.deleteByIds(ids);
            total += ids.size();
            if (ids.size() < batchSize) {
                break;
            }
        }
        return total;
    }

    /**
     * 分批归档消息。
     *
     * @param cutoff 截止时间
     * @return 搬迁条数
     */
    private int archiveMessages(LocalDateTime cutoff) {
        int total = 0;
        for (int batch = 0; batch < MAX_BATCHES_PER_RUN; batch++) {
            List<Long> ids = messageMapper.selectArchivableIds(cutoff, batchSize);
            if (ids.isEmpty()) {
                break;
            }
            messageMapper.archiveByIds(ids);
            messageMapper.deleteByIds(ids);
            total += ids.size();
            if (ids.size() < batchSize) {
                break;
            }
        }
        return total;
    }
}
