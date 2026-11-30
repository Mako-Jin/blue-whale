package com.bluewhale.erp.hr.application.view;

import com.bluewhale.erp.hr.domain.model.Headcount;
import lombok.Data;

/**
 * 编制视图（含在职人数与空缺）。
 *
 * @author BlueWhale
 */
@Data
public class HeadcountView {

    /** 主键 */
    private Long id;

    /** 组织编码 */
    private String orgCode;

    /** 岗位名称 */
    private String position;

    /** 计划编制数 */
    private Integer plannedCount;

    /** 在职人数 */
    private Integer actualCount;

    /** 空缺（计划编制 - 在职人数，负数表示超编） */
    private Integer vacancy;

    /** 状态 */
    private String status;

    /** 备注 */
    private String remark;

    /**
     * 由领域对象与在职人数构建视图。
     *
     * @param headcount   编制记录
     * @param actualCount 在职人数
     * @return 视图
     */
    public static HeadcountView of(Headcount headcount, int actualCount) {
        HeadcountView view = new HeadcountView();
        view.setId(headcount.getId());
        view.setOrgCode(headcount.getOrgCode());
        view.setPosition(headcount.getPosition());
        view.setPlannedCount(headcount.getPlannedCount());
        view.setActualCount(actualCount);
        view.setVacancy(headcount.getPlannedCount() - actualCount);
        view.setStatus(headcount.getStatus());
        view.setRemark(headcount.getRemark());
        return view;
    }
}
