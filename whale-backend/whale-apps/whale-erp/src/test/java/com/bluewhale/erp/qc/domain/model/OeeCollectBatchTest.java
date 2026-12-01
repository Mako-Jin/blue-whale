package com.bluewhale.erp.qc.domain.model;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.erp.common.ErpErrorCode;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

/**
 * {@link OeeCollectBatch} 领域校验测试。
 *
 * @author BlueWhale
 */
class OeeCollectBatchTest {

    @Test
    @DisplayName("合法采集批次通过校验并去除批次号空白")
    void shouldValidateCollectBatch() {
        OeeCollectBatch batch = batch(OeeCollectBatch.SOURCE_MES);

        batch.validate();

        assertEquals("B001", batch.getBatchNo());
    }

    @Test
    @DisplayName("采集来源只能为 MES 或 SCADA")
    void shouldRejectUnknownSource() {
        OeeCollectBatch batch = batch("PLC");

        BizException exception = assertThrows(BizException.class, batch::validate);

        assertEquals(ErpErrorCode.QC_INVALID, exception.getCode());
    }

    @Test
    @DisplayName("写入条数不能超过提交条数")
    void shouldRejectSuccessCountOverRecordCount() {
        OeeCollectBatch batch = batch(OeeCollectBatch.SOURCE_SCADA);
        batch.setSuccessCount(3);

        BizException exception = assertThrows(BizException.class, batch::validate);

        assertEquals(ErpErrorCode.QC_INVALID, exception.getCode());
    }

    /**
     * 构造采集批次。
     *
     * @param source 采集来源
     * @return 采集批次
     */
    private OeeCollectBatch batch(String source) {
        OeeCollectBatch batch = new OeeCollectBatch();
        batch.setBatchNo(" B001 ");
        batch.setSource(source);
        batch.setRecordCount(2);
        batch.setSuccessCount(2);
        batch.setStatus(OeeCollectBatch.STATUS_SUCCESS);
        batch.setCollectTime(LocalDateTime.of(2026, 12, 1, 8, 0));
        return batch;
    }
}
