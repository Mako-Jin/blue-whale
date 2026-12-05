package com.bluewhale.auth.application.service;

import com.bluewhale.auth.application.model.command.RegisterCommand;
import com.bluewhale.auth.application.model.result.RegisterResult;
import com.bluewhale.auth.application.model.result.RegistrationPolicyResult;

/**
 * 自助注册应用服务：登录前可访问的租户注册策略查询与账号创建。
 *
 * <p>与管理员创建用户的差异：不授予任何角色（最小权限），租户由请求中的
 * {@code tenantCode} 解析，注册入口需显式设置并恢复租户上下文。</p>
 *
 * @author BlueWhale
 */
public interface RegistrationAppService {

    /**
     * 查询指定租户的注册策略（租户不存在/停用/过期时按登录同口径拒绝）
     *
     * @param tenantCode 租户编码，空表示默认租户
     * @return 注册策略
     */
    RegistrationPolicyResult policy(String tenantCode);

    /**
     * 自助注册账号
     *
     * @param command 注册命令
     * @return 注册结果
     */
    RegisterResult register(RegisterCommand command);
}
