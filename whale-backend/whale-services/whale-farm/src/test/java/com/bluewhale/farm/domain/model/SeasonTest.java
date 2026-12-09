package com.bluewhale.farm.domain.model;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;

import static org.junit.jupiter.api.Assertions.assertEquals;

/**
 * 季节划分单测：按公历月份映射 0 春 / 1 夏 / 2 秋 / 3 冬。
 *
 * @author BlueWhale
 */
class SeasonTest {

    @Test
    @DisplayName("3-5 春、6-8 夏、9-11 秋、12-2 冬")
    void shouldMapMonthsToSeasons() {
        assertEquals(Season.SPRING, Season.of(LocalDateTime.of(2026, 3, 1, 0, 0)));
        assertEquals(Season.SPRING, Season.of(LocalDateTime.of(2026, 5, 31, 23, 59)));
        assertEquals(Season.SUMMER, Season.of(LocalDateTime.of(2026, 6, 1, 0, 0)));
        assertEquals(Season.AUTUMN, Season.of(LocalDateTime.of(2026, 10, 1, 0, 0)));
        assertEquals(Season.WINTER, Season.of(LocalDateTime.of(2026, 12, 1, 0, 0)));
        assertEquals(Season.WINTER, Season.of(LocalDateTime.of(2026, 2, 28, 0, 0)));
    }
}
