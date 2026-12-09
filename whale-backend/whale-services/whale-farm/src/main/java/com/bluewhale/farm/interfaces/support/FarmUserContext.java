package com.bluewhale.farm.interfaces.support;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.exception.ErrorCode;
import com.bluewhale.common.web.WebHeaders;
import jakarta.servlet.http.HttpServletRequest;

/**
 * 从网关注入的身份头解析农庄访问者。
 *
 * <p>身份与权限判定结果只信任网关：服务自身不解析 JWT、不查询 auth 库。
 * 玩家数据必须同时具备用户与租户上下文，缺失时失败关闭，避免写错租户。</p>
 *
 * @author BlueWhale
 */
public final class FarmUserContext {

    /**
     * 私有构造器：工具类，禁止实例化。
     */
    private FarmUserContext() {
    }

    /**
     * 读取当前用户 ID 并要求租户上下文存在。
     *
     * @param request 当前请求
     * @return 用户 ID
     */
    public static Long requireUser(HttpServletRequest request) {
        Long userId = parseNumeric(WebHeaders.userId(request));
        Long tenantId = parseNumeric(WebHeaders.tenantId(request));
        if (userId == null || tenantId == null) {
            throw new BizException(ErrorCode.UNAUTHORIZED);
        }
        return userId;
    }

    /**
     * 解析网关注入的数值型头部。
     *
     * @param text 头部文本
     * @return 解析结果；缺失或非法时返回 {@code null}
     */
    private static Long parseNumeric(String text) {
        if (text == null) {
            return null;
        }
        try {
            return Long.valueOf(text);
        } catch (NumberFormatException exception) {
            return null;
        }
    }
}
