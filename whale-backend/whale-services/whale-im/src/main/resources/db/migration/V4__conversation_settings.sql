-- ---------------------------------------------------------------------
-- 会话级设置与群资料（产品能力：置顶/免打扰/草稿、公告/头像/简介）
-- 成员维度设置落 im_conversation_member：同一会话不同用户互不影响
-- 群资料落 im_conversation：群主/管理员可编辑
-- ---------------------------------------------------------------------
ALTER TABLE im_conversation_member
    ADD COLUMN pinned TINYINT NOT NULL DEFAULT 0 COMMENT '是否置顶：1 置顶 / 0 普通',
    ADD COLUMN muted  TINYINT NOT NULL DEFAULT 0 COMMENT '是否免打扰：1 免打扰 / 0 普通',
    ADD COLUMN draft  TEXT    DEFAULT NULL       COMMENT '草稿文本（跨端同步）';

ALTER TABLE im_conversation
    ADD COLUMN announcement   VARCHAR(1000) DEFAULT NULL COMMENT '群公告（群主/管理员可编辑）',
    ADD COLUMN avatar_file_id VARCHAR(64)   DEFAULT NULL COMMENT '群头像文件ID（逻辑关联 whale-file）',
    ADD COLUMN description    VARCHAR(500)  DEFAULT NULL COMMENT '群简介';
