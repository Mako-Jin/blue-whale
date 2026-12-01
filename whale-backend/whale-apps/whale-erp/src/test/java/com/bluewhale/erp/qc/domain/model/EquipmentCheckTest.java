package com.bluewhale.erp.qc.domain.model;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.erp.common.ErpErrorCode;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

/**
 * {@link EquipmentCheck} 领域校验单元测试。
 *
 * @author BlueWhale
 */
class EquipmentCheckTest {

    @Test
    @DisplayName("正常点检仅需设备、日期与点检人")
    void shouldValidateNormalCheck() {
        EquipmentCheck check = check();
        check.setResult(QcStatus.CHECK_NORMAL);

        check.validate();

        assertEquals(QcStatus.CHECK_NORMAL, check.getResult());
    }

    @Test
    @DisplayName("点检结果为空默认正常")
    void shouldDefaultNormalResult() {
        EquipmentCheck check = check();
        check.setResult(null);

        check.validate();

        assertEquals(QcStatus.CHECK_NORMAL, check.getResult());
    }

    @Test
    @DisplayName("异常点检必须填写异常描述")
    void shouldRejectAbnormalCheckWithoutDescription() {
        EquipmentCheck check = check();
        check.setResult(QcStatus.CHECK_ABNORMAL);

        BizException exception = assertThrows(BizException.class, check::validate);

        assertEquals(ErpErrorCode.QC_INVALID, exception.getCode());
    }

    @Test
    @DisplayName("异常点检填写描述后通过校验")
    void shouldValidateAbnormalCheckWithDescription() {
        EquipmentCheck check = check();
        check.setResult(QcStatus.CHECK_ABNORMAL);
        check.setAbnormalDesc("液压油位偏低");

        check.validate();

        assertEquals(QcStatus.CHECK_ABNORMAL, check.getResult());
    }

    @Test
    @DisplayName("非法点检结果拒绝保存")
    void shouldRejectInvalidResult() {
        EquipmentCheck check = check();
        check.setResult("WARN");

        BizException exception = assertThrows(BizException.class, check::validate);

        assertEquals(ErpErrorCode.QC_INVALID, exception.getCode());
    }

    @Test
    @DisplayName("点检日期为空拒绝保存")
    void shouldRejectMissingCheckDate() {
        EquipmentCheck check = check();
        check.setCheckDate(null);

        BizException exception = assertThrows(BizException.class, check::validate);

        assertEquals(ErpErrorCode.DOC_DATE_INVALID, exception.getCode());
    }

    @Test
    @DisplayName("点检人为空拒绝保存")
    void shouldRejectMissingChecker() {
        EquipmentCheck check = check();
        check.setChecker(" ");

        BizException exception = assertThrows(BizException.class, check::validate);

        assertEquals(ErpErrorCode.QC_INVALID, exception.getCode());
    }

    /**
     * 构造合法点检记录。
     *
     * @return 点检记录
     */
    private EquipmentCheck check() {
        EquipmentCheck check = new EquipmentCheck();
        check.setEquipmentNo("EQ001");
        check.setCheckDate(LocalDate.of(2026, 11, 4));
        check.setChecker("张三");
        return check;
    }
}
