-- =============================================================================
-- 文件        : V86__mall_manual_seeds.sql
-- 说明        : 收编商城（whale-mall）只存在于手工脚本（db/migration-5.94 ~ 5.100）的
--               29 个权限点、角色授权与 15 条管理端菜单进 Flyway
-- 背景        : 手工脚本不在 Flyway 迁移链里，私有化「先迁移后起服」不会执行它们：
--               1) 29 个 sys:mall:* 权限点中 18 个从未写入 sys_permission
--                  （V10 仅补 4 个活动/会员码，V69 仅补 7 个维护类码；其余 18 个只出现在
--                  V10 授权清单与 V77 资源绑定的字面量里）。资源绑定 sys_resource_permission
--                  按 perm_code 逻辑关联 sys_permission，空库实测 34 行绑定（17 个码）悬空 →
--                  资源驱动判权时绑定码不在权限全集，超管也拿不到 → 商城 17 个端点全员 403。
--               2) V10 的 mall_admin（LIKE 'sys:mall:%'）/ mall_operator（IN 清单）授权在
--                  V10 执行时多数 mall 码尚未入库（空库操作 0 行），之后入库也没有补授。
--               3) 15 条商城菜单（DIR 491 + 子菜单 492–505）从未入库，管理端无商城入口。
-- 口径        : 权限名称/路径/方法沿用手工脚本定义（与 V10 已入库的 4 条同源；当前接口真实
--               路径以资源清单 V77 为准）。菜单主键 = MD5('menu:' + path) /
--               MD5(tenant_id + ':menu:' + path) 前 15 位（V71 模式）；父目录按
--               (tenant_id, path='/mall', menu_type='DIR') 查得，不硬编码 491。
-- 幂等        : 权限执行期取号 MAX(id) + ROW_NUMBER()，按 perm_code 判重；
--               授权按 (role_id, permission_id) 与派生主键双守卫（V10 模式），覆盖所有租户
--               的同名角色（tenant_admin / mall_admin / mall_operator）；
--               菜单按 (tenant_id, path) 判重，平台租户 1 与存量业务租户各一份（V71 模式）。
-- 号段        : 不占固定号段：权限 id 执行期取号；菜单主键 MD5 派生；角色授权主键 MD5 派生。
-- =============================================================================

-- ---------------------------------------------------------------------
-- 1. 29 个商城权限点（判重键 = perm_code；已由 V10/V69 或手工脚本入库的自动跳过）
-- ---------------------------------------------------------------------
INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT base.max_id + seed.rn, 0, seed.perm_code, seed.perm_name, 'API', seed.path, seed.method,
       base.max_id + seed.rn, 1
FROM (
    SELECT raw.perm_code, raw.perm_name, raw.path, raw.method,
           ROW_NUMBER() OVER (ORDER BY raw.perm_code) AS rn
    FROM (
        SELECT 'sys:mall:activity:list' AS perm_code, '商城活动列表' AS perm_name, '/mall/activity/page,/mall/activity/*' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:mall:activity:manage' AS perm_code, '商城活动维护' AS perm_name, '/mall/activity,/mall/activity/*/status' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:mall:aftersale:apply' AS perm_code, '商城售后申请' AS perm_name, '/mall/after-sale/**' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:mall:aftersale:audit' AS perm_code, '商城售后审核' AS perm_name, '/mall/after-sale/*/approve' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:mall:aftersale:list' AS perm_code, '商城售后列表' AS perm_name, '/mall/after-sale/admin/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:mall:browse' AS perm_code, '商城浏览与门面信息' AS perm_name, '/mall/meta' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:mall:cart:manage' AS perm_code, '购物车与下单（买家自助）' AS perm_name, '/mall/cart,/mall/cart/item,/mall/cart/item/{id},/mall/cart/select,/mall/order,/mall/order/preview' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:mall:category:list' AS perm_code, '查看商城类目' AS perm_name, '/mall/category/tree' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:mall:category:manage' AS perm_code, '维护商城类目' AS perm_name, '/mall/category,/mall/category/{id}' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:mall:channel:list' AS perm_code, '查看商城渠道' AS perm_name, '/mall/channel/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:mall:channel:manage' AS perm_code, '维护商城渠道' AS perm_name, '/mall/channel,/mall/channel/{id},/mall/channel/{id}/status' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:mall:coupon:claim' AS perm_code, '商城领券与我的券' AS perm_name, '/mall/coupon/mine' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:mall:coupon:list' AS perm_code, '商城优惠券列表' AS perm_name, '/mall/coupon/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:mall:coupon:manage' AS perm_code, '商城优惠券维护' AS perm_name, '/mall/coupon' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:mall:freight:list' AS perm_code, '商城运费模板列表' AS perm_name, '/mall/freight-template/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:mall:freight:manage' AS perm_code, '商城运费模板维护' AS perm_name, '/mall/freight-template' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:mall:member:list' AS perm_code, '商城会员列表' AS perm_name, '/mall/member/page,/mall/member/*' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:mall:member:manage' AS perm_code, '商城会员维护' AS perm_name, '/mall/member,/mall/member/*' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:mall:order:cancel' AS perm_code, '取消订单' AS perm_name, '/mall/order/{id}/cancel' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:mall:order:list' AS perm_code, '查看订单' AS perm_name, '/mall/order/my,/mall/order/page,/mall/order/{id},/mall/order/{id}/complete' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:mall:order:manage' AS perm_code, '订单发货' AS perm_name, '/mall/order/{id}/ship' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:mall:order:refund' AS perm_code, '商城订单整单退款' AS perm_name, '/mall/order/*/refund' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:mall:product:list' AS perm_code, '查看商城商品' AS perm_name, '/mall/product/page,/mall/product/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:mall:product:manage' AS perm_code, '维护商城商品与价目' AS perm_name, '/mall/product,/mall/product/{id}' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:mall:product:publish' AS perm_code, '商品上下架' AS perm_name, '/mall/product/{id}/status' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:mall:shipment:list' AS perm_code, '商城发货单列表' AS perm_name, '/mall/shipment/page,/mall/shipment/*' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:mall:shipment:manage' AS perm_code, '商城发货单维护' AS perm_name, '/mall/shipment,/mall/shipment/*/delivered,/mall/shipment/*/cancel' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:mall:stock:list' AS perm_code, '查看商城库存' AS perm_name, '/mall/stock/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:mall:stock:manage' AS perm_code, '调整商城库存' AS perm_name, '/mall/stock/{skuId}' AS path, 'PUT' AS method
    ) AS raw
) AS seed
CROSS JOIN (SELECT COALESCE(MAX(id), 0) AS max_id FROM sys_permission) AS base
WHERE NOT EXISTS (SELECT 1 FROM sys_permission p WHERE p.perm_code = seed.perm_code);

-- ---------------------------------------------------------------------
-- 2. 角色授权（所有租户的同名角色；按 (role_id, permission_id) 幂等）
--    2.1 tenant_admin = 全部 29 个商城权限点
--    2.2 mall_admin   = 全部 sys:mall:*
--    2.3 mall_operator = 运营子集（不含 category/channel/coupon/freight/member 的 manage
--        以及 product:manage / activity:manage —— 与 V10 口径一致）
-- ---------------------------------------------------------------------
INSERT INTO sys_role_permission (id, role_id, permission_id)
SELECT src.id, src.role_id, src.permission_id
FROM (
    SELECT CAST(CONV(SUBSTR(MD5(CONCAT(r.id, ':', p.id)), 1, 15), 16, 10) AS UNSIGNED) AS id,
           r.id AS role_id, p.id AS permission_id
    FROM sys_permission p
    JOIN sys_role r ON r.deleted = 0 AND r.status = 1 AND r.role_code = 'tenant_admin'
    WHERE p.deleted = 0 AND p.status = 1 AND p.perm_code LIKE 'sys:mall:%'
) src
WHERE NOT EXISTS (
    SELECT 1 FROM sys_role_permission tgt
    WHERE tgt.id = src.id OR (tgt.role_id = src.role_id AND tgt.permission_id = src.permission_id)
);

INSERT INTO sys_role_permission (id, role_id, permission_id)
SELECT src.id, src.role_id, src.permission_id
FROM (
    SELECT CAST(CONV(SUBSTR(MD5(CONCAT(r.id, ':', p.id)), 1, 15), 16, 10) AS UNSIGNED) AS id,
           r.id AS role_id, p.id AS permission_id
    FROM sys_permission p
    JOIN sys_role r ON r.deleted = 0 AND r.status = 1 AND r.role_code = 'mall_admin'
    WHERE p.deleted = 0 AND p.status = 1 AND p.perm_code LIKE 'sys:mall:%'
) src
WHERE NOT EXISTS (
    SELECT 1 FROM sys_role_permission tgt
    WHERE tgt.id = src.id OR (tgt.role_id = src.role_id AND tgt.permission_id = src.permission_id)
);

INSERT INTO sys_role_permission (id, role_id, permission_id)
SELECT src.id, src.role_id, src.permission_id
FROM (
    SELECT CAST(CONV(SUBSTR(MD5(CONCAT(r.id, ':', p.id)), 1, 15), 16, 10) AS UNSIGNED) AS id,
           r.id AS role_id, p.id AS permission_id
    FROM sys_permission p
    JOIN sys_role r ON r.deleted = 0 AND r.status = 1 AND r.role_code = 'mall_operator'
    WHERE p.deleted = 0 AND p.status = 1 AND p.perm_code IN (
        'sys:mall:browse',
        'sys:mall:category:list',
        'sys:mall:product:list',
        'sys:mall:product:publish',
        'sys:mall:stock:list',
        'sys:mall:stock:manage',
        'sys:mall:channel:list',
        'sys:mall:order:list',
        'sys:mall:order:manage',
        'sys:mall:order:cancel',
        'sys:mall:order:refund',
        'sys:mall:aftersale:list',
        'sys:mall:aftersale:audit',
        'sys:mall:coupon:list',
        'sys:mall:coupon:claim',
        'sys:mall:freight:list',
        'sys:mall:shipment:list',
        'sys:mall:shipment:manage',
        'sys:mall:activity:list',
        'sys:mall:member:list'
    )
) src
WHERE NOT EXISTS (
    SELECT 1 FROM sys_role_permission tgt
    WHERE tgt.id = src.id OR (tgt.role_id = src.role_id AND tgt.permission_id = src.permission_id)
);

-- ---------------------------------------------------------------------
-- 3. 管理端菜单：DIR「商城」+ 14 条子菜单（平台租户 1 与存量业务租户各一份）
--    3.1 先插目录（子菜单需查到其主键作 parent_id，必须独立语句先落库）
-- ---------------------------------------------------------------------
INSERT INTO sys_menu (id, tenant_id, parent_id, name, path, component, icon, sort,
                      menu_type, permission_code, visible, status)
SELECT CAST(CONV(SUBSTR(MD5(CONCAT(tt.id, ':menu:/mall')), 1, 15), 16, 10) AS UNSIGNED),
       tt.id, 0, '商城', '/mall', NULL, 'shop', 491, 'DIR', NULL, 1, 1
FROM (
    SELECT CAST(1 AS UNSIGNED) AS id
    UNION ALL
    SELECT t.id FROM sys_tenant t
    WHERE t.id <> 1 AND t.tenant_type = 'TENANT' AND t.deleted = 0 AND t.status = 1
) tt
WHERE NOT EXISTS (
    SELECT 1 FROM sys_menu x
    WHERE x.tenant_id = tt.id AND x.path = '/mall' AND x.menu_type = 'DIR' AND x.deleted = 0
);

-- 3.2 子菜单（父目录按 (tenant_id, path='/mall', menu_type='DIR') 查得；按 (tenant_id, path) 判重）
INSERT INTO sys_menu (id, tenant_id, parent_id, name, path, component, icon, sort,
                      menu_type, permission_code, visible, status)
SELECT CAST(CONV(SUBSTR(MD5(CONCAT(tt.id, ':menu:', s.path)), 1, 15), 16, 10) AS UNSIGNED),
       tt.id, d.id, s.name, s.path, s.component, s.icon, s.sort, 'MENU', s.perm, s.visible, 1
FROM (
        SELECT '商品管理' AS name, '/mall/product' AS path, 'mall/product/index' AS component, 'shopping' AS icon, 1 AS sort, 'sys:mall:product:list' AS perm, 1 AS visible
        UNION ALL
        SELECT '类目管理' AS name, '/mall/category' AS path, 'mall/category/index' AS component, 'apartment' AS icon, 2 AS sort, 'sys:mall:category:list' AS perm, 1 AS visible
        UNION ALL
        SELECT '库存管理' AS name, '/mall/stock' AS path, 'mall/stock/index' AS component, 'database' AS icon, 3 AS sort, 'sys:mall:stock:list' AS perm, 1 AS visible
        UNION ALL
        SELECT '渠道管理' AS name, '/mall/channel' AS path, 'mall/channel/index' AS component, 'branch' AS icon, 4 AS sort, 'sys:mall:channel:list' AS perm, 1 AS visible
        UNION ALL
        SELECT '订单管理' AS name, '/mall/order' AS path, 'mall/order/index' AS component, 'profile' AS icon, 5 AS sort, 'sys:mall:order:list' AS perm, 1 AS visible
        UNION ALL
        SELECT '购物车' AS name, '/mall/cart' AS path, 'mall/cart/index' AS component, 'cart' AS icon, 6 AS sort, 'sys:mall:cart:manage' AS perm, 1 AS visible
        UNION ALL
        SELECT '商品详情' AS name, '/mall/product/:id' AS path, 'mall/product/detail' AS component, 'profile' AS icon, 7 AS sort, 'sys:mall:product:list' AS perm, 0 AS visible
        UNION ALL
        SELECT '售后单' AS name, '/mall/aftersale' AS path, 'mall/aftersale/index' AS component, 'profile' AS icon, 7 AS sort, 'sys:mall:aftersale:apply' AS perm, 1 AS visible
        UNION ALL
        SELECT '订单详情' AS name, '/mall/order/:id' AS path, 'mall/order/detail' AS component, 'profile' AS icon, 8 AS sort, 'sys:mall:order:list' AS perm, 0 AS visible
        UNION ALL
        SELECT '优惠券' AS name, '/mall/coupon' AS path, 'mall/coupon/index' AS component, 'shopping' AS icon, 8 AS sort, 'sys:mall:coupon:claim' AS perm, 1 AS visible
        UNION ALL
        SELECT '运费模板' AS name, '/mall/freight' AS path, 'mall/freight/index' AS component, 'branch' AS icon, 9 AS sort, 'sys:mall:freight:list' AS perm, 1 AS visible
        UNION ALL
        SELECT '发货管理' AS name, '/mall/shipment' AS path, 'mall/shipment/index' AS component, 'profile' AS icon, 10 AS sort, 'sys:mall:shipment:list' AS perm, 1 AS visible
        UNION ALL
        SELECT '活动管理' AS name, '/mall/activity' AS path, 'mall/activity/index' AS component, 'thunderbolt' AS icon, 11 AS sort, 'sys:mall:activity:list' AS perm, 1 AS visible
        UNION ALL
        SELECT '会员管理' AS name, '/mall/member' AS path, 'mall/member/index' AS component, 'team' AS icon, 12 AS sort, 'sys:mall:member:list' AS perm, 1 AS visible
) s
JOIN (
    SELECT CAST(1 AS UNSIGNED) AS id
    UNION ALL
    SELECT t.id FROM sys_tenant t
    WHERE t.id <> 1 AND t.tenant_type = 'TENANT' AND t.deleted = 0 AND t.status = 1
) tt ON 1 = 1
JOIN sys_menu d ON d.tenant_id = tt.id AND d.path = '/mall' AND d.menu_type = 'DIR' AND d.deleted = 0
WHERE NOT EXISTS (
    SELECT 1 FROM sys_menu x WHERE x.tenant_id = tt.id AND x.path = s.path AND x.deleted = 0
);
