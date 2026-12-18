package com.bluewhale.auth.interfaces.api;

import com.bluewhale.auth.interfaces.dto.request.AbacPolicySaveRequest;
import com.bluewhale.auth.interfaces.dto.response.AbacPolicyResponse;
import com.bluewhale.common.core.query.PageQuery;
import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.common.core.result.Result;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;

/**
 * 数据策略管理 API 契约（ABAC-M1）：数据对象/字段的 ALLOW / DENY 策略 CRUD。
 *
 * <p>权限码 {@code sys:auth:abac:list/edit}。</p>
 *
 * @author BlueWhale
 */
@RequestMapping(path = "/auth/v{version}/abac/policy", version = "1")
public interface AbacPolicyApi {

    /**
     * 分页查询数据策略
     *
     * @param pageQuery 分页参数
     * @param keyword 关键字（模糊匹配编码/名称/主体值，可空）
     * @param subjectType 主体类型过滤（可空）
     * @param effect 效果过滤（可空）
     * @param status 状态过滤（可空）
     * @return 策略分页结果
     */
    @GetMapping("/page")
    Result<PageResult<AbacPolicyResponse>> page(PageQuery pageQuery,
                                                @RequestParam(required = false) String keyword,
                                                @RequestParam(required = false) String subjectType,
                                                @RequestParam(required = false) String effect,
                                                @RequestParam(required = false) Integer status);

    /**
     * 查询数据策略详情
     *
     * @param id 主键
     * @return 策略详情
     */
    @GetMapping("/{id}")
    Result<AbacPolicyResponse> detail(@PathVariable Long id);

    /**
     * 新建数据策略
     *
     * @param request 保存请求
     * @return 新建策略
     */
    @PostMapping
    Result<AbacPolicyResponse> create(@Valid @RequestBody AbacPolicySaveRequest request);

    /**
     * 更新数据策略（策略编码不可变）
     *
     * @param id 主键
     * @param request 保存请求
     * @return 更新后的策略
     */
    @PutMapping("/{id}")
    Result<AbacPolicyResponse> update(@PathVariable Long id, @Valid @RequestBody AbacPolicySaveRequest request);

    /**
     * 删除数据策略（逻辑删除）
     *
     * @param id 主键
     * @return 操作结果
     */
    @DeleteMapping("/{id}")
    Result<Void> delete(@PathVariable Long id);
}
