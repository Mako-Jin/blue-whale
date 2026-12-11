package com.bluewhale.bi.application.command;

import jakarta.validation.constraints.Size;
import lombok.Data;

/**
 * 大屏发布命令。
 *
 * @author BlueWhale
 */
@Data
public class DashboardPublishCommand {

    /** 发布备注 */
    @Size(max = 255, message = "发布备注最多 255 个字符")
    private String remark;
}
