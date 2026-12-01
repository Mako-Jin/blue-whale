package com.bluewhale.erp.qc.application.view;

import com.bluewhale.erp.qc.domain.model.MeasuringTool;
import lombok.Data;

import java.time.LocalDate;

/**
 * 量具校准到期视图：区分已超期与临期。
 *
 * @author BlueWhale
 */
@Data
public class CalibrationDueView {

    /** 主键 */
    private Long id;

    /** 量具编号 */
    private String toolNo;

    /** 量具名称 */
    private String name;

    /** 上次校准日期 */
    private LocalDate lastCalibrationDate;

    /** 下次校准日期 */
    private LocalDate nextCalibrationDate;

    /** 距下次校准日天数：负数表示已超期 */
    private long daysRemaining;

    /** 是否已超期 */
    private boolean overdue;

    /**
     * 由领域对象构建视图。
     *
     * @param tool 量具
     * @param today 基准日期
     * @return 视图
     */
    public static CalibrationDueView of(MeasuringTool tool, LocalDate today) {
        CalibrationDueView view = new CalibrationDueView();
        view.setId(tool.getId());
        view.setToolNo(tool.getToolNo());
        view.setName(tool.getName());
        view.setLastCalibrationDate(tool.getLastCalibrationDate());
        view.setNextCalibrationDate(tool.getNextCalibrationDate());
        view.setDaysRemaining(tool.daysUntilCalibration(today));
        view.setOverdue(tool.overdueOn(today));
        return view;
    }
}
