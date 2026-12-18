package com.bluewhale.auth.application.service;

import com.bluewhale.auth.application.model.command.SaveAbacPolicyCommand;
import com.bluewhale.auth.application.model.query.AbacPolicyPageQuery;
import com.bluewhale.auth.application.model.vo.AbacPolicySnapshotVO;
import com.bluewhale.auth.application.model.vo.AbacPolicyVO;
import com.bluewhale.common.core.result.PageResult;

import java.util.List;

/**
 * 数据策略应用服务（ABAC-M1）：策略 CRUD 与按服务的运行期策略快照下发。
 *
 * @author BlueWhale
 */
public interface AbacPolicyAppService {

    /**
     * 新建策略
     *
     * @param command 保存命令
     * @return 视图对象
     */
    AbacPolicyVO create(SaveAbacPolicyCommand command);

    /**
     * 更新策略（策略编码不可变）
     *
     * @param id 主键
     * @param command 保存命令
     * @return 视图对象
     */
    AbacPolicyVO update(Long id, SaveAbacPolicyCommand command);

    /**
     * 删除策略（逻辑删除）
     *
     * @param id 主键
     */
    void delete(Long id);

    /**
     * 查询策略详情
     *
     * @param id 主键
     * @return 视图对象
     */
    AbacPolicyVO get(Long id);

    /**
     * 分页查询策略
     *
     * @param query 分页查询
     * @return 分页结果
     */
    PageResult<AbacPolicyVO> page(AbacPolicyPageQuery query);

    /**
     * 查询某服务生效的数据策略快照（启用策略中模式命中本服务已登记数据资源的条目）
     *
     * @param serviceName 服务名（spring.application.name）
     * @return 策略快照列表
     */
    List<AbacPolicySnapshotVO> snapshot(String serviceName);
}
