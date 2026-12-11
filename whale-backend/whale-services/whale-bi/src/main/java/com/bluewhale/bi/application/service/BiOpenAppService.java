package com.bluewhale.bi.application.service;

import com.bluewhale.bi.application.command.OpenAppSaveCommand;
import com.bluewhale.bi.application.command.OpenAppUpdateCommand;
import com.bluewhale.bi.application.view.OpenAppSecretView;
import com.bluewhale.bi.application.view.OpenAppView;
import com.bluewhale.common.core.result.PageResult;

/**
 * 开放 API 应用用例端口。
 *
 * @author BlueWhale
 */
public interface BiOpenAppService {

    /**
     * 分页查询开放应用。
     *
     * @param current 页码
     * @param size 每页条数
     * @param keyword 关键字（AppKey/应用名称）
     * @param status 状态过滤
     * @return 分页结果
     */
    PageResult<OpenAppView> page(int current, int size, String keyword, Integer status);

    /**
     * 应用详情。
     *
     * @param id 主键
     * @return 应用视图
     */
    OpenAppView detail(Long id);

    /**
     * 新建应用（AppSecret 明文仅在本响应返回一次）。
     *
     * @param command 新建命令
     * @return 应用与密钥
     */
    OpenAppSecretView create(OpenAppSaveCommand command);

    /**
     * 编辑应用（行版本乐观锁；不改 AppSecret）。
     *
     * @param id 主键
     * @param command 编辑命令
     * @return 更新后的应用
     */
    OpenAppView update(Long id, OpenAppUpdateCommand command);

    /**
     * 删除应用（逻辑删除）。
     *
     * @param id 主键
     */
    void delete(Long id);

    /**
     * 轮换 AppSecret（旧密钥立即失效，新密钥仅在本响应返回一次）。
     *
     * @param id 主键
     * @return 新密钥
     */
    OpenAppSecretView rotateSecret(Long id);
}
