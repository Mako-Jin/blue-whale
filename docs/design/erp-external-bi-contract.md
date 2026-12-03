# ERP 外部 BI 接入契约

| 项 | 内容 |
|---|---|
| 状态 | 只读数据源 + 访问契约 + 收权模板已交付（2026-12-03）；外部 BI 工具选型与连接配置由实施阶段完成 |
| 关联需求 | REQ-DATA（分析只读消费）、D14（数据保留/归档决策） |
| 落点 | `whale-erp` 迁移 `V67__bi_external_contract.sql`（数据集注册）、`V68__bi_fact_warehouse_name.sql`（事实视图补仓库名称）、`scripts/verify/erp-bi-readonly-grants.sql` |
| 台账 | ERP M6 剩余「外部 BI 接入」；[workspace-open-items](../plans/2026-11-22-workspace-open-items.md) §1.2.6 |

## 1. 设计约束

- **Analytics 不拥有交易事实**：外部 BI 只读 `v_erp_bi_*` 视图，不直连 `erp_scm_*` / `erp_fin_*` / `erp_qc_*` 等基表。
- **租户列强制暴露**：所有数据集必须包含 `tenant_id`，BI 侧按租户过滤；平台级跨租户分析需单独授权。
- **时间列强制暴露**：每个数据集登记一个时间列，作为增量抽取水位。
- **不暴露 PII 之外的内部标识**：视图只输出业务编码/名称，不输出文件 ID、存储路径、密码等内部字段。
- **只读账号**：账号仅授予视图 `SELECT`，无基表权限、无写权限（模板内含 3 条验证断言）。

## 2. 数据集清单（`v_erp_bi_catalog` 可在线发现）

| 数据集编码 | 视图 | 业务域 | 时间列 | 刷新方式 | 粒度 |
|---|---|---|---|---|---|
| ERP_SALES_FACT | `v_erp_bi_sales_fact` | 销售 | `doc_date` | 实时 | 销售订单行（已审核及之后状态） |
| ERP_COST_FACT | `v_erp_bi_cost_fact` | 成本 | `occurred_date` | 实时 | 出库库存流水 |
| ERP_STOCK_FACT | `v_erp_bi_stock_fact` | 库存 | `snapshot_at` | 快照 | 租户 + 仓库 + 物料余额 |
| ERP_RECEIVABLE_FACT | `v_erp_bi_receivable_fact` | 应收 | `doc_date` | 实时 | 应收单 |
| ERP_QUALITY_FACT | `v_erp_bi_quality_fact` | 质量 | `created_at` | 实时 | 不合格品单 |

列契约（全部含 `tenant_id`）：

- **销售**：`doc_no, doc_date, customer_id, customer_name, item_id, item_code, item_name, warehouse_id, quantity, shipped_quantity, amount, warehouse_name`
- **成本**：`item_id, item_code, item_name, warehouse_id, occurred_date, quantity, amount, warehouse_name`
- **库存**：`item_id, item_code, item_name, warehouse_id, quantity, amount, snapshot_at`
- **应收**：`doc_no, customer_id, customer_name, doc_date, due_date, amount, settled_amount, bad_debt_amount, status`
- **质量**：`ncr_no, source_no, item_id, item_code, item_name, quantity, status, cost_amount, created_at`

## 3. 接入步骤

1. DBA 执行 `V67__bi_external_contract.sql`、`V68__bi_fact_warehouse_name.sql`（均由 Flyway 随 ERP 发布自动执行），确认 `SELECT * FROM v_erp_bi_catalog` 返回 5 行。
2. DBA 替换 `scripts/verify/erp-bi-readonly-grants.sql` 中占位符并执行，三条验证全部 PASS。
3. 外部 BI 使用该只读账号建立数据源，按 `v_erp_bi_catalog` 自动发现数据集；抽取任务必须带
   `WHERE tenant_id = ?`，并以登记的时间列做增量水位。
4. 首次接入跑对账：任选一天，比较 `v_erp_bi_sales_fact` 汇总与 ERP 销售报表金额，偏差需为 0。

## 4. 变更与回滚

- 新增数据集：先写迁移（`CREATE OR REPLACE VIEW` + `INSERT IGNORE` 注册），再追加授权；
  禁止修改已登记数据集的列语义，破坏性变更需新数据集编码。
- 追加列：只能追加在原列之后（`V68` 补 `warehouse_name` 即此口径，Kingbase/PG 的
  `CREATE OR REPLACE VIEW` 不允许在中间插列），已消费方的按名取值不受影响。
- 停用数据集：`UPDATE erp_bi_external_dataset SET status='DISABLED'`（管理端操作），
  视图保留 1 个发布周期后再下线。
- 回滚：撤销账号授权即可断开 BI；ERP 交易与报表不受影响。

## 5. 验收

- [x] 只读数据集注册表与目录视图迁移落地（`V67`）。
- [x] 5 个数据集全部包含 `tenant_id` 与时间列。
- [x] 收权模板含「仅视图 / 无写权限 / 无基表权限」三条断言。
- [ ] 目标环境执行收权并完成一次销售金额对账（实施阶段）。
