package com.bluewhale.erp.common;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

/**
 * 报表异步导出配置（前缀 {@code whale.erp.report-export}）。
 *
 * @author BlueWhale
 */
@Data
@Component
@ConfigurationProperties(prefix = "whale.erp.report-export")
public class ReportExportProperties {

    /** 导出任务与文件保留天数；{@code <=0} 表示关闭过期清理 */
    private long retentionDays = 7L;

    /** 单次清理最大任务数 */
    private int cleanupBatchSize = 200;
}
