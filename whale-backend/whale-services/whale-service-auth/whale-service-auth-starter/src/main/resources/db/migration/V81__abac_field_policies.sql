-- =============================================================================
-- 文件        : V81__abac_field_policies.sql
-- 说明        : ABAC-M2 字段级策略：CRM 客户档案敏感字段 taxNo 的字段级读取白名单
--               （data:crm:customer:taxNo，角色维度 ALLOW），与 V79 对象级试点策略配套
--
-- 边界：
--   - 策略判重键 policy_code，可重复执行；执行期 MAX(id)+ROW_NUMBER() 取号，不硬编码 id；
--   - 全脚本无 DROP / TRUNCATE / DELETE；
--   - 字段级默认对敏感字段脱敏，只有命中 ALLOW 策略（白名单）才保留业务层已构造的值；
--     业务层自身的 sys:crm:sensitive:view 脱敏仍作为兜底，ABAC 只做进一步收紧或放行。
-- =============================================================================

-- ---------------------------------------------------------------------
-- 1. CRM 客户档案税号字段读取白名单（与 V79 的 data:crm:customer READ 角色集合一致）
-- ---------------------------------------------------------------------
INSERT INTO sys_abac_policy (id, policy_code, policy_name, resource_pattern, action, subject_type,
                             subject_value, effect, priority, status, description)
SELECT base.max_id + seed.rn, seed.policy_code, seed.policy_name, seed.resource_pattern, seed.action,
       seed.subject_type, seed.subject_value, seed.effect, seed.priority, 1, seed.description
FROM (
    SELECT raw.*, ROW_NUMBER() OVER (ORDER BY raw.policy_code) AS rn
    FROM (
        SELECT 'crm_customer_taxno_read_tenant_admin' AS policy_code, '租户管理员可读客户税号明文' AS policy_name,
               'data:crm:customer:taxNo' AS resource_pattern, 'READ' AS action, 'ROLE' AS subject_type,
               'tenant_admin' AS subject_value, 'ALLOW' AS effect, 100 AS priority, 'ABAC-M2 字段级白名单' AS description
        UNION ALL
        SELECT 'crm_customer_taxno_read_crm_admin', 'CRM 管理员可读客户税号明文',
               'data:crm:customer:taxNo', 'READ', 'ROLE', 'crm_admin', 'ALLOW', 100, 'ABAC-M2 字段级白名单'
        UNION ALL
        SELECT 'crm_customer_taxno_read_sales_manager', '销售主管可读客户税号明文',
               'data:crm:customer:taxNo', 'READ', 'ROLE', 'crm_sales_manager', 'ALLOW', 100, 'ABAC-M2 字段级白名单'
        UNION ALL
        SELECT 'crm_customer_taxno_read_analyst', '分析角色可读客户税号明文',
               'data:crm:customer:taxNo', 'READ', 'ROLE', 'crm_analyst', 'ALLOW', 100, 'ABAC-M2 字段级白名单'
    ) AS raw
) AS seed
CROSS JOIN (SELECT COALESCE(MAX(id), 0) AS max_id FROM sys_abac_policy) AS base
WHERE NOT EXISTS (SELECT 1 FROM sys_abac_policy p WHERE p.policy_code = seed.policy_code);
