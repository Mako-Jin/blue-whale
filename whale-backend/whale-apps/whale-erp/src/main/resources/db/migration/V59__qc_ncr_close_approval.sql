-- =====================================================================
-- BlueWhale ERP - V59 M5 质量增强：不合格品关闭审批
-- =====================================================================
-- 适用库   : bluewhale_erp（MySQL 8.0+，utf8mb4）
-- 设计稿   : docs/plans/2026-11-03-wave5.78-erp-panorama.md §15.22
-- 规则     : 1) 仅追加列，不改动既有列语义；
--            2) 审批状态默认 NONE，兼容历史已关闭单据；
--            3) 关闭仍保留原 close_date / remark 语义。
-- =====================================================================

ALTER TABLE erp_qc_ncr
    ADD COLUMN close_request_by VARCHAR(64) DEFAULT NULL COMMENT '关闭申请人',
    ADD COLUMN close_request_time DATETIME DEFAULT NULL COMMENT '关闭申请时间',
    ADD COLUMN close_approval_status VARCHAR(16) NOT NULL DEFAULT 'NONE' COMMENT '关闭审批状态：NONE / PENDING / APPROVED / REJECTED',
    ADD COLUMN close_approval_by VARCHAR(64) DEFAULT NULL COMMENT '关闭审批人',
    ADD COLUMN close_approval_remark VARCHAR(255) DEFAULT NULL COMMENT '关闭审批意见',
    ADD COLUMN close_approval_time DATETIME DEFAULT NULL COMMENT '关闭审批时间';

-- =====================================================================
-- 完成。校验建议：
--   SHOW FULL COLUMNS FROM erp_qc_ncr LIKE 'close_%';
-- =====================================================================
