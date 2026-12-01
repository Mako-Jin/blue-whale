package com.bluewhale.erp.qc.application.view;

import com.bluewhale.erp.qc.domain.model.Fmea;
import com.bluewhale.erp.qc.domain.model.QcStatus;
import lombok.Data;

import java.time.LocalDate;

/**
 * FMEA 条目视图。
 *
 * @author BlueWhale
 */
@Data
public class FmeaView {

    /** 高风险 RPN 阈值 */
    private static final int RPN_HIGH = 200;

    /** 中风险 RPN 阈值 */
    private static final int RPN_MEDIUM = 100;

    /** 主键 */
    private Long id;

    /** FMEA 编号 */
    private String fmeaNo;

    /** 物料编码 */
    private String itemCode;

    /** 物料名称快照 */
    private String itemName;

    /** 过程/工序名称 */
    private String processName;

    /** 失效模式 */
    private String failureMode;

    /** 失效影响 */
    private String failureEffect;

    /** 失效原因 */
    private String failureCause;

    /** 严重度 */
    private Integer severity;

    /** 频度 */
    private Integer occurrence;

    /** 探测度 */
    private Integer detection;

    /** 风险优先数 */
    private Integer rpn;

    /** 风险等级：HIGH / MEDIUM / LOW */
    private String riskLevel;

    /** 改进/预防措施 */
    private String actionPlan;

    /** 责任人 */
    private String responsible;

    /** 计划完成日期 */
    private LocalDate targetDate;

    /** 状态 */
    private String status;

    /** 备注 */
    private String remark;

    /**
     * 由领域对象构建视图。
     *
     * @param fmea 条目
     * @return 视图
     */
    public static FmeaView of(Fmea fmea) {
        FmeaView view = new FmeaView();
        view.setId(fmea.getId());
        view.setFmeaNo(fmea.getFmeaNo());
        view.setItemCode(fmea.getItemCode());
        view.setItemName(fmea.getItemName());
        view.setProcessName(fmea.getProcessName());
        view.setFailureMode(fmea.getFailureMode());
        view.setFailureEffect(fmea.getFailureEffect());
        view.setFailureCause(fmea.getFailureCause());
        view.setSeverity(fmea.getSeverity());
        view.setOccurrence(fmea.getOccurrence());
        view.setDetection(fmea.getDetection());
        view.setRpn(fmea.getRpn());
        view.setRiskLevel(riskLevelOf(fmea.getRpn()));
        view.setActionPlan(fmea.getActionPlan());
        view.setResponsible(fmea.getResponsible());
        view.setTargetDate(fmea.getTargetDate());
        view.setStatus(fmea.getStatus());
        view.setRemark(fmea.getRemark());
        return view;
    }

    /**
     * 按 RPN 阈值判定风险等级。
     *
     * @param rpn 风险优先数
     * @return 风险等级
     */
    private static String riskLevelOf(Integer rpn) {
        if (rpn == null) {
            return QcStatus.RISK_LOW;
        }
        if (rpn >= RPN_HIGH) {
            return QcStatus.RISK_HIGH;
        }
        if (rpn >= RPN_MEDIUM) {
            return QcStatus.RISK_MEDIUM;
        }
        return QcStatus.RISK_LOW;
    }
}
