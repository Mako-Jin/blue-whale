package com.bluewhale.erp.finance.application.service.impl;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.erp.common.ErpErrorCode;
import com.bluewhale.erp.finance.application.command.AssetDepreciationCommand;
import com.bluewhale.erp.finance.application.command.AssetDisposalCommand;
import com.bluewhale.erp.finance.application.command.AutoVoucherCommand;
import com.bluewhale.erp.finance.application.command.FixedAssetCreateCommand;
import com.bluewhale.erp.finance.application.service.AutoVoucherAppService;
import com.bluewhale.erp.finance.domain.model.FixedAsset;
import com.bluewhale.erp.finance.domain.model.FixedAssetQuery;
import com.bluewhale.erp.finance.domain.repository.FixedAssetRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * {@link AssetAppServiceImpl} 单元测试。
 *
 * @author BlueWhale
 */
class AssetAppServiceImplTest {

    private final FixedAssetRepository fixedAssetRepository = mock(FixedAssetRepository.class);

    private final AutoVoucherAppService autoVoucherAppService = mock(AutoVoucherAppService.class);

    private final AssetAppServiceImpl service = new AssetAppServiceImpl(fixedAssetRepository, autoVoucherAppService);

    @Test
    @DisplayName("建卡成功并生成购入凭证")
    void shouldCreateAssetAndPostVoucher() {
        when(fixedAssetRepository.findByNo("FA-001")).thenReturn(Optional.empty());

        var view = service.create(createCommand(), 99L);

        assertEquals("FA-001", view.getAssetNo());
        assertEquals("IN_USE", view.getStatus());
        verify(fixedAssetRepository).insert(any(FixedAsset.class));
        ArgumentCaptor<AutoVoucherCommand> captor = ArgumentCaptor.forClass(AutoVoucherCommand.class);
        verify(autoVoucherAppService).postAssetAcquisition(captor.capture());
        assertEquals("FA-001", captor.getValue().getSourceId());
        assertEquals(0, captor.getValue().getAmount().compareTo(new BigDecimal("12000")));
    }

    @Test
    @DisplayName("资产编号重复拒绝建卡")
    void shouldRejectDuplicateAssetNo() {
        when(fixedAssetRepository.findByNo("FA-001"))
                .thenReturn(Optional.of(asset("FA-001", "12000", 12, LocalDate.of(2026, 1, 1))));

        BizException exception = assertThrows(BizException.class, () -> service.create(createCommand(), 99L));

        assertEquals(ErpErrorCode.ASSET_INVALID, exception.getCode());
    }

    @Test
    @DisplayName("同期间重复计提折旧拒绝")
    void shouldRejectSecondDepreciationInSamePeriod() {
        when(fixedAssetRepository.existsDepreciation("202611")).thenReturn(true);

        BizException exception = assertThrows(BizException.class,
                () -> service.depreciate(depreciationCommand("202611"), 99L));

        assertEquals(ErpErrorCode.ASSET_PERIOD_ALREADY_DEPRECIATED, exception.getCode());
    }

    @Test
    @DisplayName("折旧计提：按资产逐条记录并汇总生成一张凭证")
    void shouldRunDepreciation() {
        when(fixedAssetRepository.existsDepreciation("202611")).thenReturn(false);
        when(fixedAssetRepository.listInUse()).thenReturn(List.of(
                asset("FA-001", "1200", 12, LocalDate.of(2026, 1, 1)),
                asset("FA-002", "1200", 12, LocalDate.of(2026, 12, 1))));
        when(autoVoucherAppService.postAssetDepreciation(any())).thenReturn(77L);

        var result = service.depreciate(depreciationCommand("202611"), 99L);

        assertEquals(1, result.getAssetCount());
        assertEquals(0, result.getTotalAmount().compareTo(new BigDecimal("100")));
        assertEquals(77L, result.getVoucherId());
        verify(fixedAssetRepository, times(1)).update(any(FixedAsset.class));
        verify(fixedAssetRepository, times(1)).insertDepreciation(any());
    }

    @Test
    @DisplayName("处置资产生成处置凭证并更新状态")
    void shouldDisposeAsset() {
        FixedAsset asset = asset("FA-001", "1200", 12, LocalDate.of(2026, 1, 1));
        asset.setAccumulatedDepreciation(new BigDecimal("300"));
        asset.setNetBookValue(new BigDecimal("900"));
        when(fixedAssetRepository.findById(1L)).thenReturn(Optional.of(asset));

        var view = service.dispose(1L, disposalCommand(), 99L);

        assertEquals("DISPOSED", view.getStatus());
        assertEquals(0, view.getNetBookValue().signum());
        ArgumentCaptor<AutoVoucherCommand> captor = ArgumentCaptor.forClass(AutoVoucherCommand.class);
        verify(autoVoucherAppService).postAssetDisposal(captor.capture());
        assertEquals(0, captor.getValue().getAccumulatedAmount().compareTo(new BigDecimal("300")));
        assertEquals(0, captor.getValue().getCostAmount().compareTo(new BigDecimal("500")));
        verify(fixedAssetRepository).update(asset);
    }

    @Test
    @DisplayName("资产不存在按 404 语义处理")
    void shouldRejectMissingAsset() {
        when(fixedAssetRepository.findById(9L)).thenReturn(Optional.empty());

        BizException exception = assertThrows(BizException.class, () -> service.detail(9L));

        assertEquals(ErpErrorCode.ASSET_NOT_FOUND, exception.getCode());
    }

    @Test
    @DisplayName("计提期间无资产需要折旧时不生成凭证")
    void shouldSkipVoucherWhenNothingToDepreciate() {
        when(fixedAssetRepository.existsDepreciation("202612")).thenReturn(false);
        when(fixedAssetRepository.listInUse()).thenReturn(List.of());

        var result = service.depreciate(depreciationCommand("202612"), 99L);

        assertEquals(0, result.getAssetCount());
        assertEquals(0, result.getTotalAmount().signum());
        verify(autoVoucherAppService, never()).postAssetDepreciation(any());
    }

    /**
     * 构造建卡命令。
     *
     * @return 命令
     */
    private FixedAssetCreateCommand createCommand() {
        FixedAssetCreateCommand command = new FixedAssetCreateCommand();
        command.setAssetNo("FA-001");
        command.setName("测试设备");
        command.setCategory("设备");
        command.setDepartment("生产部");
        command.setAcquisitionDate(LocalDate.of(2026, 1, 1));
        command.setOriginalCost(new BigDecimal("12000"));
        command.setSalvageRate(BigDecimal.ZERO);
        command.setUsefulLifeMonths(12);
        return command;
    }

    /**
     * 构造折旧命令。
     *
     * @param periodCode 期间
     * @return 命令
     */
    private AssetDepreciationCommand depreciationCommand(String periodCode) {
        AssetDepreciationCommand command = new AssetDepreciationCommand();
        command.setPeriodCode(periodCode);
        return command;
    }

    /**
     * 构造处置命令。
     *
     * @return 命令
     */
    private AssetDisposalCommand disposalCommand() {
        AssetDisposalCommand command = new AssetDisposalCommand();
        command.setDisposedDate(LocalDate.of(2026, 11, 30));
        command.setDisposalAmount(new BigDecimal("500"));
        return command;
    }

    /**
     * 构造资产。
     *
     * @param assetNo 编号
     * @param cost 原值
     * @param months 使用月数
     * @param date 购入日期
     * @return 资产
     */
    private FixedAsset asset(String assetNo, String cost, int months, LocalDate date) {
        FixedAsset asset = FixedAsset.create(assetNo, "测试设备", "设备", "生产部", null, date,
                new BigDecimal(cost), BigDecimal.ZERO, months, null, null);
        asset.setId(1L);
        return asset;
    }
}
