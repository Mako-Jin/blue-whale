package com.bluewhale.erp.analytics.application.command;

import lombok.Data;

/**
 * 预警转计划建议创建命令。
 *
 * @author BlueWhale
 */
@Data
public class AlertPlanCreateCommand {

    /** 操作人 */
    private String operator;

    /** 备注 */
    private String remark;
}
