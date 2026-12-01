package com.bluewhale.erp.qc.domain.model;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.erp.common.ErpErrorCode;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * {@link Equipment}、{@link MaintenancePlan} 与 {@link MaintenanceOrder} 设备保养规则单元测试。
 *
 * @author BlueWhale
 */
class EquipmentMaintenanceTest {

    @Test
    @DisplayName("设备状态非法时拒绝建档")
    void shouldRejectInvalidEquipmentStatus() {
        Equipment equipment = new Equipment();
        equipment.setEquipmentNo("EQ001");
        equipment.setName("注塑机");
        equipment.setStatus("BROKEN");

        BizException exception = assertThrows(BizException.class, equipment::validateForCreate);

        assertEquals(ErpErrorCode.QC_INVALID, exception.getCode());
    }

    @Test
    @DisplayName("保养完成按周期顺延下次保养日")
    void shouldAdvanceMaintenancePlan() {
        MaintenancePlan plan = plan();

        plan.advance(LocalDate.of(2026, 11, 4));

        assertEquals(LocalDate.of(2026, 11, 4), plan.getLastDate());
        assertEquals(LocalDate.of(2026, 12, 4), plan.getNextDate());
    }

    @Test
    @DisplayName("保养周期为零时拒绝建档")
    void shouldRejectInvalidCycleDays() {
        MaintenancePlan plan = plan();
        plan.setCycleDays(0);

        BizException exception = assertThrows(BizException.class, plan::validateForCreate);

        assertEquals(ErpErrorCode.QC_INVALID, exception.getCode());
    }

    @Test
    @DisplayName("保养工单完成后登记费用与结果")
    void shouldCompleteMaintenanceOrder() {
        MaintenanceOrder order = order();

        order.complete(LocalDate.of(2026, 11, 4), new BigDecimal("200"), "更换润滑油");

        assertEquals(QcStatus.MAINTENANCE_COMPLETED, order.getStatus());
        assertEquals(LocalDate.of(2026, 11, 4), order.getCompleteDate());
        assertEquals(0, order.getCostAmount().compareTo(new BigDecimal("200")));
    }

    @Test
    @DisplayName("保养工单不可重复完成")
    void shouldRejectDuplicateComplete() {
        MaintenanceOrder order = order();
        order.complete(LocalDate.of(2026, 11, 4), BigDecimal.ZERO, "完成");

        BizException exception = assertThrows(BizException.class,
                () -> order.complete(LocalDate.of(2026, 11, 5), BigDecimal.ZERO, "重复"));

        assertEquals(ErpErrorCode.QC_STATE_CONFLICT, exception.getCode());
    }

    @Test
    @DisplayName("完成日期早于计划日期时拒绝")
    void shouldRejectCompleteBeforePlan() {
        MaintenanceOrder order = order();

        BizException exception = assertThrows(BizException.class,
                () -> order.complete(LocalDate.of(2026, 11, 1), BigDecimal.ZERO, "提前"));

        assertEquals(ErpErrorCode.DOC_DATE_INVALID, exception.getCode());
    }

    @Test
    @DisplayName("保养工单派工登记维修人")
    void shouldAssignMaintenanceOrder() {
        MaintenanceOrder order = order();

        order.assign(" 张三 ");

        assertEquals("张三", order.getAssignee());
    }

    @Test
    @DisplayName("已完成工单不可派工")
    void shouldRejectAssignCompletedOrder() {
        MaintenanceOrder order = order();
        order.complete(LocalDate.of(2026, 11, 4), BigDecimal.ZERO, "完成");

        BizException exception = assertThrows(BizException.class, () -> order.assign("张三"));

        assertEquals(ErpErrorCode.QC_STATE_CONFLICT, exception.getCode());
    }

    @Test
    @DisplayName("维修工时不能为负")
    void shouldRejectNegativeLaborHours() {
        MaintenanceOrder order = order();

        BizException exception = assertThrows(BizException.class,
                () -> order.recordLaborHours(new BigDecimal("-1")));

        assertEquals(ErpErrorCode.AMOUNT_INVALID, exception.getCode());
    }

    @Test
    @DisplayName("登记资产卡片后账面净值等于原值")
    void shouldConfigureAssetCard() {
        Equipment equipment = equipment();

        equipment.configureAsset("FA001", new BigDecimal("12000"), new BigDecimal("0.05"), 12);

        assertTrue(equipment.hasAssetCard());
        assertEquals("FA001", equipment.getAssetNo());
        assertEquals(0, equipment.getNetBookValue().compareTo(new BigDecimal("12000.00")));
        assertEquals(0, equipment.getAccumulatedDepreciation().signum());
    }

    @Test
    @DisplayName("资产原值为零拒绝登记资产卡片")
    void shouldRejectInvalidAssetCost() {
        Equipment equipment = equipment();

        BizException exception = assertThrows(BizException.class,
                () -> equipment.configureAsset("FA001", BigDecimal.ZERO, BigDecimal.ZERO, 12));

        assertEquals(ErpErrorCode.QC_INVALID, exception.getCode());
    }

    @Test
    @DisplayName("未填写购置日期拒绝登记资产卡片")
    void shouldRejectAssetCardWithoutPurchaseDate() {
        Equipment equipment = equipment();
        equipment.setPurchaseDate(null);

        BizException exception = assertThrows(BizException.class,
                () -> equipment.configureAsset("FA001", new BigDecimal("12000"), BigDecimal.ZERO, 12));

        assertEquals(ErpErrorCode.QC_INVALID, exception.getCode());
    }

    @Test
    @DisplayName("直线法按月计提折旧并更新净值")
    void shouldDepreciateMonthly() {
        Equipment equipment = equipment();
        equipment.configureAsset("FA001", new BigDecimal("12000"), BigDecimal.ZERO, 12);

        BigDecimal amount = equipment.depreciate("202601");

        assertEquals(0, amount.compareTo(new BigDecimal("1000.00")));
        assertEquals(0, equipment.getAccumulatedDepreciation().compareTo(new BigDecimal("1000.00")));
        assertEquals(0, equipment.getNetBookValue().compareTo(new BigDecimal("11000.00")));
        assertEquals("202601", equipment.getLastDepreciationPeriod());
    }

    @Test
    @DisplayName("同一期间重复计提折旧被拒绝")
    void shouldRejectDuplicateDepreciation() {
        Equipment equipment = equipment();
        equipment.configureAsset("FA001", new BigDecimal("12000"), BigDecimal.ZERO, 12);
        equipment.depreciate("202601");

        BizException exception = assertThrows(BizException.class, () -> equipment.depreciate("202601"));

        assertEquals(ErpErrorCode.QC_STATE_CONFLICT, exception.getCode());
    }

    @Test
    @DisplayName("最后折旧期间一次提足尾差")
    void shouldRoundUpLastPeriod() {
        Equipment equipment = equipment();
        equipment.configureAsset("FA001", new BigDecimal("1000"), BigDecimal.ZERO, 3);
        equipment.depreciate("202601");
        equipment.depreciate("202602");

        BigDecimal amount = equipment.depreciate("202603");

        assertEquals(0, amount.compareTo(new BigDecimal("333.34")));
        assertEquals(0, equipment.getAccumulatedDepreciation().compareTo(new BigDecimal("1000.00")));
        assertEquals(0, equipment.getNetBookValue().signum());
    }

    @Test
    @DisplayName("已退役设备不能计提折旧")
    void shouldRejectDepreciateRetiredEquipment() {
        Equipment equipment = equipment();
        equipment.configureAsset("FA001", new BigDecimal("12000"), BigDecimal.ZERO, 12);
        equipment.setStatus(QcStatus.EQUIPMENT_RETIRED);

        BizException exception = assertThrows(BizException.class, () -> equipment.depreciate("202601"));

        assertEquals(ErpErrorCode.QC_STATE_CONFLICT, exception.getCode());
    }

    @Test
    @DisplayName("资产卡片参数未变化时保留折旧进度")
    void shouldKeepDepreciationWhenCardUnchanged() {
        Equipment equipment = equipment();
        equipment.configureAsset("FA001", new BigDecimal("12000"), BigDecimal.ZERO, 12);
        equipment.depreciate("202601");

        equipment.configureAsset("FA001", new BigDecimal("12000"), BigDecimal.ZERO, 12);

        assertEquals(0, equipment.getAccumulatedDepreciation().compareTo(new BigDecimal("1000.00")));
        assertEquals("202601", equipment.getLastDepreciationPeriod());
    }

    @Test
    @DisplayName("已计提折旧后修改资产卡片参数被拒绝")
    void shouldRejectChangeAfterDepreciation() {
        Equipment equipment = equipment();
        equipment.configureAsset("FA001", new BigDecimal("12000"), BigDecimal.ZERO, 12);
        equipment.depreciate("202601");

        BizException exception = assertThrows(BizException.class,
                () -> equipment.configureAsset("FA001", new BigDecimal("13000"), BigDecimal.ZERO, 12));

        assertEquals(ErpErrorCode.QC_STATE_CONFLICT, exception.getCode());
    }

    /**
     * 构造设备。
     *
     * @return 设备
     */
    private Equipment equipment() {
        Equipment equipment = new Equipment();
        equipment.setEquipmentNo("EQ001");
        equipment.setName("注塑机");
        equipment.setStatus(QcStatus.EQUIPMENT_RUNNING);
        equipment.setPurchaseDate(LocalDate.of(2026, 1, 15));
        return equipment;
    }

    /**
     * 构造保养计划。
     *
     * @return 保养计划
     */
    private MaintenancePlan plan() {
        MaintenancePlan plan = new MaintenancePlan();
        plan.setPlanNo("MT-202611-0001");
        plan.setEquipmentNo("EQ001");
        plan.setCycleDays(30);
        plan.setLastDate(LocalDate.of(2026, 10, 5));
        plan.setNextDate(LocalDate.of(2026, 11, 4));
        plan.setStatus(QcStatus.ENABLED);
        return plan;
    }

    /**
     * 构造保养工单。
     *
     * @return 保养工单
     */
    private MaintenanceOrder order() {
        MaintenanceOrder order = new MaintenanceOrder();
        order.setOrderNo("MTW-202611-0001");
        order.setEquipmentNo("EQ001");
        order.setMaintenanceType(QcStatus.MAINTENANCE_PREVENTIVE);
        order.setStatus(QcStatus.MAINTENANCE_OPEN);
        order.setPlanDate(LocalDate.of(2026, 11, 4));
        order.setCostAmount(BigDecimal.ZERO);
        return order;
    }
}
