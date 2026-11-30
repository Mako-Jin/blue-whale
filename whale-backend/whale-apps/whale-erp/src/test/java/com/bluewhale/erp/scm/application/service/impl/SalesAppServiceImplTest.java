package com.bluewhale.erp.scm.application.service.impl;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.erp.common.ErpErrorCode;
import com.bluewhale.erp.finance.application.service.ArApAppService;
import com.bluewhale.erp.finance.application.service.AutoVoucherAppService;
import com.bluewhale.erp.masterdata.domain.model.Customer;
import com.bluewhale.erp.masterdata.domain.model.MasterDataStatus;
import com.bluewhale.erp.masterdata.domain.model.Warehouse;
import com.bluewhale.erp.masterdata.domain.repository.CustomerRepository;
import com.bluewhale.erp.masterdata.domain.repository.WarehouseRepository;
import com.bluewhale.erp.scm.application.command.SalesOrderCreateCommand;
import com.bluewhale.erp.scm.application.command.SalesOrderInternalCreateCommand;
import com.bluewhale.erp.scm.application.command.ShipCommand;
import com.bluewhale.erp.scm.application.service.PriceListAppService;
import com.bluewhale.erp.scm.application.view.CreditUsageView;
import com.bluewhale.erp.scm.application.view.PriceListView;
import com.bluewhale.erp.scm.application.view.SalesOrderView;
import com.bluewhale.erp.scm.domain.model.PriceType;
import com.bluewhale.erp.scm.domain.model.SalesOrder;
import com.bluewhale.erp.scm.domain.model.SalesOrderLine;
import com.bluewhale.erp.scm.domain.model.ScmStatus;
import com.bluewhale.erp.scm.domain.model.StockBalance;
import com.bluewhale.erp.scm.domain.model.StockBatch;
import com.bluewhale.erp.scm.domain.model.StockMovement;
import com.bluewhale.erp.scm.domain.port.ItemCatalog;
import com.bluewhale.erp.scm.domain.port.ItemSnapshot;
import com.bluewhale.erp.scm.domain.repository.SalesOrderRepository;
import com.bluewhale.erp.scm.domain.repository.StockRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.dao.DuplicateKeyException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * {@link SalesAppServiceImpl} 单元测试。
 *
 * @author BlueWhale
 */
class SalesAppServiceImplTest {

    private final SalesOrderRepository salesOrderRepository = mock(SalesOrderRepository.class);

    private final ItemCatalog itemCatalog = mock(ItemCatalog.class);

    private final CustomerRepository customerRepository = mock(CustomerRepository.class);

    private final WarehouseRepository warehouseRepository = mock(WarehouseRepository.class);

    private final StockRepository stockRepository = mock(StockRepository.class);

    private final ArApAppService arApAppService = mock(ArApAppService.class);

    private final AutoVoucherAppService autoVoucherAppService = mock(AutoVoucherAppService.class);

    private final PriceListAppService priceListAppService = mock(PriceListAppService.class);

    private final SalesAppServiceImpl service = new SalesAppServiceImpl(salesOrderRepository, itemCatalog,
            customerRepository, warehouseRepository, stockRepository, arApAppService, autoVoucherAppService,
            priceListAppService);

    @Test
    @DisplayName("新增销售订单：快照客户与物料")
    void shouldCreateSalesOrder() {
        when(customerRepository.findById(7201L)).thenReturn(Optional.of(customer("0")));
        when(itemCatalog.findByCode("ERP-001")).thenReturn(Optional.of(item()));
        when(warehouseRepository.findById(7301L)).thenReturn(Optional.of(warehouse()));
        when(salesOrderRepository.nextDocNo(LocalDate.of(2026, 11, 4))).thenReturn("SO-20261104-0001");

        SalesOrderView view = service.create(command());

        assertEquals("SO-20261104-0001", view.getDocNo());
        assertEquals(ScmStatus.DRAFT, view.getStatus());
        assertEquals("客户A", view.getCustomerName());
        assertEquals(new BigDecimal("20.00"), view.getTotalAmount());
        verify(salesOrderRepository).insert(any(SalesOrder.class));
    }

    @Test
    @DisplayName("单价为空时按客户售价兜底取价")
    void shouldResolveUnitPriceFromPriceList() {
        when(customerRepository.findById(7201L)).thenReturn(Optional.of(customer("0")));
        when(itemCatalog.findByCode("ERP-001")).thenReturn(Optional.of(item()));
        when(warehouseRepository.findById(7301L)).thenReturn(Optional.of(warehouse()));
        when(salesOrderRepository.nextDocNo(LocalDate.of(2026, 11, 4))).thenReturn("SO-20261104-0001");
        when(priceListAppService.resolve(eq(PriceType.SALES), eq(7201L), eq(3L), any()))
                .thenReturn(priceView("12.5"));

        SalesOrderView view = service.create(commandWithoutPrice());

        assertEquals(0, view.getLines().get(0).getUnitPrice().compareTo(new BigDecimal("12.5")));
        assertEquals(0, view.getTotalAmount().compareTo(new BigDecimal("25")));
        verify(salesOrderRepository).insert(any(SalesOrder.class));
    }

    @Test
    @DisplayName("单价为空且价目缺失时拒绝建单")
    void shouldRejectCreateWhenPriceMissing() {
        when(customerRepository.findById(7201L)).thenReturn(Optional.of(customer("0")));
        when(itemCatalog.findByCode("ERP-001")).thenReturn(Optional.of(item()));
        when(warehouseRepository.findById(7301L)).thenReturn(Optional.of(warehouse()));
        when(priceListAppService.resolve(eq(PriceType.SALES), eq(7201L), eq(3L), any()))
                .thenThrow(ErpErrorCode.exception(ErpErrorCode.PRICE_LIST_NOT_FOUND));

        BizException exception = assertThrows(BizException.class, () -> service.create(commandWithoutPrice()));

        assertEquals(ErpErrorCode.PRICE_LIST_NOT_FOUND, exception.getCode());
    }

    @Test
    @DisplayName("CRM 下发：按客户编码与缺省仓库建单并写来源字段")
    void shouldCreateFromCrm() {
        when(customerRepository.findByCode("CUS-001")).thenReturn(Optional.of(customer("0")));
        when(customerRepository.findById(7201L)).thenReturn(Optional.of(customer("0")));
        when(warehouseRepository.findFirstEnabled()).thenReturn(Optional.of(warehouse()));
        when(warehouseRepository.findById(7301L)).thenReturn(Optional.of(warehouse()));
        when(itemCatalog.findByCode("ERP-001")).thenReturn(Optional.of(item()));

        SalesOrderView view = service.createFromCrm(crmCommand());

        assertEquals("CRM-SO-SO-001", view.getDocNo());
        assertEquals("CRM", view.getSourceType());
        assertEquals("SO-001", view.getSourceId());
        assertEquals("SO-001", view.getCrmOrderNo());
        assertEquals(ScmStatus.DRAFT, view.getStatus());
        verify(salesOrderRepository).insert(any(SalesOrder.class));
    }

    @Test
    @DisplayName("CRM 下发：crmOrderNo 已存在时直接返回原单，不重复建单")
    void shouldReturnExistingCrmOrder() {
        when(salesOrderRepository.findByCrmOrderNo("SO-001")).thenReturn(Optional.of(existingCrmOrder()));

        SalesOrderView view = service.createFromCrm(crmCommand());

        assertEquals("CRM-SO-SO-001", view.getDocNo());
        verify(salesOrderRepository, never()).insert(any(SalesOrder.class));
    }

    @Test
    @DisplayName("CRM 下发：并发唯一键冲突后按 crmOrderNo 重查返回原单")
    void shouldRequeryAfterDuplicateKey() {
        when(salesOrderRepository.findByCrmOrderNo("SO-001"))
                .thenReturn(Optional.empty(), Optional.of(existingCrmOrder()));
        when(customerRepository.findByCode("CUS-001")).thenReturn(Optional.of(customer("0")));
        when(customerRepository.findById(7201L)).thenReturn(Optional.of(customer("0")));
        when(warehouseRepository.findFirstEnabled()).thenReturn(Optional.of(warehouse()));
        when(warehouseRepository.findById(7301L)).thenReturn(Optional.of(warehouse()));
        when(itemCatalog.findByCode("ERP-001")).thenReturn(Optional.of(item()));
        doThrow(new DuplicateKeyException("uk_so_crm_order_no"))
                .when(salesOrderRepository).insert(any(SalesOrder.class));

        SalesOrderView view = service.createFromCrm(crmCommand());

        assertEquals("CRM-SO-SO-001", view.getDocNo());
    }

    @Test
    @DisplayName("CRM 下发：客户编码未在 ERP 维护时拒绝建单")
    void shouldRejectCrmOrderWhenCustomerMissing() {
        when(salesOrderRepository.findByCrmOrderNo("SO-001")).thenReturn(Optional.empty());
        when(customerRepository.findByCode("CUS-001")).thenReturn(Optional.empty());

        BizException exception = assertThrows(BizException.class, () -> service.createFromCrm(crmCommand()));

        assertEquals(ErpErrorCode.CUSTOMER_NOT_FOUND, exception.getCode());
    }

    @Test
    @DisplayName("信用额度不足时审核拒绝")
    void shouldRejectApproveWhenCreditExceeded() {
        SalesOrder order = draftOrder();
        when(salesOrderRepository.findById(1L)).thenReturn(Optional.of(order));
        when(customerRepository.findById(7201L)).thenReturn(Optional.of(customer("100")));
        when(arApAppService.outstandingReceivable(7201L)).thenReturn(new BigDecimal("90"));
        when(salesOrderRepository.reservedAmount(7201L)).thenReturn(BigDecimal.ZERO);

        BizException exception = assertThrows(BizException.class, () -> service.approve(1L));

        assertEquals(ErpErrorCode.CREDIT_LIMIT_EXCEEDED, exception.getCode());
    }

    @Test
    @DisplayName("在途预占计入信用占用，审核仍超限拒绝")
    void shouldRejectApproveWhenReservedExceeded() {
        SalesOrder order = draftOrder();
        when(salesOrderRepository.findById(1L)).thenReturn(Optional.of(order));
        when(customerRepository.findById(7201L)).thenReturn(Optional.of(customer("100")));
        when(arApAppService.outstandingReceivable(7201L)).thenReturn(new BigDecimal("60"));
        when(salesOrderRepository.reservedAmount(7201L)).thenReturn(new BigDecimal("30"));

        BizException exception = assertThrows(BizException.class, () -> service.approve(1L));

        assertEquals(ErpErrorCode.CREDIT_LIMIT_EXCEEDED, exception.getCode());
    }

    @Test
    @DisplayName("发货前未结应收与在途预占合计超限拒绝")
    void shouldRejectShipWhenReservedExceeded() {
        SalesOrder order = approvedOrder();
        when(salesOrderRepository.findById(1L)).thenReturn(Optional.of(order));
        when(customerRepository.findById(7201L)).thenReturn(Optional.of(customer("100")));
        when(arApAppService.outstandingReceivable(7201L)).thenReturn(new BigDecimal("60"));
        when(salesOrderRepository.reservedAmount(7201L)).thenReturn(new BigDecimal("50"));
        StockBalance balance = new StockBalance();
        balance.setItemId(3L);
        balance.setWarehouseId(7301L);
        balance.setQuantity(new BigDecimal("10"));
        balance.setAmount(new BigDecimal("100"));
        when(stockRepository.findBalance(3L, 7301L)).thenReturn(Optional.of(balance));

        BizException exception = assertThrows(BizException.class, () -> service.ship(1L, shipCommand(), 99L));

        assertEquals(ErpErrorCode.CREDIT_LIMIT_EXCEEDED, exception.getCode());
    }

    @Test
    @DisplayName("发货前未结应收与在途预占合计未超限时放行")
    void shouldShipWhenReservedWithinLimit() {
        SalesOrder order = approvedOrder();
        when(salesOrderRepository.findById(1L)).thenReturn(Optional.of(order));
        when(customerRepository.findById(7201L)).thenReturn(Optional.of(customer("100")));
        when(arApAppService.outstandingReceivable(7201L)).thenReturn(new BigDecimal("40"));
        when(salesOrderRepository.reservedAmount(7201L)).thenReturn(new BigDecimal("50"));
        StockBalance balance = new StockBalance();
        balance.setItemId(3L);
        balance.setWarehouseId(7301L);
        balance.setQuantity(new BigDecimal("10"));
        balance.setAmount(new BigDecimal("100"));
        when(stockRepository.findBalance(3L, 7301L)).thenReturn(Optional.of(balance));

        SalesOrderView view = service.ship(1L, shipCommand(), 99L);

        assertEquals(ScmStatus.SHIPPED, view.getStatus());
        verify(arApAppService).createReceivable(any());
    }

    @Test
    @DisplayName("信用占用查询：可用额度为额度减去应收与在途预占")
    void shouldReturnCreditUsage() {
        when(customerRepository.findById(7201L)).thenReturn(Optional.of(customer("100")));
        when(arApAppService.outstandingReceivable(7201L)).thenReturn(new BigDecimal("40"));
        when(salesOrderRepository.reservedAmount(7201L)).thenReturn(new BigDecimal("50"));

        CreditUsageView view = service.creditUsage(7201L);

        assertEquals(7201L, view.getCustomerId());
        assertEquals(new BigDecimal("100"), view.getCreditLimit());
        assertEquals(new BigDecimal("40"), view.getOutstanding());
        assertEquals(new BigDecimal("50"), view.getReserved());
        assertEquals(new BigDecimal("90"), view.getOccupied());
        assertEquals(new BigDecimal("10"), view.getAvailable());
        assertFalse(view.getExceeded());
        assertFalse(view.getUnlimited());
    }

    @Test
    @DisplayName("信用占用查询：额度为 0 视为不限，可用额度为空")
    void shouldReturnUnlimitedCreditUsage() {
        when(customerRepository.findById(7201L)).thenReturn(Optional.of(customer("0")));
        when(arApAppService.outstandingReceivable(7201L)).thenReturn(new BigDecimal("40"));
        when(salesOrderRepository.reservedAmount(7201L)).thenReturn(BigDecimal.ZERO);

        CreditUsageView view = service.creditUsage(7201L);

        assertTrue(view.getUnlimited());
        assertNull(view.getAvailable());
        assertFalse(view.getExceeded());
        assertEquals(new BigDecimal("40"), view.getOccupied());
    }

    @Test
    @DisplayName("审核通过：状态变为已审核")
    void shouldApproveWhenNoCreditLimit() {
        SalesOrder order = draftOrder();
        when(salesOrderRepository.findById(1L)).thenReturn(Optional.of(order));
        when(customerRepository.findById(7201L)).thenReturn(Optional.of(customer("0")));

        SalesOrderView view = service.approve(1L);

        assertEquals(ScmStatus.APPROVED, view.getStatus());
        verify(salesOrderRepository).update(any(SalesOrder.class));
    }

    @Test
    @DisplayName("发货：出库结转成本、生成应收并自动记账")
    void shouldShipAndPostReceivable() {
        SalesOrder order = approvedOrder();
        when(salesOrderRepository.findById(1L)).thenReturn(Optional.of(order));
        when(customerRepository.findById(7201L)).thenReturn(Optional.of(customer("0")));
        StockBalance balance = new StockBalance();
        balance.setItemId(3L);
        balance.setWarehouseId(7301L);
        balance.setQuantity(new BigDecimal("10"));
        balance.setAmount(new BigDecimal("100"));
        when(stockRepository.findBalance(3L, 7301L)).thenReturn(Optional.of(balance));

        SalesOrderView view = service.ship(1L, shipCommand(), 99L);

        assertEquals(ScmStatus.SHIPPED, view.getStatus());
        assertEquals(0, balance.getQuantity().compareTo(new BigDecimal("5")));
        verify(stockRepository).insertMovement(any());
        verify(arApAppService).createReceivable(any());
        verify(autoVoucherAppService).postShipment(any());
    }

    @Test
    @DisplayName("无库存时发货拒绝")
    void shouldRejectShipWithoutStock() {
        SalesOrder order = approvedOrder();
        when(salesOrderRepository.findById(1L)).thenReturn(Optional.of(order));
        when(stockRepository.findBalance(3L, 7301L)).thenReturn(Optional.empty());

        BizException exception = assertThrows(BizException.class, () -> service.ship(1L, shipCommand(), 99L));

        assertEquals(ErpErrorCode.STOCK_NOT_FOUND, exception.getCode());
    }

    @Test
    @DisplayName("发货指定批次：批次未登记拒绝")
    void shouldRejectShipWithUnknownBatch() {
        SalesOrder order = approvedOrder();
        when(salesOrderRepository.findById(1L)).thenReturn(Optional.of(order));
        when(stockRepository.findBatch(3L, "B1")).thenReturn(Optional.empty());

        BizException exception = assertThrows(BizException.class,
                () -> service.ship(1L, shipCommandWithBatch("B1"), 99L));

        assertEquals(ErpErrorCode.BATCH_NOT_FOUND, exception.getCode());
    }

    @Test
    @DisplayName("发货指定批次：批次可用量不足拒绝")
    void shouldRejectShipWhenBatchQuantityInsufficient() {
        SalesOrder order = approvedOrder();
        when(salesOrderRepository.findById(1L)).thenReturn(Optional.of(order));
        when(stockRepository.findBatch(3L, "B1")).thenReturn(Optional.of(batch("B1")));
        when(stockRepository.batchQuantity(3L, 7301L, "B1")).thenReturn(new BigDecimal("3"));

        BizException exception = assertThrows(BizException.class,
                () -> service.ship(1L, shipCommandWithBatch("B1"), 99L));

        assertEquals(ErpErrorCode.BATCH_QUANTITY_EXCEEDED, exception.getCode());
    }

    @Test
    @DisplayName("发货指定批次：校验通过后写批次流水")
    void shouldShipWithBatch() {
        SalesOrder order = approvedOrder();
        when(salesOrderRepository.findById(1L)).thenReturn(Optional.of(order));
        when(customerRepository.findById(7201L)).thenReturn(Optional.of(customer("0")));
        when(stockRepository.findBatch(3L, "B1")).thenReturn(Optional.of(batch("B1")));
        when(stockRepository.batchQuantity(3L, 7301L, "B1")).thenReturn(new BigDecimal("6"));
        StockBalance balance = new StockBalance();
        balance.setItemId(3L);
        balance.setWarehouseId(7301L);
        balance.setQuantity(new BigDecimal("10"));
        balance.setAmount(new BigDecimal("100"));
        when(stockRepository.findBalance(3L, 7301L)).thenReturn(Optional.of(balance));

        SalesOrderView view = service.ship(1L, shipCommandWithBatch("B1"), 99L);

        assertEquals(ScmStatus.SHIPPED, view.getStatus());
        ArgumentCaptor<StockMovement> captor = ArgumentCaptor.forClass(StockMovement.class);
        verify(stockRepository).insertMovement(captor.capture());
        assertEquals("B1", captor.getValue().getBatchNo());
    }

    /**
     * 构造指定批次的发货命令。
     *
     * @param batchNo 批次号
     * @return 命令
     */
    private ShipCommand shipCommandWithBatch(String batchNo) {
        ShipCommand command = shipCommand();
        command.getLines().get(0).setBatchNo(batchNo);
        return command;
    }

    /**
     * 构造批次。
     *
     * @param batchNo 批次号
     * @return 批次
     */
    private StockBatch batch(String batchNo) {
        StockBatch batch = new StockBatch();
        batch.setId(1L);
        batch.setBatchNo(batchNo);
        batch.setItemId(3L);
        return batch;
    }

    /**
     * 构造 CRM 下发命令。
     *
     * @return 命令
     */
    private SalesOrderInternalCreateCommand crmCommand() {
        SalesOrderInternalCreateCommand command = new SalesOrderInternalCreateCommand();
        command.setCrmOrderNo("SO-001");
        command.setCrmCustomerCode("CUS-001");
        command.setDocDate(LocalDate.of(2026, 11, 7));
        SalesOrderInternalCreateCommand.Line line = new SalesOrderInternalCreateCommand.Line();
        line.setItemCode("ERP-001");
        line.setQuantity(new BigDecimal("2"));
        line.setUnitPrice(new BigDecimal("10"));
        command.setLines(List.of(line));
        return command;
    }

    /**
     * 构造 CRM 已下发的 ERP 原单。
     *
     * @return 订单
     */
    private SalesOrder existingCrmOrder() {
        SalesOrder order = draftOrder();
        order.setDocNo("CRM-SO-SO-001");
        order.setSourceType("CRM");
        order.setSourceId("SO-001");
        order.setCrmOrderNo("SO-001");
        return order;
    }

    /**
     * 构造创建命令。
     *
     * @return 命令
     */
    private SalesOrderCreateCommand command() {
        SalesOrderCreateCommand command = new SalesOrderCreateCommand();
        command.setCustomerId(7201L);
        command.setDocDate(LocalDate.of(2026, 11, 4));
        command.setWarehouseId(7301L);
        SalesOrderCreateCommand.Line line = new SalesOrderCreateCommand.Line();
        line.setItemCode("ERP-001");
        line.setQuantity(new BigDecimal("2"));
        line.setUnitPrice(new BigDecimal("10"));
        command.setLines(List.of(line));
        return command;
    }

    /**
     * 构造单价为空的创建命令。
     *
     * @return 命令
     */
    private SalesOrderCreateCommand commandWithoutPrice() {
        SalesOrderCreateCommand command = command();
        command.getLines().get(0).setUnitPrice(null);
        return command;
    }

    /**
     * 构造价目视图。
     *
     * @param price 单价
     * @return 视图
     */
    private PriceListView priceView(String price) {
        PriceListView view = new PriceListView();
        view.setPrice(new BigDecimal(price));
        return view;
    }

    /**
     * 构造发货命令。
     *
     * @return 命令
     */
    private ShipCommand shipCommand() {
        ShipCommand command = new ShipCommand();
        command.setShipDate(LocalDate.of(2026, 11, 4));
        ShipCommand.Line line = new ShipCommand.Line();
        line.setLineNo(1);
        line.setQuantity(new BigDecimal("5"));
        command.setLines(List.of(line));
        return command;
    }

    /**
     * 构造草稿订单。
     *
     * @return 订单
     */
    private SalesOrder draftOrder() {
        SalesOrder order = new SalesOrder();
        order.setId(1L);
        order.setDocNo("SO-001");
        order.setCustomerId(7201L);
        order.setCustomerName("客户A");
        order.setWarehouseId(7301L);
        order.setCurrency("CNY");
        order.setStatus(ScmStatus.DRAFT);
        SalesOrderLine line = new SalesOrderLine();
        line.setLineNo(1);
        line.setItemId(3L);
        line.setItemCode("ERP-001");
        line.setItemName("物料A");
        line.setQuantity(new BigDecimal("5"));
        line.setShippedQuantity(BigDecimal.ZERO);
        line.setUnitPrice(new BigDecimal("10"));
        order.setLines(List.of(line));
        order.calculateTotal();
        return order;
    }

    /**
     * 构造已审核订单。
     *
     * @return 订单
     */
    private SalesOrder approvedOrder() {
        SalesOrder order = draftOrder();
        order.approve();
        return order;
    }

    /**
     * 构造客户。
     *
     * @param creditLimit 信用额度
     * @return 客户
     */
    private Customer customer(String creditLimit) {
        Customer customer = new Customer();
        customer.setId(7201L);
        customer.setCode("CUS-001");
        customer.setName("客户A");
        customer.setCreditLimit(new BigDecimal(creditLimit));
        customer.setStatus(MasterDataStatus.ENABLED);
        return customer;
    }

    /**
     * 构造物料快照。
     *
     * @return 快照
     */
    private ItemSnapshot item() {
        ItemSnapshot snapshot = new ItemSnapshot();
        snapshot.setId(3L);
        snapshot.setCode("ERP-001");
        snapshot.setName("物料A");
        snapshot.setStatus(MasterDataStatus.ENABLED);
        return snapshot;
    }

    /**
     * 构造仓库。
     *
     * @return 仓库
     */
    private Warehouse warehouse() {
        Warehouse warehouse = new Warehouse();
        warehouse.setId(7301L);
        warehouse.setCode("WH-001");
        warehouse.setName("主仓");
        warehouse.setStatus(MasterDataStatus.ENABLED);
        return warehouse;
    }
}
