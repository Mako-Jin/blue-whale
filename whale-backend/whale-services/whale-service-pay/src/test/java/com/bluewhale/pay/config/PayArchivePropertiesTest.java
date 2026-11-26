package com.bluewhale.pay.config;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * {@link PayArchiveProperties} 启动期校验：保留期关系一旦错配，归档会静默搬错量级的数据，
 * 因此每条规则都必须当场拒绝启动。
 *
 * @author BlueWhale
 */
class PayArchivePropertiesTest {

    /**
     * 默认值必须自洽（否则任何环境都起不来）
     */
    @Test
    @DisplayName("默认配置通过校验")
    void defaultsShouldPass() {
        assertDoesNotThrow(new PayArchiveProperties()::validate);
    }

    /**
     * 热表保留期触到合规下限：等于「到期就删」，必须拒绝
     */
    @Test
    @DisplayName("热表保留期不得大于等于合规保留期")
    void shouldRejectRetentionReachingCompliance() {
        PayArchiveProperties properties = new PayArchiveProperties();
        properties.setTransactionRetentionDays(properties.getComplianceRetentionDays());

        IllegalStateException ex = assertThrows(IllegalStateException.class, properties::validate);
        assertTrue(ex.getMessage().contains("compliance-retention-days"), ex.getMessage());
    }

    /**
     * 合规保留期被改小到 5 年以下：违反法定下限
     */
    @Test
    @DisplayName("合规保留期不得低于 5 年")
    void shouldRejectComplianceBelowFloor() {
        PayArchiveProperties properties = new PayArchiveProperties();
        properties.setComplianceRetentionDays(365L);
        properties.setTransactionRetentionDays(180L);

        IllegalStateException ex = assertThrows(IllegalStateException.class, properties::validate);
        assertTrue(ex.getMessage().contains("1825"), ex.getMessage());
    }

    /**
     * 通知比流水留得久：通知是流水的附属证据，顺序反了说明配置抄错了
     */
    @Test
    @DisplayName("通知保留期不得大于流水保留期")
    void shouldRejectNotifyRetentionLongerThanTransaction() {
        PayArchiveProperties properties = new PayArchiveProperties();
        properties.setNotifySuccessRetentionDays(properties.getTransactionRetentionDays() + 1);

        IllegalStateException ex = assertThrows(IllegalStateException.class, properties::validate);
        assertTrue(ex.getMessage().contains("notify-success-retention-days"), ex.getMessage());
    }

    /**
     * 批次为 0：归档永远不搬任何东西，却每天都在"成功"
     */
    @Test
    @DisplayName("批次大小与轮次上限必须为正")
    void shouldRejectNonPositiveBatching() {
        PayArchiveProperties zeroBatch = new PayArchiveProperties();
        zeroBatch.setBatchSize(0);
        assertThrows(IllegalStateException.class, zeroBatch::validate);

        PayArchiveProperties zeroRounds = new PayArchiveProperties();
        zeroRounds.setMaxBatchesPerRun(0);
        assertThrows(IllegalStateException.class, zeroRounds::validate);

        PayArchiveProperties hugeBatch = new PayArchiveProperties();
        hugeBatch.setBatchSize(20_000);
        assertThrows(IllegalStateException.class, hugeBatch::validate);
    }

    /**
     * 保留期为 0 或负数：会把刚写进来的流水立刻搬走
     */
    @Test
    @DisplayName("保留天数必须为正")
    void shouldRejectNonPositiveRetention() {
        PayArchiveProperties zeroTransaction = new PayArchiveProperties();
        zeroTransaction.setTransactionRetentionDays(0L);
        assertThrows(IllegalStateException.class, zeroTransaction::validate);

        PayArchiveProperties zeroNotify = new PayArchiveProperties();
        zeroNotify.setNotifySuccessRetentionDays(0L);
        assertThrows(IllegalStateException.class, zeroNotify::validate);
    }
}
