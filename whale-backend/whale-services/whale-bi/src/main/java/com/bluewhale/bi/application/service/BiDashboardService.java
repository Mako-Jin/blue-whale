package com.bluewhale.bi.application.service;

import com.bluewhale.bi.application.command.DashboardCopyCommand;
import com.bluewhale.bi.application.command.DashboardLayoutCommand;
import com.bluewhale.bi.application.command.DashboardPublishCommand;
import com.bluewhale.bi.application.command.DashboardRollbackCommand;
import com.bluewhale.bi.application.command.DashboardSaveCommand;
import com.bluewhale.bi.application.command.DashboardUpdateCommand;
import com.bluewhale.bi.application.support.QueryTrace;
import com.bluewhale.bi.application.view.DashboardDataView;
import com.bluewhale.bi.application.view.DashboardVersionView;
import com.bluewhale.bi.application.view.DashboardView;
import com.bluewhale.bi.application.view.PublishedDashboardView;
import com.bluewhale.common.core.result.PageResult;
import com.fasterxml.jackson.databind.JsonNode;

import java.util.List;

/**
 * BI 大屏用例端口。
 *
 * @author BlueWhale
 */
public interface BiDashboardService {

    /**
     * 分页查询大屏。
     *
     * @param current 页码
     * @param size 每页条数
     * @param keyword 关键字（编码或名称）
     * @param status 状态过滤（1 已发布 / 0 草稿，可空）
     * @param folderId 目录过滤（可空）
     * @return 分页结果
     */
    PageResult<DashboardView> page(int current, int size, String keyword, Integer status, Long folderId);

    /**
     * 大屏详情（含最新发布版本号）。
     *
     * @param id 主键
     * @return 大屏视图
     */
    DashboardView detail(Long id);

    /**
     * 新建大屏（草稿）。
     *
     * @param command 新建命令
     * @return 新建的大屏
     */
    DashboardView create(DashboardSaveCommand command);

    /**
     * 更新大屏元信息（乐观锁）。
     *
     * @param id 主键
     * @param command 更新命令
     * @return 更新后的大屏
     */
    DashboardView update(Long id, DashboardUpdateCommand command);

    /**
     * 保存布局（乐观锁；编辑器唯一写入口）。
     *
     * @param id 主键
     * @param command 布局命令
     * @return 更新后的大屏
     */
    DashboardView saveLayout(Long id, DashboardLayoutCommand command);

    /**
     * 删除大屏（逻辑删除）。
     *
     * @param id 主键
     */
    void delete(Long id);

    /**
     * 发布：校验引用并生成不可变快照版本。
     *
     * @param id 主键
     * @param command 发布命令
     * @return 新版本
     */
    DashboardVersionView publish(Long id, DashboardPublishCommand command);

    /**
     * 发布版本列表（版本号倒序）。
     *
     * @param id 主键
     * @return 版本列表
     */
    List<DashboardVersionView> versions(Long id);

    /**
     * 回滚：复制旧快照新建版本，并恢复草稿布局。
     *
     * @param id 主键
     * @param command 回滚命令
     * @return 新版本
     */
    DashboardVersionView rollback(Long id, DashboardRollbackCommand command);

    /**
     * 复制大屏（只复制草稿布局，不复制发布版本）。
     *
     * @param id 源大屏主键
     * @param command 复制命令
     * @return 新大屏
     */
    DashboardView copy(Long id, DashboardCopyCommand command);

    /**
     * 查看已发布快照（默认最新版本）。
     *
     * @param code 大屏编码
     * @param versionNo 版本号（可空）
     * @return 已发布大屏视图
     */
    PublishedDashboardView published(String code, Integer versionNo);

    /**
     * 渲染已发布快照的组件数据（默认最新版本）。
     *
     * @param code 大屏编码
     * @param versionNo 版本号（可空）
     * @return 组件数据
     */
    DashboardDataView publishedData(String code, Integer versionNo);

    /**
     * 以指定租户渲染已发布快照（嵌入 / 开放通道无登录态，租户来自票据或分享配置）。
     *
     * @param code 大屏编码
     * @param versionNo 版本号（可空）
     * @param tenantId 票据/分享绑定的租户
     * @return 组件数据
     */
    DashboardDataView publishedDataForTenant(String code, Integer versionNo, long tenantId);

    /**
     * 以指定租户与链路追踪渲染已发布快照（嵌入 / 开放通道写查询审计用）。
     *
     * @param code 大屏编码
     * @param versionNo 版本号（可空）
     * @param tenantId 票据/分享绑定的租户
     * @param trace 链路追踪（渠道 / 分享编码 / 匿名 / IP / UA）
     * @return 组件数据
     */
    DashboardDataView publishedDataForTenant(String code, Integer versionNo, long tenantId, QueryTrace trace);

    /**
     * 以指定租户读取已发布快照原始 JSON（开放 API 输出 spec 时脱敏 SQL 用）。
     *
     * @param code 大屏编码
     * @param versionNo 版本号（可空）
     * @param tenantId 应用绑定的租户
     * @return 快照根节点
     */
    JsonNode publishedSnapshotForTenant(String code, Integer versionNo, long tenantId);
}
