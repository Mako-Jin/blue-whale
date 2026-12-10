package com.bluewhale.im.controller;

import com.bluewhale.auth.sdk.annotation.RequirePermission;
import com.bluewhale.common.audit.annotation.AuditLog;
import com.bluewhale.common.core.result.Result;
import com.bluewhale.common.web.WebHeaders;
import com.bluewhale.im.dto.AgentConfirmRequest;
import com.bluewhale.im.dto.FeedbackRequest;
import com.bluewhale.im.service.ImAgentRunService;
import com.bluewhale.im.support.web.UserContext;
import com.bluewhale.im.vo.AgentRunPageVO;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

/**
 * 智能体运行接口（{@code /im/agent-runs}）：确认写操作与查看工具轨迹。
 *
 * <p>权限口径：全类要求 {@code sys:im:chat}；数据口径：确认人与查看人必须是该会话成员，
 * 令牌归属与 {@code sys:ai:ops:*} 权限由 whale-agent 校验。</p>
 *
 * @author BlueWhale
 */
@RestController
@RequestMapping(path = "/im/v{version}/agent-runs", version = "1")
@RequirePermission("sys:im:chat")
@RequiredArgsConstructor
public class ImAgentRunController {

    private final ImAgentRunService runService;

    /**
     * 会话内运行记录分页（会话成员可见）。
     *
     * @param conversationId 会话ID
     * @param status         状态过滤（可空）
     * @param page           页码（从 1 开始）
     * @param size           每页条数
     * @param httpRequest    当前请求（读取网关 {@code X-User-Id}）
     * @return 分页视图
     */
    @GetMapping
    public Result<AgentRunPageVO> list(@RequestParam Long conversationId,
                                       @RequestParam(required = false) String status,
                                       @RequestParam(defaultValue = "1") int page,
                                       @RequestParam(defaultValue = "20") int size,
                                       HttpServletRequest httpRequest) {
        return Result.ok(runService.list(conversationId, status, page, size,
                UserContext.requireUserId(httpRequest)));
    }

    /**
     * 跨会话待确认运行记录分页（管理员权限）。
     *
     * @param page 页码（从 1 开始）
     * @param size 每页条数
     * @return 分页视图
     */
    @RequirePermission("sys:im:admin")
    @GetMapping("/pending")
    public Result<AgentRunPageVO> pending(@RequestParam(defaultValue = "1") int page,
                                          @RequestParam(defaultValue = "20") int size) {
        return Result.ok(runService.pending(page, size));
    }

    /**
     * 确认或拒绝一次待确认的写操作。
     *
     * @param id          运行记录ID
     * @param request     确认请求（缺省为执行）
     * @param httpRequest 当前请求（读取网关 {@code X-User-Id} 与权限码）
     * @return 运行ID、最终状态与结果消息ID
     */
    @AuditLog(module = "whale-service-im", operation = "智能体确认平台操作",
            targetType = "im_agent_run", targetId = "#id")
    @PostMapping("/{id}/confirm")
    public Result<Map<String, Object>> confirm(@PathVariable Long id,
                                               @RequestBody(required = false) AgentConfirmRequest request,
                                               HttpServletRequest httpRequest) {
        boolean approved = request == null || request.getApproved() == null
                || Boolean.TRUE.equals(request.getApproved());
        return Result.ok(runService.confirm(id, approved, UserContext.requireUserId(httpRequest),
                WebHeaders.header(httpRequest, WebHeaders.PERMISSION_CODES)));
    }

    /**
     * 查看运行轨迹（状态、工具调用、引用与确认信息），供机器人消息「工具轨迹」折叠展示。
     *
     * @param id          运行记录ID
     * @param httpRequest 当前请求（读取网关 {@code X-User-Id}）
     * @return 轨迹视图
     */
    @GetMapping("/{id}")
    public Result<Map<String, Object>> detail(@PathVariable Long id, HttpServletRequest httpRequest) {
        return Result.ok(runService.detail(id, UserContext.requireUserId(httpRequest)));
    }

    /**
     * 按机器人回复消息ID定位运行记录（历史消息的「工具轨迹」入口）。
     *
     * @param messageId   回复消息ID
     * @param httpRequest 当前请求（读取网关 {@code X-User-Id}）
     * @return 运行ID
     */
    @GetMapping("/by-message/{messageId}")
    public Result<Map<String, Object>> byMessage(@PathVariable Long messageId, HttpServletRequest httpRequest) {
        Long runId = runService.runIdByMessage(messageId, UserContext.requireUserId(httpRequest));
        return Result.ok(Map.of("runId", String.valueOf(runId)));
    }

    /**
     * 记录机器人回答评价（👍/👎）。
     *
     * @param id          运行记录ID
     * @param request     反馈请求
     * @param httpRequest 当前请求（读取网关 {@code X-User-Id}）
     * @return 空结果
     */
    @PostMapping("/{id}/feedback")
    public Result<Void> feedback(@PathVariable Long id,
                                 @Valid @RequestBody FeedbackRequest request,
                                 HttpServletRequest httpRequest) {
        runService.feedback(id, UserContext.requireUserId(httpRequest), request.getRating());
        return Result.ok();
    }
}
