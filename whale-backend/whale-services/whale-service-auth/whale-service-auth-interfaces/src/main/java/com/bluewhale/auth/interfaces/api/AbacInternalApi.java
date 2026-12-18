package com.bluewhale.auth.interfaces.api;

import com.bluewhale.auth.interfaces.dto.response.AbacPolicySnapshotResponse;
import com.bluewhale.common.core.result.Result;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;

import java.util.List;

/**
 * 数据策略内网 API 契约（ABAC-M1）：业务服务拉取本服务生效的数据策略快照。
 *
 * <p>路径以 {@code /auth/v1/internal} 开头：网关 internal-deny 统一 403 外部访问，
 * 服务侧由 {@code InternalTokenFilter} 校验 {@code X-Internal-Token}。</p>
 *
 * @author BlueWhale
 */
@RequestMapping(path = "/auth/v{version}/internal/abac", version = "1")
public interface AbacInternalApi {

    /**
     * 拉取某服务生效的数据策略快照（启用策略中模式命中本服务已登记数据资源的条目）
     *
     * @param serviceName 服务名（spring.application.name）
     * @return 策略快照列表
     */
    @GetMapping("/snapshot")
    Result<List<AbacPolicySnapshotResponse>> snapshot(@RequestParam String serviceName);
}
