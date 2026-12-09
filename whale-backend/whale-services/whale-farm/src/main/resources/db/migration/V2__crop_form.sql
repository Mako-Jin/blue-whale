-- =====================================================================
-- 作物形态参数（参数化 3D）
-- =====================================================================
-- 管理员在作物目录里维护植株形态，前端按参数程序化生成几何并实例化：
-- 高度 / 茎粗 / 叶数 / 叶宽 / 叶长 / 果实直径。果实直径为 0 表示无果实。
-- 默认值与前端 farm-crops.ts 的兜底一致，老数据升级后立即可渲染。
-- =====================================================================

ALTER TABLE fm_crop
    ADD COLUMN plant_height DECIMAL(4,2) NOT NULL DEFAULT 0.55 COMMENT '植株高度（米）' AFTER ripe_color,
    ADD COLUMN stem_width   DECIMAL(4,2) NOT NULL DEFAULT 0.07 COMMENT '茎粗（米）' AFTER plant_height,
    ADD COLUMN leaf_count   TINYINT      NOT NULL DEFAULT 3    COMMENT '叶片数量' AFTER stem_width,
    ADD COLUMN leaf_width   DECIMAL(4,2) NOT NULL DEFAULT 0.16 COMMENT '叶宽（米）' AFTER leaf_count,
    ADD COLUMN leaf_length  DECIMAL(4,2) NOT NULL DEFAULT 0.38 COMMENT '叶长（米）' AFTER leaf_width,
    ADD COLUMN fruit_size   DECIMAL(4,2) NOT NULL DEFAULT 0.00 COMMENT '果实直径（米，0=无果实）' AFTER leaf_length;

-- 四种种子作物的形态：青菜矮小、西瓜匍匐带果、稻谷高秆、萝卜叶茂根藏
UPDATE fm_crop SET plant_height = 0.45, stem_width = 0.05, leaf_count = 4,
                   leaf_width = 0.14, leaf_length = 0.32, fruit_size = 0.00
 WHERE crop_code = 'qingcai';
UPDATE fm_crop SET plant_height = 0.35, stem_width = 0.08, leaf_count = 5,
                   leaf_width = 0.28, leaf_length = 0.55, fruit_size = 0.55
 WHERE crop_code = 'xigua';
UPDATE fm_crop SET plant_height = 0.95, stem_width = 0.05, leaf_count = 6,
                   leaf_width = 0.10, leaf_length = 0.62, fruit_size = 0.00
 WHERE crop_code = 'daogu';
UPDATE fm_crop SET plant_height = 0.55, stem_width = 0.06, leaf_count = 5,
                   leaf_width = 0.16, leaf_length = 0.42, fruit_size = 0.00
 WHERE crop_code = 'luobo';
