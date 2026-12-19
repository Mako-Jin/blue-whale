-- =============================================================================
-- 文件        : V87__retire_mall_order_manage_permission.sql
-- 说明        : 退役死权限码 sys:mall:order:manage（旧「订单发货」）并清理其角色授权
-- 背景        : V86 从手工脚本（migration-5.94-mall.sql 等）原样收编 29 个商城权限点，
--               其中 sys:mall:order:manage 的旧语义是 /mall/order/{id}/ship 下单发货。
--               发货能力已收口到独立发货单模块（MallShipmentController）：
--               POST /mall/v1/shipment 在 V77 资源清单绑定 sys:mall:shipment:manage；
--               全仓不存在 /mall/order/{id}/ship 接口，MallPermissions.ORDER_MANAGE
--               常量也从未被任何 Java 代码引用。空库实测：1029 个权限码中唯一
--               「零资源绑定 + 零代码引用」的 API 码（其余 4 个未绑定码为
--               sys:agent:runtime:read / sys:ai:ops:form / sys:archive:secret:read
--               三个程序内数据级判权码与 sys:world:browse 前端菜单码，均仍在使用）。
--               管理端前端原先用该码控制「全部订单 / 去发货 / 发货」入口，已改判
--               sys:mall:shipment:manage（tenant_admin / mall_admin / mall_operator
--               两码同时持有，可见性不变，且与后端真实校验一致）。
-- 口径        : 物理删除 sys_role_permission 授权与 sys_permission 单行（与 V36 同例，
--               已在 FlywayMigrationScriptTest.ALLOWED_DELETE_SCRIPTS 登记理由）；
--               两条 DELETE 均带 WHERE 谓词锁定该权限码，不误伤其他权限。
--               菜单无引用该码的 permission_code，无需额外清理。
-- 幂等        : 谓词删除，重复执行零行；V86 保留原种子（历史迁移不可变），
--               空库执行 V1→V87 后最终状态不含该权限码。
-- =============================================================================

DELETE FROM sys_role_permission
WHERE permission_id IN (
    SELECT id FROM sys_permission WHERE perm_code = 'sys:mall:order:manage'
);

DELETE FROM sys_permission
WHERE perm_code = 'sys:mall:order:manage';
