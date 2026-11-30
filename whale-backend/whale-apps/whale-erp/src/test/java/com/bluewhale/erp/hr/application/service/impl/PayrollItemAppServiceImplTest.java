package com.bluewhale.erp.hr.application.service.impl;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.erp.common.ErpErrorCode;
import com.bluewhale.erp.hr.application.command.PayrollItemCreateCommand;
import com.bluewhale.erp.hr.application.command.PayrollItemStatusCommand;
import com.bluewhale.erp.hr.application.view.PayrollItemView;
import com.bluewhale.erp.hr.domain.model.HrQuery;
import com.bluewhale.erp.hr.domain.model.HrStatus;
import com.bluewhale.erp.hr.domain.model.PayrollItem;
import com.bluewhale.erp.hr.domain.repository.PayrollItemRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * {@link PayrollItemAppServiceImpl} 单元测试。
 *
 * @author BlueWhale
 */
class PayrollItemAppServiceImplTest {

    private final PayrollItemRepository payrollItemRepository = mock(PayrollItemRepository.class);

    private final PayrollItemAppServiceImpl service = new PayrollItemAppServiceImpl(payrollItemRepository);

    @Test
    @DisplayName("建档薪资项：编码统一转大写并回写主键")
    void shouldCreate() {
        when(payrollItemRepository.findByCode("MEAL_ALLOWANCE")).thenReturn(Optional.empty());

        PayrollItemView view = service.create(command("meal_allowance", "餐补", HrStatus.ITEM_EARNING, "500"));

        assertEquals("MEAL_ALLOWANCE", view.getItemCode());
        assertEquals(HrStatus.PAYROLL_ITEM_ENABLED, view.getStatus());
        verify(payrollItemRepository).insert(any(PayrollItem.class));
    }

    @Test
    @DisplayName("薪资项编码重复拒绝建档")
    void shouldRejectDuplicate() {
        when(payrollItemRepository.findByCode("MEAL_ALLOWANCE"))
                .thenReturn(Optional.of(new PayrollItem()));

        BizException exception = assertThrows(BizException.class,
                () -> service.create(command("MEAL_ALLOWANCE", "餐补", HrStatus.ITEM_EARNING, "500")));

        assertEquals(ErpErrorCode.PAYROLL_ITEM_CONFLICT, exception.getCode());
        verify(payrollItemRepository, never()).insert(any());
    }

    @Test
    @DisplayName("薪资项编码格式非法拒绝建档")
    void shouldRejectInvalidCode() {
        when(payrollItemRepository.findByCode("1AB")).thenReturn(Optional.empty());

        BizException exception = assertThrows(BizException.class,
                () -> service.create(command("1ab", "餐补", HrStatus.ITEM_EARNING, "500")));

        assertEquals(ErpErrorCode.PAYROLL_ITEM_INVALID, exception.getCode());
    }

    @Test
    @DisplayName("切换薪资项启停状态")
    void shouldChangeStatus() {
        PayrollItem item = PayrollItem.create("MEAL_ALLOWANCE", "餐补", HrStatus.ITEM_EARNING,
                new BigDecimal("500"), null);
        when(payrollItemRepository.findById(1L)).thenReturn(Optional.of(item));

        PayrollItemView view = service.changeStatus(1L, statusCommand(HrStatus.PAYROLL_ITEM_DISABLED));

        assertEquals(HrStatus.PAYROLL_ITEM_DISABLED, view.getStatus());
        verify(payrollItemRepository).update(item);
    }

    @Test
    @DisplayName("薪资项不存在按 404 处理")
    void shouldRejectMissingItem() {
        when(payrollItemRepository.findById(1L)).thenReturn(Optional.empty());

        BizException exception = assertThrows(BizException.class,
                () -> service.changeStatus(1L, statusCommand(HrStatus.PAYROLL_ITEM_ENABLED)));

        assertEquals(ErpErrorCode.PAYROLL_ITEM_NOT_FOUND, exception.getCode());
    }

    @Test
    @DisplayName("薪资项按条件分页")
    void shouldPage() {
        HrQuery query = new HrQuery();
        when(payrollItemRepository.page(query)).thenReturn(List.of(PayrollItem.create("MEAL", "餐补",
                HrStatus.ITEM_EARNING, new BigDecimal("500"), null)));
        when(payrollItemRepository.count(query)).thenReturn(1L);

        PageResult<PayrollItemView> page = service.page(query);

        assertEquals(1, page.getRecords().size());
        assertEquals(1L, page.getTotal());
    }

    /**
     * 构造建档命令。
     *
     * @param code   编码
     * @param name   名称
     * @param type   类型
     * @param amount 金额
     * @return 命令
     */
    private PayrollItemCreateCommand command(String code, String name, String type, String amount) {
        PayrollItemCreateCommand command = new PayrollItemCreateCommand();
        command.setItemCode(code);
        command.setItemName(name);
        command.setItemType(type);
        command.setAmount(new BigDecimal(amount));
        return command;
    }

    /**
     * 构造状态命令。
     *
     * @param status 目标状态
     * @return 命令
     */
    private PayrollItemStatusCommand statusCommand(String status) {
        PayrollItemStatusCommand command = new PayrollItemStatusCommand();
        command.setStatus(status);
        return command;
    }
}
