package com.bluewhale.auth.application.service;

import com.bluewhale.auth.application.model.command.ChangeResourceAccessModeCommand;
import com.bluewhale.auth.application.model.command.ChangeResourceVisibilityCommand;
import com.bluewhale.auth.application.model.command.ResourceReportCommand;
import com.bluewhale.auth.application.model.command.UpdateApiDocSettingCommand;
import com.bluewhale.auth.application.model.command.WhitelistResourceCommand;
import com.bluewhale.auth.application.model.query.ResourcePageQuery;
import com.bluewhale.auth.application.model.vo.ApiDocSettingVO;
import com.bluewhale.auth.application.model.vo.ResourceDiffVO;
import com.bluewhale.auth.application.model.vo.ResourceReportVO;
import com.bluewhale.auth.application.model.vo.ResourceSnapshotVO;
import com.bluewhale.auth.application.model.vo.ResourceStatsVO;
import com.bluewhale.auth.application.model.vo.ResourceVO;
import com.bluewhale.common.core.result.PageResult;

import java.util.List;

/**
 * 接口/数据资源注册与治理应用服务：资源管理、白名单关联、文档两态设置、启动上报与运行期快照。
 *
 * @author BlueWhale
 */
public interface ResourceAppService {

    /**
     * 分页查询资源（管理端；{@code docView=true} 时按接口文档两态模式过滤）
     *
     * @param query 分页查询条件
     * @return 资源分页结果
     */
    PageResult<ResourceVO> page(ResourcePageQuery query);

    /**
     * 查询资源详情（含绑定权限码）
     *
     * @param id 资源主键
     * @return 资源视图对象
     */
    ResourceVO detail(Long id);

    /**
     * 替换资源绑定的权限码集合（非空即置为受管控 PERMISSION）
     *
     * @param id 资源主键
     * @param permCodes 权限码集合（可空表示清空）
     * @return 更新后的资源视图对象
     */
    ResourceVO replacePermissions(Long id, List<String> permCodes);

    /**
     * 变更资源治理状态（INTERNAL / PERMISSION / UNGOVERNED；WHITELIST 走白名单接口）
     *
     * @param id 资源主键
     * @param command 目标治理状态
     * @return 更新后的资源视图对象
     */
    ResourceVO changeAccessMode(Long id, ChangeResourceAccessModeCommand command);

    /**
     * 把资源加入网关白名单并置治理状态为 WHITELIST
     *
     * @param id 资源主键
     * @param command 放行原因（必填）
     * @return 更新后的资源视图对象
     */
    ResourceVO whitelist(Long id, WhitelistResourceCommand command);

    /**
     * 变更资源对外可见级别（INTERNAL 仅内部联调 / EXTERNAL 对外可调用）
     *
     * @param id 资源主键
     * @param command 目标可见级别
     * @return 更新后的资源视图对象
     */
    ResourceVO changeVisibility(Long id, ChangeResourceVisibilityCommand command);

    /**
     * 服务启动上报：按资源键幂等 upsert（只刷新元数据与最近可见，不删行、不改治理状态）
     *
     * @param command 上报命令
     * @return 上报结果
     */
    ResourceReportVO report(ResourceReportCommand command);

    /**
     * 查询某服务运行期判权资源快照
     *
     * @param serviceName 服务名
     * @return 快照项列表
     */
    List<ResourceSnapshotVO> snapshot(String serviceName);

    /**
     * 查询接口文档两态设置（含按部署环境解析后的生效模式）
     *
     * @return 文档设置视图对象
     */
    ApiDocSettingVO getDocSetting();

    /**
     * 更新接口文档两态设置
     *
     * @param command 文档模式
     * @return 更新后的文档设置视图对象
     */
    ApiDocSettingVO updateDocSetting(UpdateApiDocSettingCommand command);

    /**
     * 查询资源治理统计
     *
     * @return 统计视图对象
     */
    ResourceStatsVO stats();

    /**
     * 查询资源差异统计（总数 / 未治理 / 未上报）
     *
     * @return 差异统计视图对象
     */
    ResourceDiffVO diff();
}
