package com.bluewhale.erp.finance.application.service.impl;

import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.erp.common.ErpErrorCode;
import com.bluewhale.erp.finance.application.command.AssetDepreciationCommand;
import com.bluewhale.erp.finance.application.command.AssetDisposalCommand;
import com.bluewhale.erp.finance.application.command.AutoVoucherCommand;
import com.bluewhale.erp.finance.application.command.FixedAssetCreateCommand;
import com.bluewhale.erp.finance.application.command.FixedAssetUpdateCommand;
import com.bluewhale.erp.finance.application.service.AssetAppService;
import com.bluewhale.erp.finance.application.service.AutoVoucherAppService;
import com.bluewhale.erp.finance.application.view.AssetDepreciationView;
import com.bluewhale.erp.finance.application.view.DepreciationRunView;
import com.bluewhale.erp.finance.application.view.FixedAssetView;
import com.bluewhale.erp.finance.domain.model.AssetDepreciation;
import com.bluewhale.erp.finance.domain.model.FinanceStatus;
import com.bluewhale.erp.finance.domain.model.FixedAsset;
import com.bluewhale.erp.finance.domain.model.FixedAssetQuery;
import com.bluewhale.erp.finance.domain.repository.FixedAssetRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.List;

/**
 * 固定资产应用服务实现。
 *
 * <p>折旧按月计提，同期间只允许一次；处置一次性完成并生成处置凭证。
 * 资产购入、折旧、处置的凭证统一走 {@link AutoVoucherAppService}，按来源单据幂等。</p>
 *
 * @author BlueWhale
 */
@Service
@RequiredArgsConstructor
public class AssetAppServiceImpl implements AssetAppService {

    /** 期间格式 */
    private static final DateTimeFormatter PERIOD_FORMATTER = DateTimeFormatter.ofPattern("yyyyMM");

    private final FixedAssetRepository fixedAssetRepository;

    private final AutoVoucherAppService autoVoucherAppService;

    @Override
    public PageResult<FixedAssetView> page(FixedAssetQuery query) {
        List<FixedAssetView> records = fixedAssetRepository.page(query).stream()
                .map(FixedAssetView::of)
                .toList();
        return PageResult.of(records, fixedAssetRepository.count(query), query.getCurrent(), query.getSize());
    }

    @Override
    public FixedAssetView detail(Long id) {
        return FixedAssetView.of(requireAsset(id));
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public FixedAssetView create(FixedAssetCreateCommand command, Long operatorId) {
        String assetNo = command.getAssetNo() == null ? null : command.getAssetNo().trim();
        if (fixedAssetRepository.findByNo(assetNo).isPresent()) {
            throw ErpErrorCode.exception(ErpErrorCode.ASSET_INVALID, "资产编号 " + assetNo + " 已存在");
        }
        FixedAsset asset = FixedAsset.create(assetNo, command.getName(), command.getCategory(),
                command.getDepartment(), command.getLocation(), command.getAcquisitionDate(),
                command.getOriginalCost(), command.getSalvageRate(), command.getUsefulLifeMonths(),
                command.getFundingAccount(), command.getRemark());
        fixedAssetRepository.insert(asset);
        if (!Boolean.FALSE.equals(command.getPostVoucher())) {
            AutoVoucherCommand voucher = new AutoVoucherCommand();
            voucher.setSourceType(FinanceStatus.SOURCE_ASSET_ACQUISITION);
            voucher.setSourceId(asset.getAssetNo());
            voucher.setVoucherDate(asset.getAcquisitionDate());
            voucher.setAmount(asset.getOriginalCost());
            voucher.setOffsetAccount(asset.getFundingAccount());
            voucher.setOperatorId(operatorId);
            voucher.setRemark("固定资产购入 " + asset.getAssetNo());
            autoVoucherAppService.postAssetAcquisition(voucher);
        }
        return FixedAssetView.of(asset);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public FixedAssetView update(Long id, FixedAssetUpdateCommand command) {
        FixedAsset asset = requireAsset(id);
        asset.updateBasic(command.getName(), command.getCategory(), command.getDepartment(),
                command.getLocation(), command.getRemark());
        fixedAssetRepository.update(asset);
        return FixedAssetView.of(asset);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public DepreciationRunView depreciate(AssetDepreciationCommand command, Long operatorId) {
        String periodCode = command.getPeriodCode();
        YearMonth period = parsePeriod(periodCode);
        if (fixedAssetRepository.existsDepreciation(periodCode)) {
            throw ErpErrorCode.exception(ErpErrorCode.ASSET_PERIOD_ALREADY_DEPRECIATED);
        }
        LocalDate voucherDate = command.getVoucherDate() == null ? period.atEndOfMonth() : command.getVoucherDate();
        List<FixedAsset> assets = new ArrayList<>();
        List<BigDecimal> amounts = new ArrayList<>();
        BigDecimal total = BigDecimal.ZERO;
        for (FixedAsset asset : fixedAssetRepository.listInUse()) {
            BigDecimal amount = asset.depreciationAmount(periodCode);
            if (amount.signum() > 0) {
                assets.add(asset);
                amounts.add(amount);
                total = total.add(amount);
            }
        }
        DepreciationRunView view = new DepreciationRunView();
        view.setPeriodCode(periodCode);
        view.setAssetCount(assets.size());
        view.setTotalAmount(total.setScale(2, RoundingMode.HALF_UP));
        if (assets.isEmpty()) {
            return view;
        }
        AutoVoucherCommand voucher = new AutoVoucherCommand();
        voucher.setSourceType(FinanceStatus.SOURCE_ASSET_DEPRECIATION);
        voucher.setSourceId(periodCode);
        voucher.setVoucherDate(voucherDate);
        voucher.setAmount(total);
        voucher.setOperatorId(operatorId);
        voucher.setRemark("固定资产折旧 " + periodCode);
        Long voucherId = autoVoucherAppService.postAssetDepreciation(voucher);
        view.setVoucherId(voucherId);
        for (int index = 0; index < assets.size(); index++) {
            FixedAsset asset = assets.get(index);
            BigDecimal amount = amounts.get(index);
            asset.depreciate(amount);
            fixedAssetRepository.update(asset);
            AssetDepreciation depreciation = new AssetDepreciation();
            depreciation.setAssetId(asset.getId());
            depreciation.setAssetNo(asset.getAssetNo());
            depreciation.setPeriodCode(periodCode);
            depreciation.setAmount(amount);
            depreciation.setAccumulatedAfter(asset.getAccumulatedDepreciation());
            depreciation.setVoucherId(voucherId);
            fixedAssetRepository.insertDepreciation(depreciation);
        }
        return view;
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public FixedAssetView dispose(Long id, AssetDisposalCommand command, Long operatorId) {
        FixedAsset asset = requireAsset(id);
        BigDecimal accumulated = asset.getAccumulatedDepreciation();
        BigDecimal proceeds = command.getDisposalAmount() == null
                ? BigDecimal.ZERO : command.getDisposalAmount();
        AutoVoucherCommand voucher = new AutoVoucherCommand();
        voucher.setSourceType(FinanceStatus.SOURCE_ASSET_DISPOSAL);
        voucher.setSourceId(asset.getAssetNo());
        voucher.setVoucherDate(command.getVoucherDate() == null ? command.getDisposedDate() : command.getVoucherDate());
        voucher.setAmount(asset.getOriginalCost());
        voucher.setAccumulatedAmount(accumulated);
        voucher.setCostAmount(proceeds);
        voucher.setOffsetAccount(command.getOffsetAccount());
        voucher.setOperatorId(operatorId);
        voucher.setRemark("固定资产处置 " + asset.getAssetNo());
        autoVoucherAppService.postAssetDisposal(voucher);
        asset.dispose(command.getDisposedDate(), proceeds);
        fixedAssetRepository.update(asset);
        return FixedAssetView.of(asset);
    }

    @Override
    public List<AssetDepreciationView> depreciations(Long id) {
        requireAsset(id);
        return fixedAssetRepository.listDepreciations(id).stream()
                .map(AssetDepreciationView::of)
                .toList();
    }

    /**
     * 查询资产，不存在抛 404 语义异常。
     *
     * @param id 资产主键
     * @return 资产
     */
    private FixedAsset requireAsset(Long id) {
        return fixedAssetRepository.findById(id)
                .orElseThrow(() -> ErpErrorCode.exception(ErpErrorCode.ASSET_NOT_FOUND));
    }

    /**
     * 解析并校验期间编码。
     *
     * @param periodCode 期间编码 yyyyMM
     * @return 年月
     */
    private YearMonth parsePeriod(String periodCode) {
        if (!StringUtils.hasText(periodCode)) {
            throw ErpErrorCode.exception(ErpErrorCode.ASSET_INVALID, "计提期间不能为空");
        }
        try {
            return YearMonth.parse(periodCode, PERIOD_FORMATTER);
        } catch (DateTimeParseException exception) {
            throw ErpErrorCode.exception(ErpErrorCode.ASSET_INVALID, "计提期间格式应为 yyyyMM");
        }
    }
}
