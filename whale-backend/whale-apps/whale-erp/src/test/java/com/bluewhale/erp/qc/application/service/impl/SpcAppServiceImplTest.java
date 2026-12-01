package com.bluewhale.erp.qc.application.service.impl;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.erp.common.ErpErrorCode;
import com.bluewhale.erp.qc.application.command.SpcSampleBatchCommand;
import com.bluewhale.erp.qc.application.view.SpcCapabilityView;
import com.bluewhale.erp.qc.application.view.SpcSampleView;
import com.bluewhale.erp.qc.domain.model.QcQuery;
import com.bluewhale.erp.qc.domain.model.SpcSample;
import com.bluewhale.erp.qc.domain.repository.SpcSampleRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * {@link SpcAppServiceImpl} 单元测试。
 *
 * @author BlueWhale
 */
class SpcAppServiceImplTest {

    private final SpcSampleRepository spcSampleRepository = mock(SpcSampleRepository.class);

    private final SpcAppServiceImpl service = new SpcAppServiceImpl(spcSampleRepository);

    @Test
    @DisplayName("批量录入为每个实测值生成一条样本")
    void shouldRecordOneSamplePerValue() {
        SpcSampleBatchCommand command = command();
        command.setValues(List.of(new BigDecimal("10.01"), new BigDecimal("10.02"), new BigDecimal("10.03")));

        List<SpcSampleView> views = service.recordSamples(command);

        assertEquals(3, views.size());
        assertEquals(1, views.get(0).getSampleNo());
        assertEquals(3, views.get(2).getSampleNo());
        verify(spcSampleRepository, times(3)).insert(any(SpcSample.class));
    }

    @Test
    @DisplayName("规格上限不大于下限拒绝录入")
    void shouldRejectInvalidSpecLimits() {
        SpcSampleBatchCommand command = command();
        command.setUsl(new BigDecimal("5"));
        command.setLsl(new BigDecimal("6"));

        BizException exception = assertThrows(BizException.class, () -> service.recordSamples(command));

        assertEquals(ErpErrorCode.QC_INVALID, exception.getCode());
        verify(spcSampleRepository, never()).insert(any(SpcSample.class));
    }

    @Test
    @DisplayName("过程能力按物料与特性分组并按 Cpk 升序")
    void shouldGroupCapabilityAndSortByCpk() {
        when(spcSampleRepository.listInRange(isNull(), isNull(), isNull(), any(), any()))
                .thenReturn(List.of(
                        sample("ITEM-A", "外径", "9"),
                        sample("ITEM-A", "外径", "10"),
                        sample("ITEM-A", "外径", "11"),
                        sample("ITEM-B", "长度", "10"),
                        sample("ITEM-B", "长度", "10.5"),
                        sample("ITEM-B", "长度", "11")));

        List<SpcCapabilityView> views = service.capability(new QcQuery());

        assertEquals(2, views.size());
        assertEquals("ITEM-A", views.get(0).getItemCode());
        assertEquals("ITEM-B", views.get(1).getItemCode());
        assertEquals(0, views.get(0).getCpk().compareTo(new BigDecimal("1.3333")));
    }

    @Test
    @DisplayName("统计开始日期晚于结束日期拒绝")
    void shouldRejectInvertedRange() {
        QcQuery query = new QcQuery();
        query.setFromDate(LocalDate.of(2026, 12, 2));
        query.setToDate(LocalDate.of(2026, 12, 1));

        BizException exception = assertThrows(BizException.class, () -> service.capability(query));

        assertEquals(ErpErrorCode.DOC_DATE_INVALID, exception.getCode());
    }

    /**
     * 构造批量录入命令。
     *
     * @return 命令
     */
    private SpcSampleBatchCommand command() {
        SpcSampleBatchCommand command = new SpcSampleBatchCommand();
        command.setItemCode("ITEM-A");
        command.setCharacteristic("外径");
        command.setMeasureDate(LocalDate.of(2026, 12, 1));
        command.setUsl(new BigDecimal("11"));
        command.setLsl(new BigDecimal("9"));
        command.setValues(List.of(new BigDecimal("10.01")));
        return command;
    }

    /**
     * 构造样本。
     *
     * @param itemCode 物料编码
     * @param characteristic 质量特性
     * @param value 实测值
     * @return 样本
     */
    private SpcSample sample(String itemCode, String characteristic, String value) {
        SpcSample sample = new SpcSample();
        sample.setItemCode(itemCode);
        sample.setCharacteristic(characteristic);
        sample.setMeasuredValue(new BigDecimal(value));
        sample.setMeasureDate(LocalDate.of(2026, 12, 1));
        sample.setUsl(new BigDecimal("14"));
        sample.setLsl(new BigDecimal("6"));
        return sample;
    }
}
