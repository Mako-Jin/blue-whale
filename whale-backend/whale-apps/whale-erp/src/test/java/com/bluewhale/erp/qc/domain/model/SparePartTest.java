package com.bluewhale.erp.qc.domain.model;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.erp.common.ErpErrorCode;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * {@link SparePart} 备件校验与低库存判定单元测试。
 *
 * @author BlueWhale
 */
class SparePartTest {

    @Test
    @DisplayName("备件名称为空拒绝")
    void shouldRejectMissingName() {
        SparePart sparePart = sparePart();
        sparePart.setName("  ");

        BizException exception = assertThrows(BizException.class, sparePart::validateForCreate);

        assertEquals(ErpErrorCode.QC_INVALID, exception.getCode());
    }

    @Test
    @DisplayName("库存数量为负拒绝")
    void shouldRejectNegativeStock() {
        SparePart sparePart = sparePart();
        sparePart.setStockQty(new BigDecimal("-1"));

        BizException exception = assertThrows(BizException.class, sparePart::validateForCreate);

        assertEquals(ErpErrorCode.QUANTITY_INVALID, exception.getCode());
    }

    @Test
    @DisplayName("最低库存量大于零且库存不足时标记低库存")
    void shouldMarkLowStock() {
        SparePart sparePart = sparePart();
        sparePart.setStockQty(new BigDecimal("2"));
        sparePart.setMinQty(new BigDecimal("5"));

        assertTrue(sparePart.lowStock());
    }

    @Test
    @DisplayName("最低库存量为零不标记低库存")
    void shouldNotMarkLowStockWhenMinZero() {
        SparePart sparePart = sparePart();
        sparePart.setStockQty(BigDecimal.ZERO);
        sparePart.setMinQty(BigDecimal.ZERO);

        assertFalse(sparePart.lowStock());
    }

    @Test
    @DisplayName("空白设备编码规范化为空")
    void shouldNormalizeBlankEquipmentNo() {
        SparePart sparePart = sparePart();
        sparePart.setEquipmentNo("   ");

        sparePart.validateForCreate();

        assertNull(sparePart.getEquipmentNo());
    }

    /**
     * 构造备件。
     *
     * @return 备件
     */
    private SparePart sparePart() {
        SparePart sparePart = new SparePart();
        sparePart.setSpareNo("SP001");
        sparePart.setName("轴承");
        sparePart.setStockQty(new BigDecimal("10"));
        sparePart.setMinQty(new BigDecimal("5"));
        return sparePart;
    }
}
