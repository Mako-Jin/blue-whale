package com.bluewhale.erp.analytics.application.command;

import lombok.Data;

/**
 * 预警计划建议处理命令。
 *
 * @author BlueWhale
 */
@Data
public class AlertPlanHandleCommand {

    /** 操作人 */
    private String operator;

    /** 备注 */
    private String remark;
}
