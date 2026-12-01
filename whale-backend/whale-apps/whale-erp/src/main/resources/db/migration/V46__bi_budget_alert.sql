-- =====================================================================
-- BlueWhale ERP - V46 M6 超预算预警：预算事实只读视图
-- =====================================================================
-- 适用库   : bluewhale_erp（MySQL 8.0+，utf8mb4）
-- 计划     : docs/plans/2026-11-03-wave5.78-erp-panorama.md §16.5
-- 规则     : 1) 仅 CREATE OR REPLACE VIEW，不新建表、不改既有表；
--            2) analytics 不拥有交易事实，只读消费视图，禁止依赖 finance 的 Java 类型；
--            3) 预算按「期间 + 科目」汇总（凭证分录无部门维度，部门仅作编制维度）；
--            4) 实际发生额取已记账（POSTED / REVERSED）凭证分录借方净额（借 − 贷）。
-- 说明     : 预算按科目跨部门汇总，避免同一科目下多部门预算与科目级发生额重复计算。
-- =====================================================================

CREATE OR REPLACE VIEW v_erp_bi_budget_fact AS
SELECT b.tenant_id                 AS tenant_id,
       b.period_code               AS period_code,
       b.account_code              AS account_code,
       MAX(b.account_name)         AS account_name,
       SUM(b.budget_amount)        AS budget_amount,
       COALESCE(a.actual_amount, 0) AS actual_amount
FROM erp_fin_budget b
LEFT JOIN (
    SELECT v.tenant_id    AS tenant_id,
           v.period_code  AS period_code,
           l.account_code AS account_code,
           SUM(l.debit_amount - l.credit_amount) AS actual_amount
    FROM erp_fin_voucher v
    JOIN erp_fin_voucher_line l
      ON l.voucher_id = v.id
     AND l.tenant_id = v.tenant_id
     AND l.deleted = 0
    WHERE v.deleted = 0
      AND v.status IN ('POSTED', 'REVERSED')
    GROUP BY v.tenant_id, v.period_code, l.account_code
) a
  ON a.tenant_id = b.tenant_id
 AND a.period_code = b.period_code
 AND a.account_code = b.account_code
WHERE b.deleted = 0
GROUP BY b.tenant_id, b.period_code, b.account_code, a.actual_amount;

-- =====================================================================
-- 完成。校验建议：
--   SHOW FULL TABLES LIKE 'v_erp_bi_budget_fact';
--   SELECT * FROM v_erp_bi_budget_fact LIMIT 10;
-- =====================================================================
