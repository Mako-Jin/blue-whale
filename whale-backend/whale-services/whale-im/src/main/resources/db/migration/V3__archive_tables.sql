-- ---------------------------------------------------------------------
-- 消息与智能体运行记录归档表（安全治理：热表按 create_time 分批搬迁）
-- 幂等：CREATE TABLE IF NOT EXISTS；结构用 LIKE 复制，避免与主表字段漂移
-- 数据搬迁由 ImArchiveJob 在运行时分批执行，本脚本只建表与补索引
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS im_message_archive LIKE im_message;
CREATE TABLE IF NOT EXISTS im_agent_run_archive LIKE im_agent_run;

-- 归档按 create_time 扫描；im_agent_run 基线没有该索引
ALTER TABLE im_agent_run ADD KEY idx_create_time (create_time);
