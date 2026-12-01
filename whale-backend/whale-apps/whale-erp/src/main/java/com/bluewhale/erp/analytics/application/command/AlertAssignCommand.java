package com.bluewhale.erp.analytics.application.command;

import lombok.Data;

/**
 * 预警事件指派命令。
 *
 * @author BlueWhale
 */
@Data
public class AlertAssignCommand {

    /** 负责人 */
    private String assignee;

    /** 指派人 */
    private String operator;
}
