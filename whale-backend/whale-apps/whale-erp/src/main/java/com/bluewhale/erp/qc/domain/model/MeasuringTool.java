package com.bluewhale.erp.qc.domain.model;

import com.bluewhale.erp.common.ErpErrorCode;
import lombok.Data;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;

/**
 * 计量器具台账聚合。
 *
 * <p>不变量：量具编号租户内唯一；校准周期为正；校准过期或停用的量具不可用于检验；
 * 校准合格后回写上次校准日并按周期顺延下次校准日，不合格不改变日期（保持过期不可用）。</p>
 *
 * @author BlueWhale
 */
@Data
public class MeasuringTool {

    /** 主键 */
    private Long id;

    /** 量具编号 */
    private String toolNo;

    /** 量具名称 */
    private String name;

    /** 量具类型 */
    private String toolType;

    /** 精度值描述 */
    private String precisionValue;

    /** 校准周期（月） */
    private Integer calibrationCycleMonths;

    /** 上次校准日期 */
    private LocalDate lastCalibrationDate;

    /** 下次校准日期 */
    private LocalDate nextCalibrationDate;

    /** 校准机构 */
    private String calibrationOrg;

    /** 证书附件地址 */
    private String certificateUrl;

    /** 状态：ACTIVE / DISABLED */
    private String status;

    /** 备注 */
    private String remark;

    /**
     * 校验建档数据。
     */
    public void validateForCreate() {
        if (toolNo == null || toolNo.isBlank()) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID, "量具编号不能为空");
        }
        if (name == null || name.isBlank()) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID, "量具名称不能为空");
        }
        if (calibrationCycleMonths == null || calibrationCycleMonths <= 0) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID, "校准周期必须大于 0 个月");
        }
        if (nextCalibrationDate == null && lastCalibrationDate != null) {
            nextCalibrationDate = lastCalibrationDate.plusMonths(calibrationCycleMonths);
        }
        if (nextCalibrationDate == null) {
            throw ErpErrorCode.exception(ErpErrorCode.DOC_DATE_INVALID, "下次校准日期不能为空");
        }
        status = status == null || status.isBlank() ? QcStatus.ENABLED : status;
    }

    /**
     * 判断量具在指定日期是否可用于检验。
     *
     * @param date 检验日期
     * @return 启用且校准未过期返回 true
     */
    public boolean usableOn(LocalDate date) {
        return QcStatus.ENABLED.equals(status)
                && nextCalibrationDate != null
                && (date == null || !nextCalibrationDate.isBefore(date));
    }

    /**
     * 判断量具在指定日期是否已校准超期。
     *
     * @param date 基准日期
     * @return 下次校准日早于基准日返回 true；到期当天不算超期
     */
    public boolean overdueOn(LocalDate date) {
        return nextCalibrationDate != null && date != null && nextCalibrationDate.isBefore(date);
    }

    /**
     * 计算距离下次校准日的天数，已超期返回负数。
     *
     * @param date 基准日期
     * @return 剩余天数；日期缺失返回 0
     */
    public long daysUntilCalibration(LocalDate date) {
        if (nextCalibrationDate == null || date == null) {
            return 0L;
        }
        return ChronoUnit.DAYS.between(date, nextCalibrationDate);
    }

    /**
     * 校准合格后回写校准日期。
     *
     * @param date 校准日期
     */
    public void calibrated(LocalDate date) {
        if (date == null) {
            throw ErpErrorCode.exception(ErpErrorCode.DOC_DATE_INVALID, "校准日期不能为空");
        }
        lastCalibrationDate = date;
        nextCalibrationDate = date.plusMonths(calibrationCycleMonths);
    }
}
