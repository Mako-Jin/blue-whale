-- ---------------------------------------------------------------------
-- V10 模板语言维度（I18N-02 P3）
--
-- 背景：通知模板此前只存中文一份，异步链路没有请求上下文，英文接收人只能收到中文。
-- 本脚本给模板加语言维度、给记录与投递加「用了哪种语言」的落点：
--   1. msg_template.locale：同编码按语言各存一份，唯一键从
--      (tenant_id, template_code) 放宽为 (tenant_id, template_code, locale)；
--      存量行一律默认 zh-CN，行为不变。
--   2. msg_record.locale：记录层（标题/正文）按哪种语言渲染——站内信读的就是这两个字段。
--   3. msg_delivery.locale：本次投递用的语言，重试与补偿据此重渲染，不再回查 auth。
--
-- 发送侧口径：请求显式 locale > 用户 ui.locale > 平台默认 zh-CN；
-- 目标语言缺译文回落 zh-CN，业务租户缺模板回落平台租户。
-- ---------------------------------------------------------------------
ALTER TABLE msg_template ADD COLUMN locale VARCHAR(16) NOT NULL DEFAULT 'zh-CN'
    COMMENT '模板语言：zh-CN / en-US' AFTER template_name;

ALTER TABLE msg_template DROP INDEX uk_tenant_template_code;

ALTER TABLE msg_template ADD UNIQUE KEY uk_tenant_template_code_locale (tenant_id, template_code, locale);

ALTER TABLE msg_template ADD KEY idx_tenant_code_locale_status (tenant_id, template_code, locale, status);

ALTER TABLE msg_record ADD COLUMN locale VARCHAR(16) DEFAULT NULL
    COMMENT '记录层展示语言：zh-CN / en-US' AFTER content;

ALTER TABLE msg_delivery ADD COLUMN locale VARCHAR(16) DEFAULT NULL
    COMMENT '本次投递使用的语言：zh-CN / en-US' AFTER recipient;

-- 内置示例模板补英文版（平台租户共享）：没有英文版时发送侧回落中文，补上才有可验证的成对模板
INSERT IGNORE INTO msg_template (id, tenant_id, template_code, template_name, locale,
                                 title_template, content_template, status, remark)
SELECT 900000000000000002, 1, 'SYSTEM_NOTICE', 'System notice', 'en-US',
       'System notice', '${content}', 1,
       '内置示例模板英文版：标题固定，正文取请求 content 或 payload.content'
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM msg_template
                  WHERE id = 900000000000000002
                     OR (tenant_id = 1 AND template_code = 'SYSTEM_NOTICE' AND locale = 'en-US'));
