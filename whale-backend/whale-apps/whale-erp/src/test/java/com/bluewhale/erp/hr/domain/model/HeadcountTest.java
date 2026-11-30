package com.bluewhale.erp.hr.domain.model;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.erp.common.ErpErrorCode;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * {@link Headcount} 领域规则单元测试。
 *
 * @author BlueWhale
 */
class HeadcountTest {

    @Test
    @DisplayName("新建编制：去空格、默认启用")
    void shouldCreateEnabled() {
        Headcount headcount = Headcount.create(" HR ", " 会计 ", 5, "年度编制");

        assertEquals("HR", headcount.getOrgCode());
        assertEquals("会计", headcount.getPosition());
        assertEquals(5, headcount.getPlannedCount());
        assertEquals(HrStatus.HEADCOUNT_ENABLED, headcount.getStatus());
        assertTrue(headcount.enabled());
    }

    @Test
    @DisplayName("组织、岗位为空或编制数非正拒绝")
    void shouldRejectInvalidFields() {
        assertEquals(ErpErrorCode.HEADCOUNT_INVALID, assertThrows(BizException.class,
                () -> Headcount.create(" ", "会计", 5, null)).getCode());
        assertEquals(ErpErrorCode.HEADCOUNT_INVALID, assertThrows(BizException.class,
                () -> Headcount.create("HR", "  ", 5, null)).getCode());
        assertEquals(ErpErrorCode.HEADCOUNT_INVALID, assertThrows(BizException.class,
                () -> Headcount.create("HR", "会计", null, null)).getCode());
        assertEquals(ErpErrorCode.HEADCOUNT_INVALID, assertThrows(BizException.class,
                () -> Headcount.create("HR", "会计", 0, null)).getCode());
        assertEquals(ErpErrorCode.HEADCOUNT_INVALID, assertThrows(BizException.class,
                () -> Headcount.create("HR", "会计", -1, null)).getCode());
    }

    @Test
    @DisplayName("计划编制数可调整，非法值拒绝")
    void shouldAdjustPlannedCount() {
        Headcount headcount = Headcount.create("HR", "会计", 5, null);

        headcount.adjust(8, "扩编");
        assertEquals(8, headcount.getPlannedCount());
        assertEquals("扩编", headcount.getRemark());
        assertEquals(ErpErrorCode.HEADCOUNT_INVALID, assertThrows(BizException.class,
                () -> headcount.adjust(0, null)).getCode());
    }

    @Test
    @DisplayName("启停状态非法拒绝，合法切换生效")
    void shouldChangeStatus() {
        Headcount headcount = Headcount.create("HR", "会计", 5, null);

        assertEquals(ErpErrorCode.HEADCOUNT_INVALID, assertThrows(BizException.class,
                () -> headcount.changeStatus("ON")).getCode());
        headcount.changeStatus(HrStatus.HEADCOUNT_DISABLED);
        assertEquals(HrStatus.HEADCOUNT_DISABLED, headcount.getStatus());
        assertFalse(headcount.enabled());
    }
}
