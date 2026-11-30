package com.bluewhale.erp.hr.domain.model;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.erp.common.ErpErrorCode;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * {@link Position} 领域规则单元测试。
 *
 * @author BlueWhale
 */
class PositionTest {

    @Test
    @DisplayName("新建岗位：编码转大写、去空格、默认启用、可空字段归空")
    void shouldCreateEnabled() {
        Position position = Position.create(" eng_01 ", " 后端工程师 ", " P5 ", "  ", " HR ", null);

        assertEquals("ENG_01", position.getPositionCode());
        assertEquals("后端工程师", position.getPositionName());
        assertEquals("P5", position.getJobLevel());
        assertNull(position.getJobFamily());
        assertEquals("HR", position.getOrgCode());
        assertEquals(HrStatus.POSITION_ENABLED, position.getStatus());
        assertTrue(position.enabled());
    }

    @Test
    @DisplayName("岗位编码格式非法拒绝")
    void shouldRejectInvalidCode() {
        assertEquals(ErpErrorCode.POSITION_INVALID, assertThrows(BizException.class,
                () -> Position.create(null, "后端工程师", "P5", null, null, null)).getCode());
        assertEquals(ErpErrorCode.POSITION_INVALID, assertThrows(BizException.class,
                () -> Position.create("P", "后端工程师", "P5", null, null, null)).getCode());
        assertEquals(ErpErrorCode.POSITION_INVALID, assertThrows(BizException.class,
                () -> Position.create("1POS", "后端工程师", "P5", null, null, null)).getCode());
        assertEquals(ErpErrorCode.POSITION_INVALID, assertThrows(BizException.class,
                () -> Position.create("POS-01", "后端工程师", "P5", null, null, null)).getCode());
    }

    @Test
    @DisplayName("名称或职级为空拒绝")
    void shouldRejectMissingRequiredFields() {
        assertEquals(ErpErrorCode.POSITION_INVALID, assertThrows(BizException.class,
                () -> Position.create("ENG_01", "  ", "P5", null, null, null)).getCode());
        assertEquals(ErpErrorCode.POSITION_INVALID, assertThrows(BizException.class,
                () -> Position.create("ENG_01", "后端工程师", " ", null, null, null)).getCode());
    }

    @Test
    @DisplayName("调整名称、职级、序列、组织与备注，编码保持不变")
    void shouldAdjustWithoutChangingCode() {
        Position position = Position.create("ENG_01", "后端工程师", "P5", "TECH", "HR", "初始");

        position.adjust("高级后端工程师", "P6", "ARCH", "OPS", "调整");

        assertEquals("ENG_01", position.getPositionCode());
        assertEquals("高级后端工程师", position.getPositionName());
        assertEquals("P6", position.getJobLevel());
        assertEquals("ARCH", position.getJobFamily());
        assertEquals("OPS", position.getOrgCode());
        assertEquals("调整", position.getRemark());
        assertEquals(ErpErrorCode.POSITION_INVALID, assertThrows(BizException.class,
                () -> position.adjust("高级后端工程师", " ", null, null, null)).getCode());
    }

    @Test
    @DisplayName("启停状态非法拒绝，合法切换生效")
    void shouldChangeStatus() {
        Position position = Position.create("ENG_01", "后端工程师", "P5", null, null, null);

        assertEquals(ErpErrorCode.POSITION_INVALID, assertThrows(BizException.class,
                () -> position.changeStatus("ON")).getCode());
        position.changeStatus(HrStatus.POSITION_DISABLED);
        assertEquals(HrStatus.POSITION_DISABLED, position.getStatus());
        assertFalse(position.enabled());
    }
}
