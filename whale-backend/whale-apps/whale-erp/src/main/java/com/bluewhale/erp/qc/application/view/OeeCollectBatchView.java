package com.bluewhale.erp.qc.application.view;

import com.bluewhale.erp.qc.domain.model.OeeCollectBatch;
import lombok.Data;

import java.time.LocalDateTime;

/**
 * OEE 采集批次视图。
 *
 * @author BlueWhale
 */
@Data
public class OeeCollectBatchView {

    /** 主键 */
    private Long id;

    /** 采集批次号 */
    private String batchNo;

    /** 采集来源：MES / SCADA */
    private String source;

    /** 提交条数 */
    private Integer recordCount;

    /** 写入条数 */
    private Integer successCount;

    /** 批次状态 */
    private String status;

    /** 采集时间 */
    private LocalDateTime collectTime;

    /** 备注 */
    private String remark;

    /**
     * 领域模型转视图。
     *
     * @param batch 采集批次
     * @return 视图
     */
    public static OeeCollectBatchView of(OeeCollectBatch batch) {
        OeeCollectBatchView view = new OeeCollectBatchView();
        view.setId(batch.getId());
        view.setBatchNo(batch.getBatchNo());
        view.setSource(batch.getSource());
        view.setRecordCount(batch.getRecordCount());
        view.setSuccessCount(batch.getSuccessCount());
        view.setStatus(batch.getStatus());
        view.setCollectTime(batch.getCollectTime());
        view.setRemark(batch.getRemark());
        return view;
    }
}
