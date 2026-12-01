package com.bluewhale.erp.qc.domain.model;

import com.bluewhale.erp.common.ErpErrorCode;
import lombok.Data;

import java.time.LocalDate;

/**
 * 设备点检记录聚合。
 *
 * <p>不变量：设备编码与点检人必填；点检日期必填；点检结果只能为正常/异常；
 * 结果为异常时必须填写异常描述。按「设备编码 + 点检日期」唯一，同设备同日重复上报覆盖同一记录。</p>
 *
 * @author BlueWhale
 */
@Data
public class EquipmentCheck {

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

    /** 点检结果：NORMAL / ABNORMAL */
    private String result;

    /** 异常描述 */
    private String abnormalDesc;

    /** 备注 */
    private String remark;

    /**
     * 校验点检记录。
     */
    public void validate() {
        if (equipmentNo == null || equipmentNo.isBlank()) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID, "点检设备编码不能为空");
        }
        if (checkDate == null) {
            throw ErpErrorCode.exception(ErpErrorCode.DOC_DATE_INVALID, "点检日期不能为空");
        }
        if (checker == null || checker.isBlank()) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID, "点检人不能为空");
        }
        result = validResult(result);
        if (QcStatus.CHECK_ABNORMAL.equals(result) && (abnormalDesc == null || abnormalDesc.isBlank())) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID, "点检结果为异常时必须填写异常描述");
        }
    }

    /**
     * 校验并规范化点检结果。
     *
     * @param value 点检结果
     * @return 合法结果
     */
    private String validResult(String value) {
        String target = value == null || value.isBlank() ? QcStatus.CHECK_NORMAL : value;
        if (!QcStatus.CHECK_NORMAL.equals(target) && !QcStatus.CHECK_ABNORMAL.equals(target)) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID,
                    "点检结果只能为 NORMAL 或 ABNORMAL");
        }
        return target;
    }
}
