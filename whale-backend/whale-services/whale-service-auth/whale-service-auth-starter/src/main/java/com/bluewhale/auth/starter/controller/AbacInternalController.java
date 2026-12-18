package com.bluewhale.auth.starter.controller;

import com.bluewhale.auth.application.model.vo.AbacPolicySnapshotVO;
import com.bluewhale.auth.application.service.AbacPolicyAppService;
import com.bluewhale.auth.interfaces.api.AbacInternalApi;
import com.bluewhale.auth.interfaces.dto.response.AbacPolicySnapshotResponse;
import com.bluewhale.auth.starter.assemble.AbacPolicyAssembler;
import com.bluewhale.common.core.result.Result;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * 数据策略内网接口实现（Web 适配层，ABAC-M1）：业务服务拉取本服务策略快照。
 *
 * <p>外部访问由网关 internal-deny 拦截，服务侧令牌由 {@code InternalTokenFilter} 校验。</p>
 *
 * @author BlueWhale
 */
@RestController
@RequiredArgsConstructor
public class AbacInternalController implements AbacInternalApi {

    private final AbacPolicyAppService abacPolicyAppService;

    private final AbacPolicyAssembler abacPolicyAssembler;

    /**
     * 拉取某服务生效的数据策略快照
     *
     * @param serviceName 服务名
     * @return 策略快照列表
     */
    @Override
    public Result<List<AbacPolicySnapshotResponse>> snapshot(@RequestParam String serviceName) {
        List<AbacPolicySnapshotVO> vos = abacPolicyAppService.snapshot(serviceName);
        return Result.ok(abacPolicyAssembler.toSnapshotResponses(vos));
    }
}
