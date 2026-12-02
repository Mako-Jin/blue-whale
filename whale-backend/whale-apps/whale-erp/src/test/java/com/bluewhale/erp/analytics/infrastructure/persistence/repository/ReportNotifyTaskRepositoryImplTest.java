package com.bluewhale.erp.analytics.infrastructure.persistence.repository;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * 通知任务关键字分词单元测试。
 *
 * @author BlueWhale
 */
class ReportNotifyTaskRepositoryImplTest {

    @Test
    @DisplayName("空格/制表符分割为多个检索词并去重")
    void shouldSplitKeywordByWhitespace() {
        assertEquals(List.of("销售", "日报"), ReportNotifyTaskRepositoryImpl.keywordTokens(" 销售\t日报  销售 "));
    }

    @Test
    @DisplayName("空关键字返回空集合")
    void shouldReturnEmptyTokensForBlankKeyword() {
        assertTrue(ReportNotifyTaskRepositoryImpl.keywordTokens(null).isEmpty());
        assertTrue(ReportNotifyTaskRepositoryImpl.keywordTokens("   ").isEmpty());
    }

    @Test
    @DisplayName("检索词最多保留 8 个")
    void shouldLimitTokens() {
        assertEquals(8, ReportNotifyTaskRepositoryImpl.keywordTokens("a b c d e f g h i j").size());
    }
}
