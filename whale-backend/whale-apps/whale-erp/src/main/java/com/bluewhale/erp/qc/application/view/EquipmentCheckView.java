package com.bluewhale.erp.qc.application.view;

import com.bluewhale.erp.qc.domain.model.EquipmentCheck;
import lombok.Data;

import java.time.LocalDate;

/**
 * 设备点检记录视图。
 *
 * @author BlueWhale
 */
@Data
public class EquipmentCheckView {

    /** 主键 */
    private Long id;

    /** 点检单号 */
    private String checkNo;

    /** 设备编码 */
    private String equipmentNo;

    /** 点检日期 */
    private LocalDate checkDate;

    /** 点检人 */
    private String checker;

    /** 点检结果 */
    private String result;

    /** 异常描述 */
    private String abnormalDesc;

    /** 备注 */
    private String remark;

    /**
     * 由领域对象构建视图。
     *
     * @param check 点检记录
     * @return 视图
     */
    public static EquipmentCheckView of(EquipmentCheck check) {
        EquipmentCheckView view = new EquipmentCheckView();
        view.setId(check.getId());
        view.setCheckNo(check.getCheckNo());
        view.setEquipmentNo(check.getEquipmentNo());
        view.setCheckDate(check.getCheckDate());
        view.setChecker(check.getChecker());
        view.setResult(check.getResult());
        view.setAbnormalDesc(check.getAbnormalDesc());
        view.setRemark(check.getRemark());
        return view;
    }
}
