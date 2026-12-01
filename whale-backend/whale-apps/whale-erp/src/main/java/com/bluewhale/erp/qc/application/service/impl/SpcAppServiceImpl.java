package com.bluewhale.erp.qc.application.service.impl;

import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.erp.common.ErpErrorCode;
import com.bluewhale.erp.qc.application.command.SpcSampleBatchCommand;
import com.bluewhale.erp.qc.application.service.SpcAppService;
import com.bluewhale.erp.qc.application.view.SpcCapabilityView;
import com.bluewhale.erp.qc.application.view.SpcSampleView;
import com.bluewhale.erp.qc.domain.model.ProcessCapability;
import com.bluewhale.erp.qc.domain.model.QcQuery;
import com.bluewhale.erp.qc.domain.model.SpcSample;
import com.bluewhale.erp.qc.domain.repository.SpcSampleRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * SPC 过程能力应用服务实现。
 *
 * <p>样本按批次录入，每个实测值一条记录；过程能力按「物料 + 质量特性 + 设备/工序」分组，
 * 规格限取组内最新非空值，样本不足或标准差为零时只返回统计量不计算指数。</p>
 *
 * @author BlueWhale
 */
@Service
@RequiredArgsConstructor
public class SpcAppServiceImpl implements SpcAppService {

    /** 过程能力默认统计天数 */
    private static final int DEFAULT_CAPABILITY_DAYS = 90;

    private final SpcSampleRepository spcSampleRepository;

    @Override
    public PageResult<SpcSampleView> pageSamples(QcQuery query) {
        List<SpcSampleView> records = spcSampleRepository.page(query).stream()
                .map(SpcSampleView::of).toList();
        return PageResult.of(records, spcSampleRepository.count(query), query.getCurrent(), query.getSize());
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public List<SpcSampleView> recordSamples(SpcSampleBatchCommand command) {
        List<SpcSampleView> views = new ArrayList<>();
        int sampleNo = 1;
        for (BigDecimal value : command.getValues()) {
            SpcSample sample = new SpcSample();
            sample.setItemCode(command.getItemCode());
            sample.setItemName(command.getItemName());
            sample.setCharacteristic(command.getCharacteristic());
            sample.setEquipmentNo(command.getEquipmentNo());
            sample.setUsl(command.getUsl());
            sample.setLsl(command.getLsl());
            sample.setTargetValue(command.getTargetValue());
            sample.setMeasuredValue(value);
            sample.setMeasureDate(command.getMeasureDate());
            sample.setSampleNo(sampleNo++);
            sample.setOperator(command.getOperator());
            sample.setRemark(command.getRemark());
            sample.validate();
            spcSampleRepository.insert(sample);
            views.add(SpcSampleView.of(sample));
        }
        return views;
    }

    @Override
    public List<SpcCapabilityView> capability(QcQuery query) {
        LocalDate to = query.getToDate() == null ? LocalDate.now() : query.getToDate();
        LocalDate from = query.getFromDate() == null
                ? to.minusDays(DEFAULT_CAPABILITY_DAYS - 1L) : query.getFromDate();
        if (from.isAfter(to)) {
            throw ErpErrorCode.exception(ErpErrorCode.DOC_DATE_INVALID, "统计开始日期不能晚于结束日期");
        }
        Map<String, List<SpcSample>> grouped = new LinkedHashMap<>();
        for (SpcSample sample : spcSampleRepository.listInRange(query.getItemCode(),
                query.getCharacteristic(), query.getEquipmentNo(), from, to)) {
            grouped.computeIfAbsent(groupKey(sample), key -> new ArrayList<>()).add(sample);
        }
        return grouped.values().stream()
                .map(this::toCapabilityView)
                .sorted(Comparator.comparing(SpcCapabilityView::getCpk,
                                Comparator.nullsLast(Comparator.<BigDecimal>naturalOrder()))
                        .thenComparing(SpcCapabilityView::getItemCode)
                        .thenComparing(SpcCapabilityView::getCharacteristic))
                .toList();
    }

    /**
     * 分组键：物料 + 质量特性 + 设备/工序。
     *
     * @param sample 样本
     * @return 分组键
     */
    private String groupKey(SpcSample sample) {
        return sample.getItemCode() + '|' + sample.getCharacteristic() + '|'
                + (sample.getEquipmentNo() == null ? "" : sample.getEquipmentNo());
    }

    /**
     * 将同一分组样本汇总为过程能力视图。
     *
     * @param samples 同一分组样本
     * @return 过程能力视图
     */
    private SpcCapabilityView toCapabilityView(List<SpcSample> samples) {
        SpcSample first = samples.get(0);
        BigDecimal usl = null;
        BigDecimal lsl = null;
        List<BigDecimal> values = new ArrayList<>(samples.size());
        for (SpcSample sample : samples) {
            values.add(sample.getMeasuredValue());
            if (sample.getUsl() != null) {
                usl = sample.getUsl();
            }
            if (sample.getLsl() != null) {
                lsl = sample.getLsl();
            }
        }
        ProcessCapability capability = ProcessCapability.of(values, usl, lsl);
        SpcCapabilityView view = new SpcCapabilityView();
        view.setItemCode(first.getItemCode());
        view.setItemName(first.getItemName());
        view.setCharacteristic(first.getCharacteristic());
        view.setEquipmentNo(first.getEquipmentNo());
        view.setSampleCount(capability.getSampleCount());
        view.setMean(capability.getMean());
        view.setStdDev(capability.getStdDev());
        view.setMinValue(capability.getMinValue());
        view.setMaxValue(capability.getMaxValue());
        view.setUsl(usl);
        view.setLsl(lsl);
        view.setCp(capability.getCp());
        view.setCpu(capability.getCpu());
        view.setCpl(capability.getCpl());
        view.setCpk(capability.getCpk());
        view.setGrade(capability.getGrade());
        return view;
    }
}
