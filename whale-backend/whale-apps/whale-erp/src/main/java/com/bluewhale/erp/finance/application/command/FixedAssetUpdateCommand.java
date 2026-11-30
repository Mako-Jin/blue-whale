package com.bluewhale.erp.finance.application.command;

import lombok.Data;

/**
 * 固定资产基础信息修改命令（不改原值与折旧进度）。
 *
 * @author BlueWhale
 */
@Data
public class FixedAssetUpdateCommand {

    /** 资产名称 */
    private String name;

    /** 资产类别 */
    private String category;

    /** 使用部门 */
    private String department;

    /** 存放地点 */
    private String location;

    /** 备注 */
    private String remark;
}
