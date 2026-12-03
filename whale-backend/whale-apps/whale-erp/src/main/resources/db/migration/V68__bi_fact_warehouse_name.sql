-- =====================================================================
-- BlueWhale ERP - V68 只读事实视图补充仓库名称（多维分析可读性）
-- =====================================================================
-- 适用库   : bluewhale_erp（MySQL 8.0+ / KingbaseES MySQL 兼容模式，utf8mb4）
-- 背景     : 多维分析按仓库维度归集时只能展示「仓库 #id」，无法关联仓库主数据名称
-- 规则     : 1) 仅 CREATE OR REPLACE VIEW，不建表、不改交易表；
--            2) 列只增不减且追加在末尾，外部 BI 契约保持向后兼容；
--            3) 仓库名称经 erp_warehouse 左连接只读获取，仓库已删除或不存在时为空；
--            4) 追加列必须在末尾（Kingbase/PG 的 CREATE OR REPLACE VIEW 不允许插入列）。
-- =====================================================================

CREATE OR REPLACE VIEW v_erp_bi_sales_fact AS
SELECT so.tenant_id         AS tenant_id,
       so.doc_no            AS doc_no,
       so.doc_date          AS doc_date,
       so.customer_id       AS customer_id,
       so.customer_name     AS customer_name,
       sol.item_id          AS item_id,
       sol.item_code        AS item_code,
       sol.item_name        AS item_name,
       so.warehouse_id      AS warehouse_id,
       sol.quantity         AS quantity,
       sol.shipped_quantity AS shipped_quantity,
       sol.amount           AS amount,
       w.name               AS warehouse_name
FROM erp_scm_sales_order so
JOIN erp_scm_sales_order_line sol
  ON sol.tenant_id = so.tenant_id
 AND sol.order_id = so.id
 AND sol.deleted = 0
LEFT JOIN erp_warehouse w
  ON w.id = so.warehouse_id
 AND w.tenant_id = so.tenant_id
 AND w.deleted = 0
WHERE so.deleted = 0
  AND so.status IN ('APPROVED', 'PARTIALLY_SHIPPED', 'SHIPPED', 'CLOSED');

CREATE OR REPLACE VIEW v_erp_bi_cost_fact AS
SELECT m.tenant_id    AS tenant_id,
       m.item_id      AS item_id,
       m.item_code    AS item_code,
       m.item_name    AS item_name,
       m.warehouse_id AS warehouse_id,
       CAST(m.occurred_at AS DATE) AS occurred_date,
       m.quantity     AS quantity,
       m.amount       AS amount,
       w.name         AS warehouse_name
FROM erp_scm_stock_movement m
LEFT JOIN erp_warehouse w
  ON w.id = m.warehouse_id
 AND w.tenant_id = m.tenant_id
 AND w.deleted = 0
WHERE m.deleted = 0
  AND m.direction = 'OUT';

-- =====================================================================
-- 完成。校验建议：
--   SELECT warehouse_id, warehouse_name, COUNT(*) FROM v_erp_bi_cost_fact
--    WHERE tenant_id = 1 GROUP BY warehouse_id, warehouse_name;
-- =====================================================================
