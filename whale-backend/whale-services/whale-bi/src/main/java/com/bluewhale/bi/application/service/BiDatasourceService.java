package com.bluewhale.bi.application.service;

import com.bluewhale.bi.application.command.DatasourceSaveCommand;
import com.bluewhale.bi.application.command.DatasourceTestCommand;
import com.bluewhale.bi.application.view.ConnectionTestView;
import com.bluewhale.bi.application.view.DatasourceView;
import com.bluewhale.common.core.result.PageResult;

/**
 * BI 数据源用例：分页、详情、增删改、试连。
 *
 * <p>数据源是平台级配置：所有写操作与试连仅平台租户可用，非平台租户抛 403 语义错误码。</p>
 *
 * @author BlueWhale
 */
public interface BiDatasourceService {

    /**
     * 分页查询数据源。
     *
     * @param current 页码（从 1 开始）
     * @param size 每页条数
     * @param keyword 关键字（编码或名称，可空）
     * @param status 状态过滤（可空）
     * @return 分页结果
     */
    PageResult<DatasourceView> page(int current, int size, String keyword, Integer status);

    /**
     * 数据源详情。
     *
     * @param id 主键
     * @return 数据源视图（不含密码）
     */
    DatasourceView detail(Long id);

    /**
     * 新建数据源。
     *
     * @param command 保存命令（密码必填）
     * @return 新建的数据源视图
     */
    DatasourceView create(DatasourceSaveCommand command);

    /**
     * 编辑数据源。
     *
     * @param id 主键
     * @param command 保存命令（密码为空表示保留原密码）
     * @return 更新后的数据源视图
     */
    DatasourceView update(Long id, DatasourceSaveCommand command);

    /**
     * 删除数据源（仍被数据集引用时拒绝）。
     *
     * @param id 主键
     */
    void delete(Long id);

    /**
     * 测试已保存数据源的连接。
     *
     * @param id 主键
     * @return 连接测试结果
     */
    ConnectionTestView testConnection(Long id);

    /**
     * 测试未保存的数据源配置。
     *
     * @param command 试连命令（密码必填）
     * @return 连接测试结果
     */
    ConnectionTestView testConnection(DatasourceTestCommand command);

    /**
     * 统计当前租户可见的数据源数量。
     *
     * @return 数量
     */
    long count();
}
