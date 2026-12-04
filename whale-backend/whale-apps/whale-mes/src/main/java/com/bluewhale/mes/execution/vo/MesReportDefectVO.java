package com.bluewhale.mes.execution.vo;

import lombok.Data;

import java.math.BigDecimal;

/**
 * 报工不良明细视图。
 *
 * <p>只读回显：报工是追加式记账，提交后不可改，所以这里不带任何写操作入口。
 * 缺陷名称取的是报工当时的快照（{@code mes_ex_report_defect.defect_name}），
 * 不是从缺陷码主数据实时 join——主数据后来改过名，历史单子仍应显示当时那个名字。</p>
 *
 * @author BlueWhale
 */
@Data
public class MesReportDefectVO {

    /** 缺陷编码 */
    private String defectCode;

    /** 缺陷名称（报工当时的快照） */
    private String defectName;

    /** 不良数量 */
    private BigDecimal quantity;
}
