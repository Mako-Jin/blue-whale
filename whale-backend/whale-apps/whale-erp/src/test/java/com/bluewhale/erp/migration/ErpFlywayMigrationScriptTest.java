package com.bluewhale.erp.migration;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Comparator;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * Flyway 迁移脚本基线校验（REQ-SEC-022，erp 库）。
 *
 * <p>校验项：版本命名/唯一递增、无 {@code DROP}/{@code TRUNCATE}/{@code DELETE}、
 * {@code V1} 建表集合与 {@code init.sql} 一致。
 *
 * @author BlueWhale
 */
class ErpFlywayMigrationScriptTest {

    /** 迁移脚本目录（相对模块根目录） */
    private static final Path MIGRATION_DIR = Path.of("src/main/resources/db/migration");

    /** 手工初始化脚本（与 V1 基线同源） */
    private static final Path INIT_SCRIPT = Path.of("src/main/resources/db/init.sql");

    /** Flyway 版本化脚本命名 */
    private static final Pattern VERSIONED_NAME = Pattern.compile("V(\\d+)__[A-Za-z0-9_]+.sql");

    /** 建表语句（兼容 init.sql 与 V1 的两种写法） */
    private static final Pattern CREATE_TABLE =
            Pattern.compile("^CREATE TABLE(?: IF NOT EXISTS)? (\\w+) \\(", Pattern.MULTILINE);

    /**
     * 版本命名、唯一递增与破坏性语句校验
     *
     * @throws IOException 读取脚本失败
     */
    @Test
    @DisplayName("迁移脚本命名合规且无破坏性语句")
    void scriptsShouldBeVersionedAndNonDestructive() throws IOException {
        List<Path> scripts = migrationScripts();
        assertFalse(scripts.isEmpty(), "db/migration 目录下应至少存在一个迁移脚本");
        List<Long> versions = scripts.stream()
                .map(ErpFlywayMigrationScriptTest::versionOf)
                .collect(Collectors.toList());
        assertEquals(versions.size(), Set.copyOf(versions).size(), "版本号不可重复：" + versions);
        for (int i = 1; i < versions.size(); i++) {
            assertTrue(versions.get(i) > versions.get(i - 1), "脚本版本号必须严格递增：" + versions);
        }
        for (Path script : scripts) {
            for (String line : Files.readAllLines(script, StandardCharsets.UTF_8)) {
                String statement = line.trim().toUpperCase();
                if (statement.startsWith("--") || statement.isEmpty()) {
                    continue;
                }
                assertFalse(statement.startsWith("DROP "), script.getFileName() + " 含 DROP 语句：" + line);
                assertFalse(statement.startsWith("TRUNCATE "), script.getFileName() + " 含 TRUNCATE 语句：" + line);
                assertFalse(statement.startsWith("DELETE "), script.getFileName() + " 含 DELETE 语句：" + line);
            }
        }
    }

    /**
     * 基线一致性：V1 建表集合与 init.sql 一致
     *
     * @throws IOException 读取脚本失败
     */
    @Test
    @DisplayName("V1 基线表集合一致")
    void baselineShouldMatchInitScript() throws IOException {
        Set<String> initTables = extractTables(INIT_SCRIPT);
        Set<String> baselineTables = extractTables(MIGRATION_DIR.resolve("V1__baseline.sql"));
        assertFalse(initTables.isEmpty(), "init.sql 未解析到建表语句");
        assertEquals(initTables, baselineTables, "V1 基线与 init.sql 的建表集合不一致");
        assertEquals(4, baselineTables.size(), "ERP 应用 基线应包含 4 张表");
        for (String table : List.of("erp_item", "erp_supplier", "audit_log")) {
            assertTrue(baselineTables.contains(table), "基线必须包含表：" + table);
        }

    }

    /**
     * V2 主数据与财务核心表集合及幂等种子校验
     *
     * @throws IOException 读取脚本失败
     */
    @Test
    @DisplayName("V2 建表集合与幂等种子一致")
    void financeCoreMigrationShouldCreateExpectedTables() throws IOException {
        Set<String> financeTables = extractTables(MIGRATION_DIR.resolve("V2__masterdata_finance.sql"));
        assertEquals(Set.of(
                "erp_account", "erp_accounting_period", "erp_customer", "erp_warehouse",
                "erp_uom", "erp_currency", "erp_tax_code",
                "erp_fin_voucher", "erp_fin_voucher_line",
                "erp_fin_receivable", "erp_fin_receivable_settlement",
                "erp_fin_payable", "erp_fin_payable_settlement"), financeTables,
                "V2 应创建 13 张主数据与财务核心表");
        String content = Files.readString(MIGRATION_DIR.resolve("V2__masterdata_finance.sql"),
                StandardCharsets.UTF_8);
        assertTrue(content.contains("INSERT IGNORE INTO erp_account"), "科目种子必须幂等");
        assertTrue(content.contains("INSERT IGNORE INTO erp_accounting_period"), "会计期间种子必须幂等");
        assertTrue(content.contains("INSERT IGNORE INTO erp_customer"), "客户种子必须幂等");
    }

    /**
     * V3 供应链核心表集合与自动记账幂等键校验
     *
     * @throws IOException 读取脚本失败
     */
    @Test
    @DisplayName("V3 建表集合与自动记账幂等键一致")
    void scmMigrationShouldCreateExpectedTables() throws IOException {
        Set<String> scmTables = extractTables(MIGRATION_DIR.resolve("V3__scm.sql"));
        assertEquals(Set.of(
                "erp_scm_purchase_order", "erp_scm_purchase_order_line",
                "erp_scm_sales_order", "erp_scm_sales_order_line",
                "erp_scm_stock_movement", "erp_scm_stock_balance"), scmTables,
                "V3 应创建 6 张供应链表");
        String content = Files.readString(MIGRATION_DIR.resolve("V3__scm.sql"), StandardCharsets.UTF_8);
        assertTrue(content.contains("uk_voucher_source"), "凭证来源唯一键必须存在");
        assertTrue(content.contains("uk_receivable_source"), "应收来源唯一键必须存在");
        assertTrue(content.contains("uk_payable_source"), "应付来源唯一键必须存在");
        assertTrue(content.contains("uk_stock_balance"), "库存余额按物料+仓库唯一");
    }

    /**
     * V4 库存作业表集合与待处理财产损溢科目种子校验
     *
     * @throws IOException 读取脚本失败
     */
    @Test
    @DisplayName("V4 库存作业表集合与科目种子一致")
    void stockOpsMigrationShouldCreateExpectedTables() throws IOException {
        Set<String> stockOpsTables = extractTables(MIGRATION_DIR.resolve("V4__scm_stock_ops.sql"));
        assertEquals(Set.of(
                "erp_scm_transfer", "erp_scm_transfer_line",
                "erp_scm_stocktake", "erp_scm_stocktake_line"), stockOpsTables,
                "V4 应创建 4 张库存作业表");
        String content = Files.readString(MIGRATION_DIR.resolve("V4__scm_stock_ops.sql"),
                StandardCharsets.UTF_8);
        assertTrue(content.contains("uk_transfer_doc_no"), "调拨单号唯一键必须存在");
        assertTrue(content.contains("uk_stocktake_doc_no"), "盘点单号唯一键必须存在");
        assertTrue(content.contains("INSERT IGNORE INTO erp_account"), "待处理财产损溢科目种子必须幂等");
        assertTrue(content.contains("'1901'"), "盘盈盘亏科目编码应为 1901");
    }

    /**
     * V5 生产计划表集合与生产成本科目种子校验
     *
     * @throws IOException 读取脚本失败
     */
    @Test
    @DisplayName("V5 生产计划表集合与科目种子一致")
    void manufacturingMigrationShouldCreateExpectedTables() throws IOException {
        Set<String> manufacturingTables = extractTables(MIGRATION_DIR.resolve("V5__manufacturing.sql"));
        assertEquals(Set.of(
                "erp_mfg_forecast", "erp_mfg_forecast_line",
                "erp_mfg_mps", "erp_mfg_mps_line",
                "erp_mfg_production_order", "erp_mfg_production_material"), manufacturingTables,
                "V5 应创建 6 张生产计划表");
        String content = Files.readString(MIGRATION_DIR.resolve("V5__manufacturing.sql"),
                StandardCharsets.UTF_8);
        assertTrue(content.contains("uk_forecast_batch"), "预测批次号唯一键必须存在");
        assertTrue(content.contains("uk_mps_plan_no"), "主生产计划单号唯一键必须存在");
        assertTrue(content.contains("uk_mo_order_no"), "生产订单号唯一键必须存在");
        assertTrue(content.contains("INSERT IGNORE INTO erp_account"), "生产成本科目种子必须幂等");
        assertTrue(content.contains("'5001'"), "生产成本科目编码应为 5001");
    }

    /**
     * V6 人力表集合、薪资期间唯一键与应付职工薪酬科目种子校验
     *
     * @throws IOException 读取脚本失败
     */
    @Test
    @DisplayName("V6 人力表集合与科目种子一致")
    void hrMigrationShouldCreateExpectedTables() throws IOException {
        Set<String> hrTables = extractTables(MIGRATION_DIR.resolve("V6__hr.sql"));
        assertEquals(Set.of(
                "erp_hr_org_unit", "erp_hr_employee", "erp_hr_employment_change",
                "erp_hr_attendance_summary", "erp_hr_payroll_run", "erp_hr_payslip",
                "erp_hr_performance_cycle", "erp_hr_kpi", "erp_hr_appraisal"), hrTables,
                "V6 应创建 9 张人力表");
        String content = Files.readString(MIGRATION_DIR.resolve("V6__hr.sql"), StandardCharsets.UTF_8);
        assertTrue(content.contains("uk_hr_org_code"), "组织编码唯一键必须存在");
        assertTrue(content.contains("uk_hr_employee_no"), "员工编号唯一键必须存在");
        assertTrue(content.contains("uk_payroll_period"), "薪资期间唯一键必须存在");
        assertTrue(content.contains("uk_payslip_employee"), "工资条按批次+员工唯一");
        assertTrue(content.contains("uk_hr_appraisal"), "考核结果按周期+员工+指标唯一");
        assertTrue(content.contains("INSERT IGNORE INTO erp_account"), "应付职工薪酬科目种子必须幂等");
        assertTrue(content.contains("'2241'"), "其他应付款科目编码应为 2241");
    }

    /**
     * V7 质量与设备表集合、OEE 幂等键与量具编号唯一键校验
     *
     * @throws IOException 读取脚本失败
     */
    @Test
    @DisplayName("V7 质量设备表集合与关键唯一键一致")
    void qcMigrationShouldCreateExpectedTables() throws IOException {
        Set<String> qcTables = extractTables(MIGRATION_DIR.resolve("V7__qc.sql"));
        assertEquals(Set.of(
                "erp_qc_inspection_order", "erp_qc_inspection_item", "erp_qc_ncr",
                "erp_qc_quality_cost", "erp_qc_equipment", "erp_qc_maintenance_plan",
                "erp_qc_maintenance_order", "erp_qc_oee_record", "erp_qc_measuring_tool",
                "erp_qc_calibration_plan", "erp_qc_calibration_record"), qcTables,
                "V7 应创建 11 张质量与设备表");
        String content = Files.readString(MIGRATION_DIR.resolve("V7__qc.sql"), StandardCharsets.UTF_8);
        assertTrue(content.contains("uk_qc_order_no"), "检验单号唯一键必须存在");
        assertTrue(content.contains("uk_qc_item_line"), "检验项按检验单+行号唯一");
        assertTrue(content.contains("uk_qc_ncr_no"), "不合格品单号唯一键必须存在");
        assertTrue(content.contains("uk_qc_equipment_no"), "设备编码唯一键必须存在");
        assertTrue(content.contains("uk_oee_equipment_date"), "OEE 按设备+日期唯一，保证回传幂等");
        assertTrue(content.contains("uk_qc_tool_no"), "量具编号唯一键必须存在");
    }

    /**
     * V8 分析与报表表集合、预警去重唯一键与只读事实视图校验
     *
     * @throws IOException 读取脚本失败
     */
    @Test
    @DisplayName("V8 分析报表表集合与预警去重唯一键一致")
    void analyticsMigrationShouldCreateExpectedTables() throws IOException {
        Set<String> analyticsTables = extractTables(MIGRATION_DIR.resolve("V8__bi.sql"));
        assertEquals(Set.of(
                "erp_bi_cockpit_snapshot", "erp_bi_report_def", "erp_bi_report_schedule",
                "erp_bi_alert_rule", "erp_bi_alert_event"), analyticsTables,
                "V8 应创建 5 张分析与报表表");
        String content = Files.readString(MIGRATION_DIR.resolve("V8__bi.sql"), StandardCharsets.UTF_8);
        assertTrue(content.contains("uk_bi_cockpit_period_date"), "驾驶舱快照按期间+统计日唯一");
        assertTrue(content.contains("uk_bi_report_no"), "报表编号唯一键必须存在");
        assertTrue(content.contains("uk_bi_schedule_no"), "报表计划编号唯一键必须存在");
        assertTrue(content.contains("uk_bi_alert_rule_no"), "预警规则编号唯一键必须存在");
        assertTrue(content.contains("uk_bi_alert_event_scope"),
                "预警事件按规则+对象+周期唯一，保证不重复触发");
        assertTrue(content.contains("CREATE OR REPLACE VIEW v_erp_bi_sales_fact"),
                "销售事实只读视图必须存在");
        assertTrue(content.contains("CREATE OR REPLACE VIEW v_erp_bi_stock_fact"),
                "库存事实只读视图必须存在");
        assertTrue(content.contains("CREATE OR REPLACE VIEW v_erp_bi_receivable_fact"),
                "应收事实只读视图必须存在");
    }

    /**
     * V68 只读事实视图补仓库名称校验
     *
     * @throws IOException 读取脚本失败
     */
    @Test
    @DisplayName("V68 事实视图补仓库名称且追加列在末尾")
    void warehouseNameMigrationShouldExtendFactViews() throws IOException {
        String content = Files.readString(MIGRATION_DIR.resolve("V68__bi_fact_warehouse_name.sql"),
                StandardCharsets.UTF_8);
        int salesIndex = content.indexOf("CREATE OR REPLACE VIEW v_erp_bi_sales_fact");
        int costIndex = content.indexOf("CREATE OR REPLACE VIEW v_erp_bi_cost_fact");
        assertTrue(salesIndex >= 0, "销售事实视图必须重建");
        assertTrue(costIndex > salesIndex, "成本事实视图必须重建");
        String salesView = content.substring(salesIndex, costIndex);
        String costView = content.substring(costIndex);
        assertTrue(salesView.contains("AS warehouse_name"), "销售事实视图须输出仓库名称");
        assertTrue(costView.contains("AS warehouse_name"), "成本事实视图须输出仓库名称");
        assertTrue(salesView.contains("LEFT JOIN erp_warehouse"), "仓库名称须只读关联仓库主数据");
        assertTrue(costView.contains("LEFT JOIN erp_warehouse"), "仓库名称须只读关联仓库主数据");
        assertTrue(salesView.indexOf("AS warehouse_name") > salesView.indexOf("AS amount"),
                "追加列必须位于原列之后，Kingbase 的 CREATE OR REPLACE VIEW 不允许插入列");
        assertTrue(costView.indexOf("AS warehouse_name") > costView.indexOf("AS amount"),
                "追加列必须位于原列之后，Kingbase 的 CREATE OR REPLACE VIEW 不允许插入列");
    }

    /**
     * V9 退货表集合与单号/分录唯一键校验
     *
     * @throws IOException 读取脚本失败
     */
    @Test
    @DisplayName("V9 退货表集合与关键唯一键一致")
    void returnsMigrationShouldCreateExpectedTables() throws IOException {
        Set<String> returnTables = extractTables(MIGRATION_DIR.resolve("V9__scm_returns.sql"));
        assertEquals(Set.of(
                "erp_scm_purchase_return", "erp_scm_purchase_return_line",
                "erp_scm_sales_return", "erp_scm_sales_return_line"), returnTables,
                "V9 应创建 4 张退货表");
        String content = Files.readString(MIGRATION_DIR.resolve("V9__scm_returns.sql"),
                StandardCharsets.UTF_8);
        assertTrue(content.contains("uk_pr_doc_no"), "采购退货单号唯一键必须存在");
        assertTrue(content.contains("uk_sr_doc_no"), "销售退货单号唯一键必须存在");
        assertTrue(content.contains("uk_pr_line"), "采购退货分录按单+行号唯一");
        assertTrue(content.contains("uk_sr_line"), "销售退货分录按单+行号唯一");
    }

    /**
     * V10 采购申请与销售报价表集合及单号/分录唯一键校验
     *
     * @throws IOException 读取脚本失败
     */
    @Test
    @DisplayName("V10 申请报价表集合与关键唯一键一致")
    void requisitionQuotationMigrationShouldCreateExpectedTables() throws IOException {
        Set<String> documentTables = extractTables(
                MIGRATION_DIR.resolve("V10__scm_requisition_quotation.sql"));
        assertEquals(Set.of(
                "erp_scm_purchase_requisition", "erp_scm_purchase_requisition_line",
                "erp_scm_sales_quotation", "erp_scm_sales_quotation_line"), documentTables,
                "V10 应创建 4 张申请与报价表");
        String content = Files.readString(MIGRATION_DIR.resolve("V10__scm_requisition_quotation.sql"),
                StandardCharsets.UTF_8);
        assertTrue(content.contains("uk_pa_doc_no"), "采购申请单号唯一键必须存在");
        assertTrue(content.contains("uk_pa_line"), "采购申请分录按单+行号唯一");
        assertTrue(content.contains("uk_sq_doc_no"), "销售报价单号唯一键必须存在");
        assertTrue(content.contains("uk_sq_line"), "销售报价分录按单+行号唯一");
        assertFalse(content.toUpperCase().contains("FOREIGN KEY"), "申请与报价表不得建立物理外键");
    }

    /**
     * V11 价格表集合与租户内唯一键校验
     *
     * @throws IOException 读取脚本失败
     */
    @Test
    @DisplayName("V11 价格表集合与唯一键一致")
    void priceListMigrationShouldCreateExpectedTables() throws IOException {
        Set<String> priceListTables = extractTables(MIGRATION_DIR.resolve("V11__scm_price_list.sql"));
        assertEquals(Set.of("erp_scm_price_list"), priceListTables, "V11 应创建 1 张价格表");
        String content = Files.readString(MIGRATION_DIR.resolve("V11__scm_price_list.sql"),
                StandardCharsets.UTF_8);
        assertTrue(content.contains("uk_price_list"), "价格表按租户+类型+往来方+物料唯一");
        assertFalse(content.toUpperCase().contains("FOREIGN KEY"), "价格表不得建立物理外键");
    }

    /**
     * V12 安全库存表集合与唯一键校验
     *
     * @throws IOException 读取脚本失败
     */
    @Test
    @DisplayName("V12 安全库存表集合与唯一键一致")
    void safetyStockMigrationShouldCreateExpectedTables() throws IOException {
        Set<String> safetyStockTables = extractTables(MIGRATION_DIR.resolve("V12__scm_safety_stock.sql"));
        assertEquals(Set.of("erp_scm_safety_stock"), safetyStockTables, "V12 应创建 1 张安全库存表");
        String content = Files.readString(MIGRATION_DIR.resolve("V12__scm_safety_stock.sql"),
                StandardCharsets.UTF_8);
        assertTrue(content.contains("uk_safety_stock"), "安全库存按租户+仓库+物料唯一");
        assertFalse(content.toUpperCase().contains("FOREIGN KEY"), "安全库存表不得建立物理外键");
    }

    /**
     * V17 CRM 来源字段与幂等唯一键校验
     *
     * @throws IOException 读取脚本失败
     */
    @Test
    @DisplayName("V17 销售订单来源字段与 CRM 单号唯一键一致")
    void crmOrderSourceMigrationShouldAlterExpectedColumns() throws IOException {
        String content = Files.readString(MIGRATION_DIR.resolve("V17__scm_crm_order_source.sql"),
                StandardCharsets.UTF_8);
        assertTrue(content.contains("source_type"), "V17 应补来源类型列");
        assertTrue(content.contains("source_id"), "V17 应补来源单据 ID 列");
        assertTrue(content.contains("crm_order_no"), "V17 应补 CRM 订单号列");
        assertTrue(content.contains("UNIQUE KEY uk_so_crm_order_no"), "CRM 单号按租户唯一，保证重复下发幂等");
        assertFalse(content.toUpperCase().contains("FOREIGN KEY ("), "来源字段不得建立物理外键");
    }

    /**
     * V20 MRP 计划订单转单字段校验
     *
     * @throws IOException 读取脚本失败
     */
    @Test
    @DisplayName("V20 计划订单转单字段齐全且无物理外键")
    void mrpConversionMigrationShouldAlterExpectedColumns() throws IOException {
        String content = Files.readString(MIGRATION_DIR.resolve("V20__mfg_mrp_conversion.sql"),
                StandardCharsets.UTF_8);
        assertTrue(content.contains("ALTER TABLE erp_mfg_mrp_planned_order"),
                "V20 应变更 MRP 计划订单表");
        assertTrue(content.contains("converted_type"), "V20 应补转单目标类型列");
        assertTrue(content.contains("converted_order_id"), "V20 应补转单目标主键列");
        assertTrue(content.contains("converted_order_no"), "V20 应补转单目标单号列");
        assertTrue(content.contains("converted_at"), "V20 应补转单时间列");
        assertFalse(content.toUpperCase().contains("FOREIGN KEY ("), "转单字段不得建立物理外键");
    }

    /**
     * V22 库存批次字段与批次登记表校验
     *
     * @throws IOException 读取脚本失败
     */
    @Test
    @DisplayName("V22 批次追溯字段与登记表齐全且无物理外键")
    void batchMigrationShouldAlterMovementAndCreateBatchTable() throws IOException {
        String content = Files.readString(MIGRATION_DIR.resolve("V22__scm_batch.sql"),
                StandardCharsets.UTF_8);
        assertTrue(content.contains("ALTER TABLE erp_scm_stock_movement"), "V22 应变更库存流水表");
        assertTrue(content.contains("batch_no"), "V22 应补批次号列");
        assertTrue(content.contains("production_date"), "V22 应补生产日期列");
        assertTrue(content.contains("expiry_date"), "V22 应补有效期列");
        Set<String> batchTables = extractTables(MIGRATION_DIR.resolve("V22__scm_batch.sql"));
        assertEquals(Set.of("erp_scm_stock_batch"), batchTables, "V22 应创建 1 张批次登记表");
        assertTrue(content.contains("uk_stock_batch"), "批次按租户+物料+批次号唯一");
        assertFalse(content.toUpperCase().contains("FOREIGN KEY ("), "批次字段不得建立物理外键");
    }

    /**
     * V23 固定资产表校验
     *
     * @throws IOException 读取脚本失败
     */
    @Test
    @DisplayName("V23 固定资产卡片与折旧记录表齐全且唯一键正确")
    void assetMigrationShouldCreateExpectedTables() throws IOException {
        String content = Files.readString(MIGRATION_DIR.resolve("V23__fin_fixed_asset.sql"),
                StandardCharsets.UTF_8);
        Set<String> tables = extractTables(MIGRATION_DIR.resolve("V23__fin_fixed_asset.sql"));
        assertEquals(Set.of("erp_fin_asset", "erp_fin_asset_depreciation"), tables);
        assertTrue(content.contains("uk_fin_asset_no"), "资产编号租户内唯一");
        assertTrue(content.contains("uk_fin_asset_period"), "折旧按资产+期间唯一");
        assertTrue(content.contains("original_cost"), "应包含原值列");
        assertTrue(content.contains("useful_life_months"), "应包含使用月数列");
        assertFalse(content.toUpperCase().contains("FOREIGN KEY ("), "资产表不得建立物理外键");
    }

    /**
     * V24 成本核算表校验
     *
     * @throws IOException 读取脚本失败
     */
    @Test
    @DisplayName("V24 成本归集与分摊表齐全且唯一键正确")
    void costMigrationShouldCreateExpectedTables() throws IOException {
        String content = Files.readString(MIGRATION_DIR.resolve("V24__fin_cost.sql"),
                StandardCharsets.UTF_8);
        Set<String> tables = extractTables(MIGRATION_DIR.resolve("V24__fin_cost.sql"));
        assertEquals(Set.of("erp_fin_cost_collection", "erp_fin_cost_allocation"), tables);
        assertTrue(content.contains("uk_fin_cost_collection"), "归集按期间+成本中心+类型唯一");
        assertTrue(content.contains("uk_fin_cost_allocation"), "分摊按期间+产品编码唯一");
        assertTrue(content.contains("weight_ratio"), "应包含分摊权重列");
        assertTrue(content.contains("variance"), "应包含成本差异列");
        assertFalse(content.toUpperCase().contains("FOREIGN KEY ("), "成本表不得建立物理外键");
    }

    /**
     * V25 预算表校验
     *
     * @throws IOException 读取脚本失败
     */
    @Test
    @DisplayName("V25 预算表齐全且唯一键正确")
    void budgetMigrationShouldCreateExpectedTables() throws IOException {
        String content = Files.readString(MIGRATION_DIR.resolve("V25__fin_budget.sql"),
                StandardCharsets.UTF_8);
        Set<String> tables = extractTables(MIGRATION_DIR.resolve("V25__fin_budget.sql"));
        assertEquals(Set.of("erp_fin_budget"), tables);
        assertTrue(content.contains("uk_fin_budget"), "预算按期间+科目+部门唯一");
        assertTrue(content.contains("budget_amount"), "应包含预算金额列");
        assertTrue(content.contains("department"), "应包含部门列");
        assertFalse(content.toUpperCase().contains("FOREIGN KEY ("), "预算表不得建立物理外键");
    }

    /**
     * V26 资金管理表校验
     *
     * @throws IOException 读取脚本失败
     */
    @Test
    @DisplayName("V26 银行账户与资金计划表齐全且唯一键正确")
    void treasuryMigrationShouldCreateExpectedTables() throws IOException {
        String content = Files.readString(MIGRATION_DIR.resolve("V26__fin_treasury.sql"),
                StandardCharsets.UTF_8);
        Set<String> tables = extractTables(MIGRATION_DIR.resolve("V26__fin_treasury.sql"));
        assertEquals(Set.of("erp_fin_bank_account", "erp_fin_fund_plan"), tables);
        assertTrue(content.contains("uk_fin_bank_account"), "银行账户编码租户内唯一");
        assertTrue(content.contains("uk_fin_fund_plan"), "资金计划按期间+账户+方向+类别唯一");
        assertTrue(content.contains("account_number"), "应包含银行账号列");
        assertTrue(content.contains("plan_amount"), "应包含计划金额列");
        assertTrue(content.contains("category"), "应包含资金类别列");
        assertFalse(content.toUpperCase().contains("FOREIGN KEY ("), "资金表不得建立物理外键");
    }

    /**
     * V27 票据表校验
     *
     * @throws IOException 读取脚本失败
     */
    @Test
    @DisplayName("V27 票据表齐全且唯一键正确")
    void noteMigrationShouldCreateExpectedTables() throws IOException {
        String content = Files.readString(MIGRATION_DIR.resolve("V27__fin_note.sql"),
                StandardCharsets.UTF_8);
        Set<String> tables = extractTables(MIGRATION_DIR.resolve("V27__fin_note.sql"));
        assertEquals(Set.of("erp_fin_note"), tables);
        assertTrue(content.contains("uk_fin_note"), "票号租户内唯一");
        assertTrue(content.contains("note_type"), "应包含票据类型列");
        assertTrue(content.contains("face_amount"), "应包含票面金额列");
        assertTrue(content.contains("due_date"), "应包含到期日列");
        assertFalse(content.toUpperCase().contains("FOREIGN KEY ("), "票据表不得建立物理外键");
    }

    /**
     * V28 劳动合同表校验
     *
     * @throws IOException 读取脚本失败
     */
    @Test
    @DisplayName("V28 劳动合同表齐全且唯一键正确")
    void contractMigrationShouldCreateExpectedTables() throws IOException {
        String content = Files.readString(MIGRATION_DIR.resolve("V28__hr_contract.sql"),
                StandardCharsets.UTF_8);
        Set<String> tables = extractTables(MIGRATION_DIR.resolve("V28__hr_contract.sql"));
        assertEquals(Set.of("erp_hr_contract"), tables);
        assertTrue(content.contains("uk_hr_contract_no"), "合同编号租户内唯一");
        assertTrue(content.contains("contract_type"), "应包含合同类型列");
        assertTrue(content.contains("start_date"), "应包含开始日期列");
        assertTrue(content.contains("end_date"), "应包含结束日期列");
        assertTrue(content.contains("terminated_date"), "应包含终止日期列");
        assertTrue(content.contains("idx_hr_contract_end"), "应包含到期日索引");
        assertFalse(content.toUpperCase().contains("FOREIGN KEY ("), "劳动合同表不得建立物理外键");
    }

    /**
     * V29 招聘与入职表校验
     *
     * @throws IOException 读取脚本失败
     */
    @Test
    @DisplayName("V29 招聘候选人、面试与 Offer 表齐全且唯一键正确")
    void recruitmentMigrationShouldCreateExpectedTables() throws IOException {
        String content = Files.readString(MIGRATION_DIR.resolve("V29__hr_recruitment.sql"),
                StandardCharsets.UTF_8);
        Set<String> tables = extractTables(MIGRATION_DIR.resolve("V29__hr_recruitment.sql"));
        assertEquals(Set.of("erp_hr_candidate", "erp_hr_interview", "erp_hr_offer"), tables);
        assertTrue(content.contains("uk_hr_candidate_no"), "候选人编号租户内唯一");
        assertTrue(content.contains("uk_hr_interview_round"), "面试按候选人+轮次唯一");
        assertTrue(content.contains("uk_hr_offer_candidate"), "Offer 按候选人唯一");
        assertTrue(content.contains("expected_salary"), "应包含期望月薪列");
        assertTrue(content.contains("probation_months"), "应包含试用期列");
        assertFalse(content.toUpperCase().contains("FOREIGN KEY ("), "招聘表不得建立物理外键");
    }

    /**
     * V30 考勤班次与排班表校验
     *
     * @throws IOException 读取脚本失败
     */
    @Test
    @DisplayName("V30 班次与排班表齐全且唯一键正确")
    void attendancePlusMigrationShouldCreateExpectedTables() throws IOException {
        String content = Files.readString(MIGRATION_DIR.resolve("V30__hr_attendance_plus.sql"),
                StandardCharsets.UTF_8);
        Set<String> tables = extractTables(MIGRATION_DIR.resolve("V30__hr_attendance_plus.sql"));
        assertEquals(Set.of("erp_hr_shift", "erp_hr_schedule"), tables);
        assertTrue(content.contains("uk_hr_shift_code"), "班次编码租户内唯一");
        assertTrue(content.contains("uk_hr_schedule_day"), "排班按员工+日期唯一");
        assertTrue(content.contains("start_time"), "应包含上班时间列");
        assertTrue(content.contains("end_time"), "应包含下班时间列");
        assertTrue(content.contains("work_hours"), "应包含工时列");
        assertTrue(content.contains("idx_hr_schedule_date"), "应包含排班日期索引");
        assertFalse(content.toUpperCase().contains("FOREIGN KEY ("), "班次与排班表不得建立物理外键");
    }

    /**
     * V31 专项附加扣除表与工资条累计字段校验
     *
     * @throws IOException 读取脚本失败
     */
    @Test
    @DisplayName("V31 专项附加扣除表与工资条累计字段齐全且唯一键正确")
    void payrollPlusMigrationShouldCreateExpectedTables() throws IOException {
        String content = Files.readString(MIGRATION_DIR.resolve("V31__hr_payroll_plus.sql"),
                StandardCharsets.UTF_8);
        Set<String> tables = extractTables(MIGRATION_DIR.resolve("V31__hr_payroll_plus.sql"));
        assertEquals(Set.of("erp_hr_special_deduction"), tables);
        assertTrue(content.contains("uk_hr_special_deduction"), "扣除按员工+类型唯一");
        assertTrue(content.contains("deduction_type"), "应包含扣除类型列");
        assertTrue(content.contains("monthly_amount"), "应包含月扣除金额列");
        assertTrue(content.contains("ALTER TABLE erp_hr_payslip"), "V31 应变更工资条表");
        assertTrue(content.contains("special_deduction"), "工资条应包含本月专项附加扣除列");
        assertTrue(content.contains("cumulative_income"), "工资条应包含本年累计收入列");
        assertTrue(content.contains("cumulative_taxable"), "工资条应包含本年累计应纳税所得额列");
        assertTrue(content.contains("cumulative_tax"), "工资条应包含本年累计应纳税额列");
        assertFalse(content.toUpperCase().contains("FOREIGN KEY ("), "扣除表不得建立物理外键");
    }

    /**
     * V32 年终奖表字段与唯一键校验
     *
     * @throws IOException 读取脚本失败
     */
    @Test
    @DisplayName("V32 年终奖表字段与唯一键齐全")
    void bonusMigrationShouldCreateExpectedTable() throws IOException {
        String content = Files.readString(MIGRATION_DIR.resolve("V32__hr_bonus.sql"),
                StandardCharsets.UTF_8);
        Set<String> tables = extractTables(MIGRATION_DIR.resolve("V32__hr_bonus.sql"));
        assertEquals(Set.of("erp_hr_annual_bonus"), tables);
        assertTrue(content.contains("uk_hr_bonus_no"), "年终奖单号应租户内唯一");
        assertTrue(content.contains("uk_hr_bonus_employee_year"), "员工同一纳税年度只允许一笔");
        assertTrue(content.contains("bonus_year"), "应包含奖金年度列");
        assertTrue(content.contains("net_amount"), "应包含实发金额列");
        assertTrue(content.contains("status"), "应包含状态列");
        assertFalse(content.toUpperCase().contains("FOREIGN KEY ("), "年终奖表不得建立物理外键");
    }

    /**
     * V33 自定义薪资项与工资条明细校验
     *
     * @throws IOException 读取脚本失败
     */
    @Test
    @DisplayName("V33 自定义薪资项与工资条明细表字段齐全")
    void payrollItemsMigrationShouldCreateExpectedTables() throws IOException {
        String content = Files.readString(MIGRATION_DIR.resolve("V33__hr_payroll_items.sql"),
                StandardCharsets.UTF_8);
        Set<String> tables = extractTables(MIGRATION_DIR.resolve("V33__hr_payroll_items.sql"));
        assertEquals(Set.of("erp_hr_payroll_item", "erp_hr_payslip_item"), tables);
        assertTrue(content.contains("uk_hr_payroll_item_code"), "薪资项编码应租户内唯一");
        assertTrue(content.contains("uk_hr_payslip_item"), "同一工资条同一薪资项仅一条明细");
        assertTrue(content.contains("item_type"), "应包含薪资项类型列");
        assertTrue(content.contains("ALTER TABLE erp_hr_payslip"), "V33 应变更工资条表");
        assertTrue(content.contains("other_earning"), "工资条应包含其他收入列");
        assertTrue(content.contains("other_deduction"), "工资条应包含其他扣减列");
        assertFalse(content.toUpperCase().contains("FOREIGN KEY ("), "薪资项表不得建立物理外键");
    }

    /**
     * V34 多币种结算字段校验
     *
     * @throws IOException 读取脚本失败
     */
    @Test
    @DisplayName("V34 批次与工资条多币种字段齐全")
    void payrollCurrencyMigrationShouldAddExpectedColumns() throws IOException {
        String content = Files.readString(MIGRATION_DIR.resolve("V34__hr_payroll_currency.sql"),
                StandardCharsets.UTF_8);
        assertTrue(content.contains("ALTER TABLE erp_hr_payroll_run"), "V34 应变更薪资批次表");
        assertTrue(content.contains("ALTER TABLE erp_hr_payslip"), "V34 应变更工资条表");
        assertTrue(content.contains("currency"), "应包含币种列");
        assertTrue(content.contains("exchange_rate"), "应包含汇率列");
        assertTrue(content.contains("payable_amount"), "工资条应包含实发折算金额列");
        assertTrue(content.contains("DEFAULT 'CNY'"), "币种默认 CNY");
        assertTrue(content.contains("DEFAULT 1"), "汇率默认为 1");
    }

    /**
     * V35 员工银行账户字段校验
     *
     * @throws IOException 读取脚本失败
     */
    @Test
    @DisplayName("V35 员工开户行与银行账号字段齐全")
    void bankAccountMigrationShouldAddExpectedColumns() throws IOException {
        String content = Files.readString(MIGRATION_DIR.resolve("V35__hr_bank_account.sql"),
                StandardCharsets.UTF_8);
        assertTrue(content.contains("ALTER TABLE erp_hr_employee"), "V35 应变更员工档案表");
        assertTrue(content.contains("bank_name"), "应包含开户银行列");
        assertTrue(content.contains("bank_account"), "应包含银行账号列");
        assertTrue(content.contains("VARCHAR(64)"), "银行账号应保留字符串类型以保留前导零");
        assertFalse(content.toUpperCase().contains("FOREIGN KEY ("), "员工银行账户不得建立物理外键");
    }

    /**
     * V36 人力编制台账校验
     *
     * @throws IOException 读取脚本失败
     */
    @Test
    @DisplayName("V36 编制台账表与唯一键齐全")
    void headcountMigrationShouldCreateExpectedTable() throws IOException {
        String content = Files.readString(MIGRATION_DIR.resolve("V36__hr_headcount.sql"),
                StandardCharsets.UTF_8);
        Set<String> tables = extractTables(MIGRATION_DIR.resolve("V36__hr_headcount.sql"));
        assertEquals(Set.of("erp_hr_headcount"), tables);
        assertTrue(content.contains("uk_hr_headcount"), "组织与岗位应租户内唯一");
        assertTrue(content.contains("org_code"), "应包含组织编码列");
        assertTrue(content.contains("position"), "应包含岗位列");
        assertTrue(content.contains("planned_count"), "应包含计划编制数列");
        assertFalse(content.toUpperCase().contains("FOREIGN KEY ("), "编制表不得建立物理外键");
    }

    /**
     * V37 岗位职级表校验
     *
     * @throws IOException 读取脚本失败
     */
    @Test
    @DisplayName("V37 岗位职级表与唯一键齐全")
    void positionMigrationShouldCreateExpectedTable() throws IOException {
        String content = Files.readString(MIGRATION_DIR.resolve("V37__hr_position.sql"),
                StandardCharsets.UTF_8);
        Set<String> tables = extractTables(MIGRATION_DIR.resolve("V37__hr_position.sql"));
        assertEquals(Set.of("erp_hr_position"), tables);
        assertTrue(content.contains("uk_hr_position_code"), "岗位编码应租户内唯一");
        assertTrue(content.contains("position_code"), "应包含岗位编码列");
        assertTrue(content.contains("position_name"), "应包含岗位名称列");
        assertTrue(content.contains("job_level"), "应包含职级列");
        assertTrue(content.contains("job_family"), "应包含职级序列列");
        assertTrue(content.contains("org_code"), "应包含组织编码列");
        assertFalse(content.toUpperCase().contains("FOREIGN KEY ("), "岗位表不得建立物理外键");
    }

    /**
     * V38 360 评估权重与绩效结果表校验
     *
     * @throws IOException 读取脚本失败
     */
    @Test
    @DisplayName("V38 评估人权重、多评估人唯一键与绩效结果表齐全")
    void performance360MigrationShouldAlterAndCreateExpectedObjects() throws IOException {
        String content = Files.readString(MIGRATION_DIR.resolve("V38__hr_performance_360.sql"),
                StandardCharsets.UTF_8);
        assertTrue(content.contains("ALTER TABLE erp_hr_performance_cycle"), "V38 应变更绩效周期表");
        assertTrue(content.contains("self_weight"), "应包含自评权重列");
        assertTrue(content.contains("manager_weight"), "应包含上级评估权重列");
        assertTrue(content.contains("peer_weight"), "应包含同事评估权重列");
        assertTrue(content.contains("ALTER TABLE erp_hr_appraisal"), "V38 应变更考核结果表");
        assertTrue(content.contains("evaluator_type"), "应包含评估人类型列");
        assertTrue(content.contains("evaluator_no"), "应包含评估人编号列");
        assertTrue(content.contains("uk_hr_appraisal_rater"), "多人评分唯一键必须存在");
        Set<String> tables = extractTables(MIGRATION_DIR.resolve("V38__hr_performance_360.sql"));
        assertEquals(Set.of("erp_hr_perf_result"), tables, "V38 应创建 1 张绩效结果表");
        assertTrue(content.contains("uk_hr_perf_result"), "绩效结果按周期+员工唯一");
        assertTrue(content.contains("total_score"), "应包含绩效总分列");
        assertFalse(content.toUpperCase().contains("FOREIGN KEY ("), "绩效结果表不得建立物理外键");
    }

    /**
     * V39 组织历史版本表校验
     *
     * @throws IOException 读取脚本失败
     */
    @Test
    @DisplayName("V39 组织历史版本表与索引齐全")
    void orgHistoryMigrationShouldCreateExpectedTable() throws IOException {
        String content = Files.readString(MIGRATION_DIR.resolve("V39__hr_org_history.sql"),
                StandardCharsets.UTF_8);
        Set<String> tables = extractTables(MIGRATION_DIR.resolve("V39__hr_org_history.sql"));
        assertEquals(Set.of("erp_hr_org_history"), tables, "V39 应创建 1 张组织历史表");
        assertTrue(content.contains("org_code"), "应包含组织编码列");
        assertTrue(content.contains("change_type"), "应包含变更类型列");
        assertTrue(content.contains("changed_at"), "应包含变更时间列");
        assertTrue(content.contains("idx_hr_org_history_code"), "组织历史按组织+时间建索引");
        assertFalse(content.toUpperCase().contains("FOREIGN KEY ("), "组织历史表不得建立物理外键");
    }

    /**
     * V40 考勤打卡明细表校验
     *
     * @throws IOException 读取脚本失败
     */
    @Test
    @DisplayName("V40 考勤打卡明细表与唯一键齐全")
    void attendancePunchMigrationShouldCreateExpectedTable() throws IOException {
        String content = Files.readString(MIGRATION_DIR.resolve("V40__hr_attendance_punch.sql"),
                StandardCharsets.UTF_8);
        Set<String> tables = extractTables(MIGRATION_DIR.resolve("V40__hr_attendance_punch.sql"));
        assertEquals(Set.of("erp_hr_attendance_punch"), tables, "V40 应创建 1 张打卡明细表");
        assertTrue(content.contains("punch_time"), "应包含打卡时间列");
        assertTrue(content.contains("punch_type"), "应包含打卡类型列");
        assertTrue(content.contains("uk_hr_punch"), "同一员工同一时刻同类型打卡唯一");
        assertFalse(content.toUpperCase().contains("FOREIGN KEY ("), "打卡明细表不得建立物理外键");
    }

    /**
     * V41 员工试用期字段校验
     *
     * @throws IOException 读取脚本失败
     */
    @Test
    @DisplayName("V41 员工表追加试用期结束与转正日期")
    void probationMigrationShouldAddColumns() throws IOException {
        String content = Files.readString(MIGRATION_DIR.resolve("V41__hr_probation.sql"),
                StandardCharsets.UTF_8);
        assertTrue(content.toUpperCase().contains("ALTER TABLE ERP_HR_EMPLOYEE"),
                "V41 应在员工表追加列");
        assertTrue(content.contains("probation_end_date"), "应追加试用期结束日期列");
        assertTrue(content.contains("regular_date"), "应追加转正日期列");
    }

    /**
     * V42 劳动合同档案附件字段校验
     *
     * @throws IOException 读取脚本失败
     */
    @Test
    @DisplayName("V42 劳动合同表追加档案附件地址")
    void contractAttachmentMigrationShouldAddColumn() throws IOException {
        String content = Files.readString(MIGRATION_DIR.resolve("V42__hr_contract_attachment.sql"),
                StandardCharsets.UTF_8);
        assertTrue(content.toUpperCase().contains("ALTER TABLE ERP_HR_CONTRACT"),
                "V42 应在劳动合同表追加列");
        assertTrue(content.contains("attachment_url"), "应追加档案附件地址列");
    }

    /**
     * V43 员工入职材料附件字段校验
     *
     * @throws IOException 读取脚本失败
     */
    @Test
    @DisplayName("V43 员工表追加入职材料附件地址")
    void onboardingDocsMigrationShouldAddColumn() throws IOException {
        String content = Files.readString(
                MIGRATION_DIR.resolve("V43__hr_employee_onboarding_docs.sql"), StandardCharsets.UTF_8);
        assertTrue(content.toUpperCase().contains("ALTER TABLE ERP_HR_EMPLOYEE"),
                "V43 应在员工表追加列");
        assertTrue(content.contains("onboarding_docs_url"), "应追加入职材料附件地址列");
    }

    /**
     * V44 绩效联动调薪建议表校验
     *
     * @throws IOException 读取脚本失败
     */
    @Test
    @DisplayName("V44 调薪建议表字段与唯一键齐全")
    void salaryAdjustmentMigrationShouldCreateExpectedTable() throws IOException {
        String content = Files.readString(
                MIGRATION_DIR.resolve("V44__hr_salary_adjustment.sql"), StandardCharsets.UTF_8);
        Set<String> tables = extractTables(MIGRATION_DIR.resolve("V44__hr_salary_adjustment.sql"));
        assertEquals(Set.of("erp_hr_salary_adjustment"), tables, "V44 应创建 1 张调薪建议表");
        assertTrue(content.contains("uk_hr_salary_adjust"), "同一员工同一调薪年度只允许一条");
        assertTrue(content.contains("adjust_year"), "应包含调薪年度列");
        assertTrue(content.contains("adjust_ratio"), "应包含调薪比例列");
        assertTrue(content.contains("adjust_amount"), "应包含调薪金额列");
        assertTrue(content.contains("new_base_salary"), "应包含调薪后基本工资列");
        assertTrue(content.contains("effective_date"), "应包含生效日期列");
        assertFalse(content.toUpperCase().contains("FOREIGN KEY ("), "调薪建议表不得建立物理外键");
    }

    /**
     * V45 薪资年度汇算表校验
     *
     * @throws IOException 读取脚本失败
     */
    @Test
    @DisplayName("V45 年度汇算表字段与唯一键齐全")
    void annualSettlementMigrationShouldCreateExpectedTable() throws IOException {
        String content = Files.readString(
                MIGRATION_DIR.resolve("V45__hr_annual_settlement.sql"), StandardCharsets.UTF_8);
        Set<String> tables = extractTables(MIGRATION_DIR.resolve("V45__hr_annual_settlement.sql"));
        assertEquals(Set.of("erp_hr_annual_settlement"), tables, "V45 应创建 1 张年度汇算表");
        assertTrue(content.contains("uk_hr_annual_settlement"), "同一员工同一纳税年度只允许一条");
        assertTrue(content.contains("total_income"), "应包含年度综合所得列");
        assertTrue(content.contains("total_special_deduction"), "应包含专项附加扣除列");
        assertTrue(content.contains("total_tax_withheld"), "应包含已预扣税额列");
        assertTrue(content.contains("annual_taxable"), "应包含应纳税所得额列");
        assertTrue(content.contains("annual_tax"), "应包含年度应纳税额列");
        assertTrue(content.contains("settle_amount"), "应包含应补/应退税额列");
        assertFalse(content.toUpperCase().contains("FOREIGN KEY ("), "年度汇算表不得建立物理外键");
    }

    /**
     * V46 预算事实只读视图校验
     *
     * @throws IOException 读取脚本失败
     */
    @Test
    @DisplayName("V46 预算事实只读视图存在且不新建表")
    void budgetAlertViewShouldExist() throws IOException {
        String content = Files.readString(
                MIGRATION_DIR.resolve("V46__bi_budget_alert.sql"), StandardCharsets.UTF_8);
        assertTrue(content.contains("CREATE OR REPLACE VIEW v_erp_bi_budget_fact"),
                "预算事实只读视图必须存在");
        assertTrue(content.contains("budget_amount"), "应包含预算金额列");
        assertTrue(content.contains("actual_amount"), "应包含实际发生额列");
        assertEquals(Set.of(), extractTables(MIGRATION_DIR.resolve("V46__bi_budget_alert.sql")),
                "V46 只建视图，不新建表");
    }

    /**
     * V47 设备点检表校验
     *
     * @throws IOException 读取脚本失败
     */
    @Test
    @DisplayName("V47 设备点检表字段与唯一键齐全")
    void equipmentCheckMigrationShouldCreateExpectedTable() throws IOException {
        String content = Files.readString(
                MIGRATION_DIR.resolve("V47__qc_equipment_check.sql"), StandardCharsets.UTF_8);
        Set<String> tables = extractTables(MIGRATION_DIR.resolve("V47__qc_equipment_check.sql"));
        assertEquals(Set.of("erp_qc_equipment_check"), tables, "V47 应创建 1 张设备点检表");
        assertTrue(content.contains("uk_qc_equip_check_no"), "点检单号租户内唯一");
        assertTrue(content.contains("uk_qc_equip_check_day"), "同设备同日期点检唯一，保证重复上报幂等");
        assertTrue(content.contains("checker"), "应包含点检人列");
        assertTrue(content.contains("abnormal_desc"), "应包含异常描述列");
        assertFalse(content.toUpperCase().contains("FOREIGN KEY ("), "点检表不得建立物理外键");
    }

    /**
     * V48 量具借还表校验
     *
     * @throws IOException 读取脚本失败
     */
    @Test
    @DisplayName("V48 量具借还表字段与索引齐全")
    void toolLoanMigrationShouldCreateExpectedTable() throws IOException {
        Path script = MIGRATION_DIR.resolve("V48__qc_tool_loan.sql");
        String content = Files.readString(script, StandardCharsets.UTF_8);
        assertEquals(Set.of("erp_qc_tool_loan"), extractTables(script), "V48 应创建 1 张量具借还表");
        assertTrue(content.contains("uk_qc_tool_loan_no"), "借还单号租户内唯一");
        assertTrue(content.contains("idx_qc_tool_loan_tool"), "应按量具与状态建索引");
        assertTrue(content.contains("borrower"), "应包含借用人列");
        assertTrue(content.contains("actual_return_date"), "应包含实际归还日期列");
        assertFalse(content.toUpperCase().contains("FOREIGN KEY ("), "借还表不得建立物理外键");
    }

    /**
     * V49 OEE 停机原因列校验
     *
     * @throws IOException 读取脚本失败
     */
    @Test
    @DisplayName("V49 为 OEE 记录追加停机分类与原因列")
    void oeeStopReasonMigrationShouldAddColumns() throws IOException {
        Path script = MIGRATION_DIR.resolve("V49__qc_oee_stop_reason.sql");
        String content = Files.readString(script, StandardCharsets.UTF_8);
        assertEquals(Set.of(), extractTables(script), "V49 仅追加列，不新建表");
        assertTrue(content.contains("ALTER TABLE erp_qc_oee_record"), "应修改 OEE 记录表");
        assertTrue(content.contains("stop_category"), "应包含停机分类列");
        assertTrue(content.contains("stop_reason"), "应包含停机原因列");
        assertFalse(content.toUpperCase().contains("DROP "), "迁移不得包含 DROP");
        assertFalse(content.toUpperCase().contains("TRUNCATE"), "迁移不得包含 TRUNCATE");
    }

    /**
     * V50 设备备件清单表校验
     *
     * @throws IOException 读取脚本失败
     */
    @Test
    @DisplayName("V50 备件清单表字段与唯一键齐全")
    void sparePartMigrationShouldCreateExpectedTable() throws IOException {
        Path script = MIGRATION_DIR.resolve("V50__qc_spare_part.sql");
        String content = Files.readString(script, StandardCharsets.UTF_8);
        assertEquals(Set.of("erp_qc_spare_part"), extractTables(script), "V50 应创建 1 张备件清单表");
        assertTrue(content.contains("uk_qc_spare_part_no"), "备件编号租户内唯一");
        assertTrue(content.contains("idx_qc_spare_part_equipment"), "应按设备编码建索引");
        assertTrue(content.contains("stock_qty"), "应包含当前库存列");
        assertTrue(content.contains("min_qty"), "应包含最低库存量列");
        assertFalse(content.toUpperCase().contains("FOREIGN KEY ("), "备件清单表不得建立物理外键");
    }

    /**
     * V51 计量器具校准机构与证书附件列校验
     *
     * @throws IOException 读取脚本失败
     */
    @Test
    @DisplayName("V51 为量具台账追加校准机构与证书附件列")
    void metrologyCertificateMigrationShouldAddColumns() throws IOException {
        Path script = MIGRATION_DIR.resolve("V51__qc_metrology_certificate.sql");
        String content = Files.readString(script, StandardCharsets.UTF_8);
        assertEquals(Set.of(), extractTables(script), "V51 仅追加列，不新建表");
        assertTrue(content.contains("ALTER TABLE erp_qc_measuring_tool"), "应修改量具台账表");
        assertTrue(content.contains("calibration_org"), "应包含校准机构列");
        assertTrue(content.contains("certificate_url"), "应包含证书附件地址列");
        assertFalse(content.toUpperCase().contains("DROP "), "迁移不得包含 DROP");
        assertFalse(content.toUpperCase().contains("TRUNCATE"), "迁移不得包含 TRUNCATE");
    }

    /**
     * V52 保养工单维修人与维修工时列校验
     *
     * @throws IOException 读取脚本失败
     */
    @Test
    @DisplayName("V52 为保养工单追加维修人与维修工时列")
    void maintenanceDispatchMigrationShouldAddColumns() throws IOException {
        Path script = MIGRATION_DIR.resolve("V52__qc_maintenance_dispatch.sql");
        String content = Files.readString(script, StandardCharsets.UTF_8);
        assertEquals(Set.of(), extractTables(script), "V52 仅追加列，不新建表");
        assertTrue(content.contains("ALTER TABLE erp_qc_maintenance_order"), "应修改保养工单表");
        assertTrue(content.contains("assignee"), "应包含维修人列");
        assertTrue(content.contains("labor_hours"), "应包含维修工时列");
        assertFalse(content.toUpperCase().contains("DROP "), "迁移不得包含 DROP");
        assertFalse(content.toUpperCase().contains("TRUNCATE"), "迁移不得包含 TRUNCATE");
    }

    /**
     * V53 不合格品 8D 原因分析与 CAPA 列校验
     *
     * @throws IOException 读取脚本失败
     */
    @Test
    @DisplayName("V53 为不合格品单追加 8D 原因分析与 CAPA 列")
    void ncrAnalysisMigrationShouldAddColumns() throws IOException {
        Path script = MIGRATION_DIR.resolve("V53__qc_ncr_8d_capa.sql");
        String content = Files.readString(script, StandardCharsets.UTF_8);
        assertEquals(Set.of(), extractTables(script), "V53 仅追加列，不新建表");
        assertTrue(content.contains("ALTER TABLE erp_qc_ncr"), "应修改不合格品单表");
        assertTrue(content.contains("root_cause"), "应包含根本原因列");
        assertTrue(content.contains("responsibility"), "应包含责任部门列");
        assertTrue(content.contains("corrective_action"), "应包含纠正措施列");
        assertTrue(content.contains("preventive_action"), "应包含预防措施列");
        assertFalse(content.toUpperCase().contains("DROP "), "迁移不得包含 DROP");
        assertFalse(content.toUpperCase().contains("TRUNCATE"), "迁移不得包含 TRUNCATE");
    }

    /**
     * V54 OEE 班次列校验
     *
     * @throws IOException 读取脚本失败
     */
    @Test
    @DisplayName("V54 为 OEE 记录追加班次列")
    void oeeShiftMigrationShouldAddColumn() throws IOException {
        Path script = MIGRATION_DIR.resolve("V54__qc_oee_shift.sql");
        String content = Files.readString(script, StandardCharsets.UTF_8);
        assertEquals(Set.of(), extractTables(script), "V54 仅追加列，不新建表");
        assertTrue(content.contains("ALTER TABLE erp_qc_oee_record"), "应修改 OEE 记录表");
        assertTrue(content.contains("shift"), "应包含班次列");
        assertFalse(content.toUpperCase().contains("DROP "), "迁移不得包含 DROP");
        assertFalse(content.toUpperCase().contains("TRUNCATE"), "迁移不得包含 TRUNCATE");
    }

    /**
     * V55 检验单 AQL 抽样列校验
     *
     * @throws IOException 读取脚本失败
     */
    @Test
    @DisplayName("V55 为检验单追加 AQL 抽样列")
    void inspectionAqlMigrationShouldAddColumns() throws IOException {
        Path script = MIGRATION_DIR.resolve("V55__qc_inspection_aql.sql");
        String content = Files.readString(script, StandardCharsets.UTF_8);
        assertEquals(Set.of(), extractTables(script), "V55 仅追加列，不新建表");
        assertTrue(content.contains("ALTER TABLE erp_qc_inspection_order"), "应修改检验单表");
        assertTrue(content.contains("aql_level"), "应包含 AQL 水平列");
        assertTrue(content.contains("sample_size"), "应包含抽样数量列");
        assertTrue(content.contains("accept_number"), "应包含接收数列");
        assertTrue(content.contains("reject_number"), "应包含拒收数列");
        assertFalse(content.toUpperCase().contains("DROP "), "迁移不得包含 DROP");
        assertFalse(content.toUpperCase().contains("TRUNCATE"), "迁移不得包含 TRUNCATE");
    }

    /**
     * V56 OEE 产线列校验
     *
     * @throws IOException 读取脚本失败
     */
    @Test
    @DisplayName("V56 为 OEE 记录追加产线列")
    void oeeProductionLineMigrationShouldAddColumn() throws IOException {
        Path script = MIGRATION_DIR.resolve("V56__qc_oee_production_line.sql");
        String content = Files.readString(script, StandardCharsets.UTF_8);
        assertEquals(Set.of(), extractTables(script), "V56 仅追加列，不新建表");
        assertTrue(content.contains("ALTER TABLE erp_qc_oee_record"), "应修改 OEE 记录表");
        assertTrue(content.contains("production_line"), "应包含产线列");
        assertFalse(content.toUpperCase().contains("DROP "), "迁移不得包含 DROP");
        assertFalse(content.toUpperCase().contains("TRUNCATE"), "迁移不得包含 TRUNCATE");
    }

    /**
     * V57 SPC 过程能力样本表校验
     *
     * @throws IOException 读取脚本失败
     */
    @Test
    @DisplayName("V57 SPC 样本表字段与索引齐全")
    void spcSampleMigrationShouldCreateExpectedTable() throws IOException {
        Path script = MIGRATION_DIR.resolve("V57__qc_spc_sample.sql");
        String content = Files.readString(script, StandardCharsets.UTF_8);
        assertEquals(Set.of("erp_qc_spc_sample"), extractTables(script), "V57 应创建 1 张 SPC 样本表");
        assertTrue(content.contains("idx_qc_spc_sample_spec"), "应按物料与质量特性建索引");
        assertTrue(content.contains("idx_qc_spc_sample_date"), "应按测量日期建索引");
        assertTrue(content.contains("measured_value"), "应包含实测值列");
        assertTrue(content.contains("usl"), "应包含规格上限列");
        assertTrue(content.contains("lsl"), "应包含规格下限列");
        assertFalse(content.toUpperCase().contains("FOREIGN KEY ("), "SPC 样本表不得建立物理外键");
        assertFalse(content.toUpperCase().contains("DROP "), "迁移不得包含 DROP");
        assertFalse(content.toUpperCase().contains("TRUNCATE"), "迁移不得包含 TRUNCATE");
    }

    /**
     * V58 FMEA 失效模式与影响分析表校验
     *
     * @throws IOException 读取脚本失败
     */
    @Test
    @DisplayName("V58 FMEA 表字段与唯一键齐全")
    void fmeaMigrationShouldCreateExpectedTable() throws IOException {
        Path script = MIGRATION_DIR.resolve("V58__qc_fmea.sql");
        String content = Files.readString(script, StandardCharsets.UTF_8);
        assertEquals(Set.of("erp_qc_fmea"), extractTables(script), "V58 应创建 1 张 FMEA 表");
        assertTrue(content.contains("uk_qc_fmea_no"), "FMEA 编号应在租户内唯一");
        assertTrue(content.contains("idx_qc_fmea_rpn"), "应按 RPN 建索引");
        assertTrue(content.contains("failure_mode"), "应包含失效模式列");
        assertTrue(content.contains("severity"), "应包含严重度列");
        assertTrue(content.contains("occurrence"), "应包含频度列");
        assertTrue(content.contains("detection"), "应包含探测度列");
        assertTrue(content.contains("action_plan"), "应包含改进措施列");
        assertFalse(content.contains("DROP"), "迁移不得包含破坏性语句");
        assertFalse(content.contains("TRUNCATE"), "迁移不得包含截断语句");
    }

    /**
     * V59 不合格品关闭审批列校验
     *
     * @throws IOException 读取脚本失败
     */
    @Test
    @DisplayName("V59 NCR 关闭审批列齐全")
    void ncrCloseApprovalMigrationShouldAddExpectedColumns() throws IOException {
        Path script = MIGRATION_DIR.resolve("V59__qc_ncr_close_approval.sql");
        String content = Files.readString(script, StandardCharsets.UTF_8);
        assertTrue(content.contains("ALTER TABLE erp_qc_ncr"), "应追加到不合格品表");
        assertTrue(content.contains("close_request_by"), "应包含关闭申请人列");
        assertTrue(content.contains("close_request_time"), "应包含关闭申请时间列");
        assertTrue(content.contains("close_approval_status"), "应包含关闭审批状态列");
        assertTrue(content.contains("close_approval_by"), "应包含关闭审批人列");
        assertTrue(content.contains("close_approval_remark"), "应包含关闭审批意见列");
        assertTrue(content.contains("close_approval_time"), "应包含关闭审批时间列");
        assertFalse(content.contains("DROP"), "迁移不得包含破坏性语句");
    }

    /**
     * V61 OEE 采集批次建表校验
     *
     * @throws IOException 读取脚本失败
     */
    @Test
    @DisplayName("V61 新建 OEE 采集批次表")
    void oeeCollectBatchMigrationShouldCreateTable() throws IOException {
        Path script = MIGRATION_DIR.resolve("V61__qc_oee_collect_batch.sql");
        String content = Files.readString(script, StandardCharsets.UTF_8);
        assertTrue(content.contains("CREATE TABLE IF NOT EXISTS erp_qc_oee_collect_batch"),
                "应新建采集批次表");
        assertTrue(content.contains("batch_no"), "应包含批次号列");
        assertTrue(content.contains("source"), "应包含采集来源列");
        assertTrue(content.contains("record_count"), "应包含提交条数列");
        assertTrue(content.contains("success_count"), "应包含写入条数列");
        assertTrue(content.contains("collect_time"), "应包含采集时间列");
        assertFalse(content.contains("DROP"), "迁移不得包含破坏性语句");
        assertFalse(content.contains("TRUNCATE"), "迁移不得包含截断语句");
    }

    /**
     * V60 设备资产卡片列校验
     *
     * @throws IOException 读取脚本失败
     */
    @Test
    @DisplayName("V60 设备资产卡片列齐全")
    void equipmentAssetCardMigrationShouldAddExpectedColumns() throws IOException {
        Path script = MIGRATION_DIR.resolve("V60__qc_equipment_asset_card.sql");
        String content = Files.readString(script, StandardCharsets.UTF_8);
        assertTrue(content.contains("ALTER TABLE erp_qc_equipment"), "应追加到设备档案表");
        assertTrue(content.contains("asset_no"), "应包含资产编号列");
        assertTrue(content.contains("original_cost"), "应包含资产原值列");
        assertTrue(content.contains("salvage_rate"), "应包含残值率列");
        assertTrue(content.contains("useful_life_months"), "应包含预计使用月数列");
        assertTrue(content.contains("accumulated_depreciation"), "应包含累计折旧列");
        assertTrue(content.contains("net_book_value"), "应包含账面净值列");
        assertTrue(content.contains("last_depreciation_period"), "应包含最后折旧期间列");
        assertFalse(content.contains("DROP"), "迁移不得包含破坏性语句");
        assertFalse(content.contains("TRUNCATE"), "迁移不得包含截断语句");
    }

    /**
     * 列出迁移脚本并按版本号升序返回
     *
     * @return 迁移脚本路径
     * @throws IOException 读取目录失败
     */
    private static List<Path> migrationScripts() throws IOException {
        try (var stream = Files.list(MIGRATION_DIR)) {
            return stream.filter(path -> path.getFileName().toString().endsWith(".sql"))
                    .sorted(Comparator.comparingLong(ErpFlywayMigrationScriptTest::versionOf))
                    .collect(Collectors.toList());
        }
    }

    /**
     * 解析脚本版本号
     *
     * @param script 脚本路径
     * @return 版本号
     */
    private static Long versionOf(Path script) {
        Matcher matcher = VERSIONED_NAME.matcher(script.getFileName().toString());
        assertTrue(matcher.matches(), "脚本命名不符合 V<版本>__<描述>.sql：" + script.getFileName());
        return Long.valueOf(matcher.group(1));
    }

    /**
     * 解析脚本中的建表名集合
     *
     * @param path 脚本路径
     * @return 表名集合（保持出现顺序）
     * @throws IOException 读取失败
     */
    private static Set<String> extractTables(Path path) throws IOException {
        Set<String> tables = new LinkedHashSet<>();
        Matcher matcher = CREATE_TABLE.matcher(Files.readString(path, StandardCharsets.UTF_8));
        while (matcher.find()) {
            tables.add(matcher.group(1));
        }
        return tables;
    }
}