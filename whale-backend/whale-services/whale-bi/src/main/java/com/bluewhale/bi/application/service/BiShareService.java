package com.bluewhale.bi.application.service;

import com.bluewhale.bi.application.command.ShareSaveCommand;
import com.bluewhale.bi.application.command.ShareUpdateCommand;
import com.bluewhale.bi.application.view.ShareLinkView;
import com.bluewhale.bi.application.view.ShareTicketView;
import com.bluewhale.bi.application.view.ShareView;
import com.bluewhale.common.core.result.PageResult;

/**
 * 分享 / 嵌入配置用例端口。
 *
 * @author BlueWhale
 */
public interface BiShareService {

    /**
     * 分页查询分享配置。
     *
     * @param current 页码
     * @param size 每页条数
     * @param keyword 关键字
     * @param status 状态过滤
     * @return 分页结果
     */
    PageResult<ShareView> page(int current, int size, String keyword, Integer status);

    /**
     * 分享配置详情。
     *
     * @param id 主键
     * @return 分享配置
     */
    ShareView detail(Long id);

    /**
     * 新建分享配置。
     *
     * @param command 新建命令
     * @return 新建的分享配置
     */
    ShareView create(ShareSaveCommand command);

    /**
     * 编辑分享配置（行版本乐观锁）。
     *
     * @param id 主键
     * @param command 编辑命令
     * @return 更新后的分享配置
     */
    ShareView update(Long id, ShareUpdateCommand command);

    /**
     * 撤销分享（置为停用；已签发票据最多再存活一个 TTL）。
     *
     * @param id 主键
     */
    void revoke(Long id);

    /**
     * 签发一次性嵌入票据（登录态通道）。
     *
     * @param shareCode 分享编码
     * @return 票据与嵌入地址
     */
    ShareTicketView issueTicket(String shareCode);

    /**
     * 生成匿名嵌入链接（ts + nonce + sign）。
     *
     * @param shareCode 分享编码
     * @return 匿名嵌入地址
     */
    ShareLinkView anonymousLink(String shareCode);
}
