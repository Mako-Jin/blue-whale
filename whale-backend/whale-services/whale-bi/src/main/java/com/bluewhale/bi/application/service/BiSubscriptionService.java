package com.bluewhale.bi.application.service;

import com.bluewhale.bi.application.command.SubscriptionSaveCommand;
import com.bluewhale.bi.application.view.SubscriptionView;
import com.bluewhale.common.core.result.PageResult;

/**
 * BI 订阅用例端口。
 *
 * @author BlueWhale
 */
public interface BiSubscriptionService {

    /**
     * 分页查询订阅。
     *
     * @param current 页码
     * @param size 每页条数
     * @param status 状态过滤（可空）
     * @return 分页结果
     */
    PageResult<SubscriptionView> page(int current, int size, Integer status);

    /**
     * 订阅详情。
     *
     * @param id 主键
     * @return 订阅视图
     */
    SubscriptionView detail(Long id);

    /**
     * 新建订阅。
     *
     * @param command 保存命令
     * @return 新建的订阅
     */
    SubscriptionView create(SubscriptionSaveCommand command);

    /**
     * 编辑订阅。
     *
     * @param id 主键
     * @param command 保存命令
     * @return 更新后的订阅
     */
    SubscriptionView update(Long id, SubscriptionSaveCommand command);

    /**
     * 删除订阅（逻辑删除，运行留痕随之失效）。
     *
     * @param id 主键
     */
    void delete(Long id);

    /**
     * 立即推送一次（手动验证配置是否可用）。
     *
     * @param id 主键
     * @return 推送后的订阅
     */
    SubscriptionView sendNow(Long id);

    /**
     * 调度触发一次推送（调用方已绑定租户）。
     *
     * @param id 主键
     */
    void sendForSchedule(Long id);
}
