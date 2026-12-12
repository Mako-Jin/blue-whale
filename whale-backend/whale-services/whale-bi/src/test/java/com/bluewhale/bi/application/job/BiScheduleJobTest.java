package com.bluewhale.bi.application.job;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * 调度分发到期判定单测。
 *
 * <p>重点覆盖两类误判：新建任务被立刻执行（应为未到期）、每天一次的任务被重复执行。</p>
 *
 * @author BlueWhale
 */
class BiScheduleJobTest {

    /** 被测任务（到期判定不依赖仓储，依赖以 null 传入） */
    private final BiScheduleJob job = new BiScheduleJob(null, null, null, null, null, null, null);

    @Test
    @DisplayName("每分钟任务：从未执行过且当前分钟已到点即到期")
    void shouldBeDueForEveryMinuteCron() {
        LocalDateTime now = LocalDateTime.of(2026, 12, 12, 10, 30, 0);
        assertTrue(job.isDue("0 * * * * ?", null, now));
    }

    @Test
    @DisplayName("每日凌晨任务：上午不会被判定为到期")
    void shouldNotBeDueForDailyCron() {
        LocalDateTime now = LocalDateTime.of(2026, 12, 12, 10, 30, 0);
        assertFalse(job.isDue("0 0 2 * * ?", null, now));
    }

    @Test
    @DisplayName("每日凌晨任务：第二天凌晨到点即到期")
    void shouldBeDueAfterOneDay() {
        LocalDateTime last = LocalDateTime.of(2026, 12, 11, 2, 0, 0);
        LocalDateTime now = LocalDateTime.of(2026, 12, 12, 2, 0, 0);
        assertTrue(job.isDue("0 0 2 * * ?", last, now));
    }

    @Test
    @DisplayName("同一分钟内已认领过则不重复到期")
    void shouldNotBeDueTwiceInSameMinute() {
        LocalDateTime last = LocalDateTime.of(2026, 12, 12, 10, 30, 0);
        assertFalse(job.isDue("0 * * * * ?", last, last));
    }

    @Test
    @DisplayName("非法或空表达式一律跳过")
    void shouldSkipInvalidCron() {
        LocalDateTime now = LocalDateTime.of(2026, 12, 12, 10, 30, 0);
        assertFalse(job.isDue("not-a-cron", null, now));
        assertFalse(job.isDue("", null, now));
        assertFalse(job.isDue(null, null, now));
    }
}
