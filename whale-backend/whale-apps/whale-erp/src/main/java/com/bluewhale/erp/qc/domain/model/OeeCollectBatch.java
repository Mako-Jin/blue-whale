package com.bluewhale.erp.qc.domain.model;

import com.bluewhale.erp.common.ErpErrorCode;
import lombok.Data;

import java.time.LocalDateTime;
import java.util.Set;

/**
 * OEE 采集批次聚合。
 *
 * <p>不变量：批次号必填且不超过 64 个字符；来源只能为 MES / SCADA；
 * 提交与写入条数为非负整数且写入条数不超过提交条数；
 * 状态只能为 SUCCESS / FAILED；采集时间必填。
 * 批次号租户内唯一，重复推送由应用服务直接返回既有批次。</p>
 *
 * @author BlueWhale
 */
@Data
public class OeeCollectBatch {

    /** 采集来源：MES */
    public static final String SOURCE_MES = "MES";

    /** 采集来源：SCADA */
    public static final String SOURCE_SCADA = "SCADA";

    /** 批次状态：成功 */
    public static final String STATUS_SUCCESS = "SUCCESS";

    /** 批次状态：失败 */
    public static final String STATUS_FAILED = "FAILED";

    /** 批次号最大长度 */
    private static final int BATCH_NO_MAX_LENGTH = 64;

    /** 备注最大长度 */
    private static final int REMARK_MAX_LENGTH = 255;

    /** 允许的采集来源 */
    private static final Set<String> SOURCES = Set.of(SOURCE_MES, SOURCE_SCADA);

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

    /** 批次状态：SUCCESS / FAILED */
    private String status;

    /** 采集时间 */
    private LocalDateTime collectTime;

    /** 备注 */
    private String remark;

    /**
     * 校验并规范化采集批次。
     */
    public void validate() {
        validateBatchNo();
        validateSource();
        validateCounts();
        validateStatus();
        if (collectTime == null) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID, "采集时间不能为空");
        }
        if (remark != null && remark.length() > REMARK_MAX_LENGTH) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID, "备注不能超过 255 个字符");
        }
    }

    /**
     * 校验批次号。
     */
    private void validateBatchNo() {
        if (batchNo == null || batchNo.isBlank()) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID, "采集批次号不能为空");
        }
        batchNo = batchNo.trim();
        if (batchNo.length() > BATCH_NO_MAX_LENGTH) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID, "采集批次号不能超过 64 个字符");
        }
    }

    /**
     * 校验采集来源。
     */
    private void validateSource() {
        if (source == null || !SOURCES.contains(source.trim())) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID, "采集来源只能为 MES / SCADA");
        }
        source = source.trim();
    }

    /**
     * 校验提交与写入条数。
     */
    private void validateCounts() {
        if (recordCount == null || recordCount < 0) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID, "提交条数不能为负");
        }
        if (successCount == null || successCount < 0) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID, "写入条数不能为负");
        }
        if (successCount > recordCount) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID, "写入条数不能超过提交条数");
        }
    }

    /**
     * 校验批次状态。
     */
    private void validateStatus() {
        if (status == null || !STATUS_SUCCESS.equals(status) && !STATUS_FAILED.equals(status)) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID, "批次状态只能为 SUCCESS / FAILED");
        }
    }
}
