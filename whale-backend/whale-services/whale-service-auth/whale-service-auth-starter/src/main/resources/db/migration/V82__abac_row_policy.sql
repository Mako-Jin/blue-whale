-- =============================================================================
-- 文件        : V82__abac_row_policy.sql
-- 说明        : ABAC-M3 行级策略：CRM 销售角色按「负责人=本人」读取客户档案
--               （data:crm:customer，conditionJson 行过滤条件），配合 MyBatis 行过滤拦截器试点
--
-- 边界：
--   - 策略判重键 policy_code，可重复执行；执行期 MAX(id)+ROW_NUMBER() 取号，不硬编码 id；
--   - 全脚本无 DROP / TRUNCATE / DELETE；
--   - 行过滤只对显式开启 whale.abac.row 且登记表映射（crm_customer → data:crm:customer）的服务生效；
--     conditionJson 占位符 $user.userId 由业务服务按当前请求主体解析，字段名与操作符走白名单校验。
-- =============================================================================

-- ---------------------------------------------------------------------
-- 1. CRM 销售：仅可见负责人为本人的客户行（对象级 READ 放行 + 行级条件收紧）
-- ---------------------------------------------------------------------
INSERT INTO sys_abac_policy (id, policy_code, policy_name, resource_pattern, action, subject_type,
                             subject_value, effect, condition_json, priority, status, description)
SELECT base.max_id + seed.rn, seed.policy_code, seed.policy_name, seed.resource_pattern, seed.action,
       seed.subject_type, seed.subject_value, seed.effect, seed.condition_json, seed.priority, 1, seed.description
FROM (
    SELECT raw.*, ROW_NUMBER() OVER (ORDER BY raw.policy_code) AS rn
    FROM (
        SELECT 'crm_customer_read_sales_own' AS policy_code, '销售可读本人负责的客户档案' AS policy_name,
               'data:crm:customer' AS resource_pattern, 'READ' AS action, 'ROLE' AS subject_type,
               'crm_sales' AS subject_value, 'ALLOW' AS effect,
               '{"field":"owner_id","op":"EQ","value":"$user.userId"}' AS condition_json,
               100 AS priority, 'ABAC-M3 行级试点' AS description
    ) AS raw
) AS seed
CROSS JOIN (SELECT COALESCE(MAX(id), 0) AS max_id FROM sys_abac_policy) AS base
WHERE NOT EXISTS (SELECT 1 FROM sys_abac_policy p WHERE p.policy_code = seed.policy_code);
