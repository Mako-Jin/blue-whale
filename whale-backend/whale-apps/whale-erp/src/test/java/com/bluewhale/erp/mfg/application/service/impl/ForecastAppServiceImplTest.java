package com.bluewhale.erp.mfg.application.service.impl;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.erp.common.ErpErrorCode;
import com.bluewhale.erp.masterdata.domain.model.MasterDataStatus;
import com.bluewhale.erp.mfg.application.command.ForecastCreateCommand;
import com.bluewhale.erp.mfg.application.view.ForecastAccuracyView;
import com.bluewhale.erp.mfg.application.view.ForecastView;
import com.bluewhale.erp.mfg.domain.model.Forecast;
import com.bluewhale.erp.mfg.domain.model.ForecastAccuracyQuery;
import com.bluewhale.erp.mfg.domain.model.ForecastLine;
import com.bluewhale.erp.mfg.domain.model.MfgQuery;
import com.bluewhale.erp.mfg.domain.model.MfgStatus;
import com.bluewhale.erp.mfg.domain.repository.ForecastRepository;
import com.bluewhale.erp.scm.domain.port.ItemCatalog;
import com.bluewhale.erp.scm.domain.port.ItemSnapshot;
import com.bluewhale.erp.scm.domain.port.ShipmentCatalog;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * {@link ForecastAppServiceImpl} 单元测试。
 *
 * @author BlueWhale
 */
class ForecastAppServiceImplTest {

    private final ForecastRepository forecastRepository = mock(ForecastRepository.class);

    private final ItemCatalog itemCatalog = mock(ItemCatalog.class);

    private final ShipmentCatalog shipmentCatalog = mock(ShipmentCatalog.class);

    private final ForecastAppServiceImpl service =
            new ForecastAppServiceImpl(forecastRepository, itemCatalog, shipmentCatalog);

    @Test
    @DisplayName("新增预测：快照物料并汇总数量")
    void shouldCreateForecast() {
        when(itemCatalog.findByCode("ERP-001")).thenReturn(Optional.of(item()));
        when(forecastRepository.nextBatchNo("2026-11")).thenReturn("FC-202611-0001");

        ForecastView view = service.create(command());

        assertEquals("FC-202611-0001", view.getBatchNo());
        assertEquals(MfgStatus.DRAFT, view.getStatus());
        assertEquals(Integer.valueOf(1), view.getVersion());
        assertEquals("物料A", view.getLines().get(0).getItemName());
        assertEquals(0, view.getTotalQuantity().compareTo(new BigDecimal("10")));
        verify(forecastRepository).insert(any(Forecast.class));
    }

    @Test
    @DisplayName("期间格式非法拒绝建单")
    void shouldRejectInvalidPeriod() {
        ForecastCreateCommand command = command();
        command.setPeriod("202611");

        BizException exception = assertThrows(BizException.class, () -> service.create(command));

        assertEquals(ErpErrorCode.MFG_INVALID, exception.getCode());
    }

    @Test
    @DisplayName("发布预测")
    void shouldPublish() {
        Forecast forecast = draftForecast();
        when(forecastRepository.findById(1L)).thenReturn(Optional.of(forecast));

        ForecastView view = service.publish(1L);

        assertEquals(MfgStatus.PUBLISHED, view.getStatus());
        verify(forecastRepository).update(any(Forecast.class));
    }

    @Test
    @DisplayName("取消预测")
    void shouldCancel() {
        Forecast forecast = draftForecast();
        when(forecastRepository.findById(1L)).thenReturn(Optional.of(forecast));

        ForecastView view = service.cancel(1L);

        assertEquals(MfgStatus.CANCELLED, view.getStatus());
    }

    @Test
    @DisplayName("分页查询返回总条数")
    void shouldPage() {
        when(forecastRepository.page(any())).thenReturn(List.of(draftForecast()));
        when(forecastRepository.count(any())).thenReturn(1L);

        var page = service.page(new MfgQuery());

        assertEquals(1, page.getRecords().size());
        assertEquals(1L, page.getTotal());
    }

    @Test
    @DisplayName("准确率回算：预测与发货一致时准确率为 1")
    void shouldComputeFullAccuracyWhenMatched() {
        when(forecastRepository.findLatestPublished("2026-11")).thenReturn(Optional.of(publishedForecast()));
        when(shipmentCatalog.shippedQuantityByItem(
                LocalDateTime.of(2026, 11, 1, 0, 0), LocalDateTime.of(2026, 12, 1, 0, 0)))
                .thenReturn(Map.of(3L, new BigDecimal("10")));

        List<ForecastAccuracyView> views = service.accuracy(query(null));

        assertEquals(1, views.size());
        ForecastAccuracyView view = views.get(0);
        assertEquals("2026-11", view.getPeriod());
        assertEquals("ERP-001", view.getItemCode());
        assertEquals(0, view.getForecastQuantity().compareTo(new BigDecimal("10.0000")));
        assertEquals(0, view.getActualQuantity().compareTo(new BigDecimal("10.0000")));
        assertEquals(0, view.getVariance().signum());
        assertEquals(0, view.getAccuracyRate().compareTo(BigDecimal.ONE));
    }

    @Test
    @DisplayName("准确率回算：偏差按 max(实际,1) 归一")
    void shouldComputeAccuracyWithDeviation() {
        when(forecastRepository.findLatestPublished("2026-11")).thenReturn(Optional.of(publishedForecast()));
        when(shipmentCatalog.shippedQuantityByItem(
                LocalDateTime.of(2026, 11, 1, 0, 0), LocalDateTime.of(2026, 12, 1, 0, 0)))
                .thenReturn(Map.of(3L, new BigDecimal("8")));

        ForecastAccuracyView view = service.accuracy(query(null)).get(0);

        assertEquals(0, view.getVariance().compareTo(new BigDecimal("-2.0000")));
        assertEquals(0, view.getAccuracyRate().compareTo(new BigDecimal("0.7500")));
    }

    @Test
    @DisplayName("准确率回算：无实际发货时准确率为 0 且不下探为负")
    void shouldClampAccuracyWhenNoShipment() {
        when(forecastRepository.findLatestPublished("2026-11")).thenReturn(Optional.of(publishedForecast()));
        when(shipmentCatalog.shippedQuantityByItem(
                LocalDateTime.of(2026, 11, 1, 0, 0), LocalDateTime.of(2026, 12, 1, 0, 0)))
                .thenReturn(Map.of());

        ForecastAccuracyView view = service.accuracy(query(null)).get(0);

        assertEquals(0, view.getActualQuantity().signum());
        assertEquals(0, view.getAccuracyRate().signum());
    }

    @Test
    @DisplayName("准确率回算：期间无已发布预测返回空且不查询发货")
    void shouldReturnEmptyWhenNoPublishedForecast() {
        when(forecastRepository.findLatestPublished("2026-11")).thenReturn(Optional.empty());

        List<ForecastAccuracyView> views = service.accuracy(query(null));

        assertTrue(views.isEmpty());
        verify(shipmentCatalog, never()).shippedQuantityByItem(any(), any());
    }

    @Test
    @DisplayName("准确率回算：按物料关键字过滤")
    void shouldFilterByKeyword() {
        when(forecastRepository.findLatestPublished("2026-11")).thenReturn(Optional.of(publishedForecast()));
        when(shipmentCatalog.shippedQuantityByItem(
                LocalDateTime.of(2026, 11, 1, 0, 0), LocalDateTime.of(2026, 12, 1, 0, 0)))
                .thenReturn(Map.of(3L, new BigDecimal("10")));

        assertTrue(service.accuracy(query("不存在")).isEmpty());
        assertEquals(1, service.accuracy(query("ERP-001")).size());
    }

    @Test
    @DisplayName("准确率回算：期间缺失或非法拒绝")
    void shouldRejectInvalidAccuracyPeriod() {
        ForecastAccuracyQuery query = new ForecastAccuracyQuery();

        BizException exception = assertThrows(BizException.class, () -> service.accuracy(query));

        assertEquals(ErpErrorCode.MFG_INVALID, exception.getCode());
    }

    /**
     * 构造创建命令。
     *
     * @return 命令
     */
    private ForecastCreateCommand command() {
        ForecastCreateCommand command = new ForecastCreateCommand();
        command.setPeriod("2026-11");
        command.setVersion(1);
        ForecastCreateCommand.Line line = new ForecastCreateCommand.Line();
        line.setItemCode("ERP-001");
        line.setQuantity(new BigDecimal("10"));
        command.setLines(List.of(line));
        return command;
    }

    /**
     * 构造草稿预测。
     *
     * @return 预测
     */
    private Forecast draftForecast() {
        Forecast forecast = new Forecast();
        forecast.setId(1L);
        forecast.setBatchNo("FC-001");
        forecast.setPeriod("2026-11");
        forecast.setVersion(1);
        forecast.setStatus(MfgStatus.DRAFT);
        ForecastLine line = new ForecastLine();
        line.setLineNo(1);
        line.setItemId(3L);
        line.setItemCode("ERP-001");
        line.setItemName("物料A");
        line.setQuantity(new BigDecimal("10"));
        forecast.setLines(List.of(line));
        forecast.setTotalQuantity(new BigDecimal("10"));
        return forecast;
    }

    /**
     * 构造已发布预测。
     *
     * @return 预测
     */
    private Forecast publishedForecast() {
        Forecast forecast = draftForecast();
        forecast.setStatus(MfgStatus.PUBLISHED);
        return forecast;
    }

    /**
     * 构造准确率查询。
     *
     * @param keyword 物料关键字
     * @return 查询
     */
    private ForecastAccuracyQuery query(String keyword) {
        ForecastAccuracyQuery query = new ForecastAccuracyQuery();
        query.setPeriod("2026-11");
        query.setKeyword(keyword);
        return query;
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
}
