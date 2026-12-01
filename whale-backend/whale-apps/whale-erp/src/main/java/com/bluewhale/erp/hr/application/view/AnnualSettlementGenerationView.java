package com.bluewhale.erp.hr.application.view;

import lombok.Data;

import java.util.List;

/**
 * 薪资年度汇算生成结果视图。
 *
 * @author BlueWhale
 */
@Data
public class AnnualSettlementGenerationView {

    /** 成功生成条数 */
    private int createdCount;

    /** 跳过条数 */
    private int skippedCount;

    /** 已生成的汇算记录 */
    private List<AnnualSettlementView> created;

    /** 跳过明细 */
    private List<Skipped> skipped;

    /**
     * 由生成结果构建视图。
     *
     * @param created 已生成的汇算记录
     * @param skipped 跳过明细
     * @return 视图
     */
    public static AnnualSettlementGenerationView of(List<AnnualSettlementView> created, List<Skipped> skipped) {
        AnnualSettlementGenerationView view = new AnnualSettlementGenerationView();
        view.setCreated(created);
        view.setSkipped(skipped);
        view.setCreatedCount(created.size());
        view.setSkippedCount(skipped.size());
        return view;
    }

    /**
     * 跳过的员工明细。
     */
    @Data
    public static class Skipped {

        /** 员工编号 */
        private String employeeNo;

        /** 员工姓名 */
        private String employeeName;

        /** 跳过原因 */
        private String reason;

        /**
         * 构建跳过明细。
         *
         * @param employeeNo   员工编号
         * @param employeeName 员工姓名
         * @param reason       跳过原因
         * @return 跳过明细
         */
        public static Skipped of(String employeeNo, String employeeName, String reason) {
            Skipped skipped = new Skipped();
            skipped.setEmployeeNo(employeeNo);
            skipped.setEmployeeName(employeeName);
            skipped.setReason(reason);
            return skipped;
        }
    }
}
