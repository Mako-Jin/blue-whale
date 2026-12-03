-- MES 数据范围：车间是组织部门在 MES 的唯一映射点
--
-- 部门树（auth）与 MES 的「车间 / 产线 / 班组」不是同构模型：产线与班组都挂在车间下，
-- 工作中心同时挂车间与产线，工位挂产线。若在每个层级都加部门字段，同一份组织调整要维护
-- 四处且必然漂移。因此只给车间加归属部门，其余层级经 workshop_id 派生。
--
-- 为空的语义：车间尚未归属部门。此类车间只对全量范围（tenant_admin / mes_manager / auth ALL）
-- 可见，不猜测归属——数据权限宁紧勿松。运维需在「主数据 - 车间」补归属部门。
ALTER TABLE mes_md_workshop
    ADD COLUMN dept_id BIGINT NULL COMMENT '归属部门 ID（auth 部门树）；为空表示未归属，仅全量范围可见';

CREATE INDEX idx_mes_md_workshop_dept ON mes_md_workshop (tenant_id, dept_id);
