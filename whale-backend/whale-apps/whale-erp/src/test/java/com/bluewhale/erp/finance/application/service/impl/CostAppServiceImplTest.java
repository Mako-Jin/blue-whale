package com.bluewhale.erp.finance.application.service.impl;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.erp.common.ErpErrorCode;
import com.bluewhale.erp.finance.application.command.CostAllocationCommand;
import com.bluewhale.erp.finance.application.command.CostAllocationLineCommand;
import com.bluewhale.erp.finance.application.command.CostCollectionSaveCommand;
import com.bluewhale.erp.finance.domain.model.CostAllocationResult;
import com.bluewhale.erp.finance.domain.model.CostCollection;
import com.bluewhale.erp.finance.domain.repository.CostRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * {@link CostAppServiceImpl} 单元测试。
 *
 * @author BlueWhale
 */
class CostAppServiceImplTest {

    private final CostRepository costRepository = mock(CostRepository.class);

    private final CostAppServiceImpl service = new CostAppServiceImpl(costRepository);

    @Test
    @DisplayName("归集录入：首次按期间+成本中心+类型新增")
    void shouldInsertNewCollection() {
        when(costRepository.findCollection("202611", "C1", "MATERIAL")).thenReturn(Optional.empty());

        var view = service.saveCollection(command("202611", "C1", "MATERIAL", "100"));

        assertAmount("100", view.getAmount());
        assertEquals("MATERIAL", view.getCostType());
        verify(costRepository).insertCollection(any(CostCollection.class));
        verify(costRepository, never()).updateCollection(any());
    }

    @Test
    @DisplayName("归集录入：同键已存在时更新金额")
    void shouldUpdateExistingCollection() {
        CostCollection existing = CostCollection.create("202611", "C1", "MATERIAL",
                new BigDecimal("100"), "old");
        existing.setId(5L);
        when(costRepository.findCollection("202611", "C1", "MATERIAL")).thenReturn(Optional.of(existing));

        var view = service.saveCollection(command("202611", "C1", "MATERIAL", "180"));

        assertEquals(5L, view.getId());
        assertAmount("180", view.getAmount());
        verify(costRepository).updateCollection(existing);
        verify(costRepository, never()).insertCollection(any());
    }

    @Test
    @DisplayName("分摊运行：写入分摊结果并返回视图")
    void shouldRunAllocation() {
        when(costRepository.existsAllocation("202611")).thenReturn(false);
        when(costRepository.listCollections("202611")).thenReturn(List.of(
                CostCollection.create("202611", "C1", "MATERIAL", new BigDecimal("100"), null)));

        var views = service.runAllocation(allocationCommand("202611", "P1", "10", "8"));

        assertEquals(1, views.size());
        assertAmount("100", views.get(0).getTotalCost());
        assertAmount("10", views.get(0).getUnitCost());
        assertAmount("20", views.get(0).getVariance());
        ArgumentCaptor<List<CostAllocationResult>> captor = ArgumentCaptor.forClass(List.class);
        verify(costRepository).insertAllocations(captor.capture());
        assertEquals(1, captor.getValue().size());
    }

    @Test
    @DisplayName("同期间重复分摊拒绝")
    void shouldRejectRepeatedAllocation() {
        when(costRepository.existsAllocation("202611")).thenReturn(true);

        BizException exception = assertThrows(BizException.class,
                () -> service.runAllocation(allocationCommand("202611", "P1", "10", "8")));

        assertEquals(ErpErrorCode.COST_PERIOD_ALREADY_ALLOCATED, exception.getCode());
        verify(costRepository, never()).insertAllocations(anyList());
    }

    @Test
    @DisplayName("期间无归集记录时拒绝分摊")
    void shouldRejectAllocationWithoutCollection() {
        when(costRepository.existsAllocation("202611")).thenReturn(false);
        when(costRepository.listCollections("202611")).thenReturn(List.of());

        BizException exception = assertThrows(BizException.class,
                () -> service.runAllocation(allocationCommand("202611", "P1", "10", "8")));

        assertEquals(ErpErrorCode.COST_NOT_FOUND, exception.getCode());
    }

    @Test
    @DisplayName("分摊结果查询按期间读取")
    void shouldListAllocations() {
        when(costRepository.listAllocations("202611")).thenReturn(List.of());

        assertEquals(0, service.allocations("202611").size());
        verify(costRepository).listAllocations(eq("202611"));
    }

    /**
     * 构造归集命令。
     *
     * @param period 期间
     * @param center 成本中心
     * @param type   成本类型
     * @param amount 金额
     * @return 命令
     */
    private CostCollectionSaveCommand command(String period, String center, String type, String amount) {
        CostCollectionSaveCommand command = new CostCollectionSaveCommand();
        command.setPeriodCode(period);
        command.setCostCenter(center);
        command.setCostType(type);
        command.setAmount(new BigDecimal(amount));
        return command;
    }

    /**
     * 构造分摊命令。
     *
     * @param period   期间
     * @param code     产品编码
     * @param quantity 完工数量
     * @param standard 标准单位成本
     * @return 命令
     */
    private CostAllocationCommand allocationCommand(String period, String code, String quantity, String standard) {
        CostAllocationLineCommand line = new CostAllocationLineCommand();
        line.setProductCode(code);
        line.setProductName("产品");
        line.setQuantity(new BigDecimal(quantity));
        line.setStandardUnitCost(new BigDecimal(standard));
        CostAllocationCommand command = new CostAllocationCommand();
        command.setPeriodCode(period);
        command.setLines(List.of(line));
        return command;
    }

    /**
     * 断言金额相等。
     *
     * @param expected 期望值
     * @param actual   实际值
     */
    private void assertAmount(String expected, BigDecimal actual) {
        assertEquals(0, actual.compareTo(new BigDecimal(expected)), "期望 " + expected + "，实际 " + actual);
    }
}
