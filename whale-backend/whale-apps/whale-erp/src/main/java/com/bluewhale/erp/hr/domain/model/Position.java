package com.bluewhale.erp.hr.domain.model;

import com.bluewhale.erp.common.ErpErrorCode;
import lombok.Data;

import java.util.Locale;
import java.util.regex.Pattern;

/**
 * 岗位职级主数据聚合。
 *
 * <p>不变量：编码必填且为 2–32 位大写字母/数字/下划线并以字母开头（入库统一转大写），
 * 租户内唯一（仓储唯一键保证）；名称与职级必填；序列与所属组织可空；
 * 状态只能是启用或停用，新建默认启用。编码建档后不可修改。</p>
 *
 * @author BlueWhale
 */
@Data
public class Position {

    /** 编码格式 */
    private static final Pattern CODE_PATTERN = Pattern.compile("^[A-Z][A-Z0-9_]{1,31}$");

    /** 主键 */
    private Long id;

    /** 岗位编码 */
    private String positionCode;

    /** 岗位名称 */
    private String positionName;

    /** 职级 */
    private String jobLevel;

    /** 职级序列 */
    private String jobFamily;

    /** 所属组织编码 */
    private String orgCode;

    /** 状态：ENABLED / DISABLED */
    private String status;

    /** 备注 */
    private String remark;

    /**
     * 新建岗位，初始为启用。
     *
     * @param positionCode 岗位编码
     * @param positionName 岗位名称
     * @param jobLevel     职级
     * @param jobFamily    职级序列
     * @param orgCode      所属组织编码
     * @param remark       备注
     * @return 岗位
     */
    public static Position create(String positionCode, String positionName, String jobLevel,
                                  String jobFamily, String orgCode, String remark) {
        Position position = new Position();
        position.setPositionCode(positionCode);
        position.setPositionName(positionName);
        position.setJobLevel(jobLevel);
        position.setJobFamily(jobFamily);
        position.setOrgCode(orgCode);
        position.setStatus(HrStatus.POSITION_ENABLED);
        position.setRemark(remark);
        position.validate();
        return position;
    }

    /**
     * 校验岗位信息。
     */
    public void validate() {
        positionCode = requireText(positionCode, "岗位编码").toUpperCase(Locale.ROOT);
        if (!CODE_PATTERN.matcher(positionCode).matches()) {
            throw ErpErrorCode.exception(ErpErrorCode.POSITION_INVALID,
                    "岗位编码应为 2–32 位大写字母、数字或下划线，且以字母开头");
        }
        positionName = requireText(positionName, "岗位名称");
        jobLevel = requireText(jobLevel, "职级");
        jobFamily = blankToNull(jobFamily);
        orgCode = blankToNull(orgCode);
        if (!HrStatus.POSITION_ENABLED.equals(status) && !HrStatus.POSITION_DISABLED.equals(status)) {
            throw ErpErrorCode.exception(ErpErrorCode.POSITION_INVALID,
                    "岗位状态只能是 ENABLED 或 DISABLED");
        }
    }

    /**
     * 调整岗位名称、职级、序列、组织与备注（编码不可改）。
     *
     * @param positionName 岗位名称
     * @param jobLevel     职级
     * @param jobFamily    职级序列
     * @param orgCode      所属组织编码
     * @param remark       备注
     */
    public void adjust(String positionName, String jobLevel, String jobFamily,
                       String orgCode, String remark) {
        this.positionName = positionName;
        this.jobLevel = jobLevel;
        this.jobFamily = jobFamily;
        this.orgCode = orgCode;
        this.remark = remark;
        validate();
    }

    /**
     * 切换启停状态。
     *
     * @param targetStatus 目标状态
     */
    public void changeStatus(String targetStatus) {
        if (!HrStatus.POSITION_ENABLED.equals(targetStatus)
                && !HrStatus.POSITION_DISABLED.equals(targetStatus)) {
            throw ErpErrorCode.exception(ErpErrorCode.POSITION_INVALID,
                    "岗位状态只能是 ENABLED 或 DISABLED");
        }
        status = targetStatus;
    }

    /**
     * 判断岗位是否启用。
     *
     * @return 启用时为真
     */
    public boolean enabled() {
        return HrStatus.POSITION_ENABLED.equals(status);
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
            throw ErpErrorCode.exception(ErpErrorCode.POSITION_INVALID, field + "不能为空");
        }
        return value.trim();
    }

    /**
     * 空白文本归一为空值。
     *
     * @param value 文本
     * @return 去空格后的文本；空白返回 null
     */
    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
