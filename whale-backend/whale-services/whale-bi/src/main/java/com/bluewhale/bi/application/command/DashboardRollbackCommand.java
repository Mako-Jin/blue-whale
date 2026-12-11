package com.bluewhale.bi.application.command;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

/**
 * 大屏回滚命令：回滚 = 复制旧快照新建版本，不修改历史版本。
 *
 * @author BlueWhale
 */
@Data
public class DashboardRollbackCommand {

    /** 目标版本号 */
    @NotNull(message = "版本号不能为空")
    @Min(value = 1, message = "版本号最小为 1")
    private Integer versionNo;
}
