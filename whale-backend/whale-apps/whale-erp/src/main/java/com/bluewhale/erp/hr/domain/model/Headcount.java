package com.bluewhale.erp.hr.domain.model;

import com.bluewhale.erp.common.ErpErrorCode;
import lombok.Data;

/**
 * 人力编制台账聚合。
 *
 * <p>不变量：组织编码与岗位必填；计划编制数为正整数；状态只能是启用或停用，
 * 新建默认启用。在职人数与空缺由应用层按员工档案实时统计，不落库。</p>
 *
 * @author BlueWhale
 */
@Data
public class Headcount {

    /** 主键 */
    private Long id;

    /** 组织编码 */
    private String orgCode;

    /** 岗位名称 */
    private String position;

    /** 计划编制数 */
    private Integer plannedCount;

    /** 状态：ENABLED / DISABLED */
    private String status;

    /** 备注 */
    private String remark;

    /**
     * 新建编制记录，初始为启用。
     *
     * @param orgCode      组织编码
     * @param position     岗位名称
     * @param plannedCount 计划编制数
     * @param remark       备注
     * @return 编制记录
     */
    public static Headcount create(String orgCode, String position, Integer plannedCount, String remark) {
        Headcount headcount = new Headcount();
        headcount.setOrgCode(orgCode);
        headcount.setPosition(position);
        headcount.setPlannedCount(plannedCount);
        headcount.setStatus(HrStatus.HEADCOUNT_ENABLED);
        headcount.setRemark(remark);
        headcount.validate();
        return headcount;
    }

    /**
     * 校验编制信息。
     */
    public void validate() {
        orgCode = requireText(orgCode, "组织编码");
        position = requireText(position, "岗位");
        if (plannedCount == null || plannedCount <= 0) {
            throw ErpErrorCode.exception(ErpErrorCode.HEADCOUNT_INVALID, "计划编制数必须为正整数");
        }
        if (!HrStatus.HEADCOUNT_ENABLED.equals(status) && !HrStatus.HEADCOUNT_DISABLED.equals(status)) {
            throw ErpErrorCode.exception(ErpErrorCode.HEADCOUNT_INVALID,
                    "编制状态只能是 ENABLED 或 DISABLED");
        }
    }

    /**
     * 调整计划编制数与备注。
     *
     * @param plannedCount 计划编制数
     * @param remark       备注
     */
    public void adjust(Integer plannedCount, String remark) {
        this.plannedCount = plannedCount;
        this.remark = remark;
        validate();
    }

    /**
     * 切换启停状态。
     *
     * @param targetStatus 目标状态
     */
    public void changeStatus(String targetStatus) {
        if (!HrStatus.HEADCOUNT_ENABLED.equals(targetStatus)
                && !HrStatus.HEADCOUNT_DISABLED.equals(targetStatus)) {
            throw ErpErrorCode.exception(ErpErrorCode.HEADCOUNT_INVALID,
                    "编制状态只能是 ENABLED 或 DISABLED");
        }
        status = targetStatus;
    }

    /**
     * 判断编制是否启用。
     *
     * @return 启用时为真
     */
    public boolean enabled() {
        return HrStatus.HEADCOUNT_ENABLED.equals(status);
    }

    /**
     * 校验文本非空。
     *
     * @param value 文本
     * @param field 字段名
     * @return 去空格后的文本
     */
    private static String requireText(String value, String field) {
        if (value == null || value.isBlank()) {
            throw ErpErrorCode.exception(ErpErrorCode.HEADCOUNT_INVALID, field + "不能为空");
        }
        return value.trim();
    }
}
