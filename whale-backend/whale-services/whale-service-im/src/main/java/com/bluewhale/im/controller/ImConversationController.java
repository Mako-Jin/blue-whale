package com.bluewhale.im.controller;

import com.bluewhale.auth.sdk.annotation.RequirePermission;
import com.bluewhale.common.audit.annotation.AuditLog;
import com.bluewhale.common.audit.enums.OperateType;
import com.bluewhale.common.core.result.Result;
import com.bluewhale.common.web.WebHeaders;
import com.bluewhale.im.dto.AddMembersRequest;
import com.bluewhale.im.dto.AnnouncementRequest;
import com.bluewhale.im.dto.BotToggleRequest;
import com.bluewhale.im.dto.ConversationSettingsRequest;
import com.bluewhale.im.dto.CreateConversationRequest;
import com.bluewhale.im.dto.DraftRequest;
import com.bluewhale.im.dto.GroupProfileRequest;
import com.bluewhale.im.dto.MemberMuteRequest;
import com.bluewhale.im.dto.MemberRoleRequest;
import com.bluewhale.im.dto.ReadRequest;
import com.bluewhale.im.dto.SendMessageRequest;
import com.bluewhale.im.dto.TransferOwnerRequest;
import com.bluewhale.im.service.ImBotService;
import com.bluewhale.im.service.ImConversationService;
import com.bluewhale.im.service.ImMemberService;
import com.bluewhale.im.service.ImMessageSendService;
import com.bluewhale.im.service.ImMessageService;
import com.bluewhale.im.support.web.UserContext;
import com.bluewhale.im.vo.ConversationVO;
import com.bluewhale.im.vo.MemberVO;
import com.bluewhale.im.vo.MessagePageVO;
import com.bluewhale.im.vo.MessageVO;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * 会话与消息接口（{@code /im/conversations}）。
 *
 * <p>权限口径：全类要求 {@code sys:im:chat}（网关权限码头 + starter 拦截器判定，super_admin 放行）；
 * 数据口径：一律以网关 {@code X-User-Id} 为当前用户，非会话成员拒绝访问。</p>
 *
 * @author BlueWhale
 */
@RestController
@RequestMapping(path = "/im/v{version}/conversations", version = "1")
@RequirePermission("sys:im:chat")
@RequiredArgsConstructor
public class ImConversationController {

    private final ImConversationService conversationService;

    private final ImMessageService messageService;

    private final ImMessageSendService messageSendService;

    private final ImMemberService memberService;

    private final ImBotService botService;

    /**
     * 我的会话列表。
     *
     * @param httpRequest 当前请求（读取网关 {@code X-User-Id}）
     * @return 会话列表（含未读数与最后一条消息摘要）
     */
    @GetMapping
    public Result<List<ConversationVO>> list(HttpServletRequest httpRequest) {
        return Result.ok(conversationService.list(UserContext.requireUserId(httpRequest)));
    }

    /**
     * 创建会话。
     *
     * @param request     创建请求
     * @param httpRequest 当前请求（读取网关 {@code X-User-Id}）
     * @return 新会话
     */
    @PostMapping
    public Result<ConversationVO> create(@Valid @RequestBody CreateConversationRequest request,
                                         HttpServletRequest httpRequest) {
        return Result.ok(conversationService.createVo(UserContext.requireUserId(httpRequest), request));
    }

    /**
     * 历史消息游标拉取。
     *
     * @param id          会话ID
     * @param beforeSeq   取该序号之前（向前翻页，可空）
     * @param afterSeq    取该序号之后（断线补拉，可空且优先）
     * @param limit       条数上限（默认 30，最大 100）
     * @param httpRequest 当前请求（读取网关 {@code X-User-Id}）
     * @return 升序消息页
     */
    @GetMapping("/{id}/messages")
    public Result<MessagePageVO> messages(@PathVariable Long id,
                                          @RequestParam(required = false) Long beforeSeq,
                                          @RequestParam(required = false) Long afterSeq,
                                          @RequestParam(defaultValue = "30") int limit,
                                          HttpServletRequest httpRequest) {
        Long userId = UserContext.requireUserId(httpRequest);
        return Result.ok(messageService.history(id, userId, beforeSeq, afterSeq, limit));
    }

    /**
     * 发送消息（{@code clientMsgId} 幂等）。
     *
     * @param id          会话ID
     * @param request     发送请求
     * @param httpRequest 当前请求（读取网关 {@code X-User-Id}）
     * @return 已落库消息
     */
    @PostMapping("/{id}/messages")
    public Result<MessageVO> send(@PathVariable Long id,
                                  @Valid @RequestBody SendMessageRequest request,
                                  HttpServletRequest httpRequest) {
        return Result.ok(messageSendService.send(id, UserContext.requireUserId(httpRequest), request,
                WebHeaders.header(httpRequest, WebHeaders.PERMISSION_CODES)));
    }

    /**
     * 已读上报。
     *
     * @param id          会话ID
     * @param request     已读请求
     * @param httpRequest 当前请求（读取网关 {@code X-User-Id}）
     * @return 空结果
     */
    @PostMapping("/{id}/read")
    public Result<Void> read(@PathVariable Long id,
                             @Valid @RequestBody ReadRequest request,
                             HttpServletRequest httpRequest) {
        conversationService.markRead(id, UserContext.requireUserId(httpRequest), request.getSeq());
        return Result.ok();
    }

    /**
     * 更新会话个人设置（置顶 / 免打扰）。
     *
     * @param id          会话ID
     * @param request     设置请求
     * @param httpRequest 当前请求（读取网关 {@code X-User-Id}）
     * @return 空结果
     */
    @PutMapping("/{id}/settings")
    public Result<Void> updateSettings(@PathVariable Long id,
                                       @RequestBody ConversationSettingsRequest request,
                                       HttpServletRequest httpRequest) {
        conversationService.updateSettings(id, UserContext.requireUserId(httpRequest),
                request.getPinned(), request.getMuted());
        return Result.ok();
    }

    /**
     * 保存会话草稿（跨端同步）。
     *
     * @param id          会话ID
     * @param request     草稿请求
     * @param httpRequest 当前请求（读取网关 {@code X-User-Id}）
     * @return 空结果
     */
    @PutMapping("/{id}/draft")
    public Result<Void> updateDraft(@PathVariable Long id,
                                    @Valid @RequestBody DraftRequest request,
                                    HttpServletRequest httpRequest) {
        conversationService.updateDraft(id, UserContext.requireUserId(httpRequest), request.getDraft());
        return Result.ok();
    }

    /**
     * 撤回消息（仅发送者本人，超时拒绝）。
     *
     * @param id          会话ID
     * @param messageId   消息ID
     * @param httpRequest 当前请求（读取网关 {@code X-User-Id}）
     * @return 空结果
     */
    @AuditLog(module = "whale-service-im", operation = "撤回消息", type = OperateType.DELETE,
            targetType = "im_message", targetId = "#messageId")
    @PostMapping("/{id}/messages/{messageId}/recall")
    public Result<Void> recall(@PathVariable Long id,
                               @PathVariable Long messageId,
                               HttpServletRequest httpRequest) {
        messageService.recall(id, UserContext.requireUserId(httpRequest), messageId);
        return Result.ok();
    }

    /**
     * 获取或初始化「当前用户 × 默认机器人」的会话（幂等）。
     *
     * @param httpRequest 当前请求（读取网关 {@code X-User-Id}）
     * @return 机器人会话
     */
    @PostMapping("/bot")
    public Result<ConversationVO> openBotConversation(HttpServletRequest httpRequest) {
        return Result.ok(botService.openDefault(UserContext.requireUserId(httpRequest)));
    }

    /**
     * 获取或初始化「当前用户 × 指定机器人」的会话（幂等）。
     *
     * @param botId       机器人标识
     * @param httpRequest 当前请求（读取网关 {@code X-User-Id}）
     * @return 机器人会话
     */
    @PostMapping("/bot/{botId}")
    public Result<ConversationVO> openBotConversation(@PathVariable String botId,
                                                      HttpServletRequest httpRequest) {
        return Result.ok(botService.openBot(UserContext.requireUserId(httpRequest), botId));
    }

    /**
     * 群成员列表。
     *
     * @param id          会话ID
     * @param httpRequest 当前请求（读取网关 {@code X-User-Id}）
     * @return 成员列表
     */
    @GetMapping("/{id}/members")
    public Result<List<MemberVO>> members(@PathVariable Long id, HttpServletRequest httpRequest) {
        return Result.ok(memberService.list(id, UserContext.requireUserId(httpRequest)));
    }

    /**
     * 添加群成员（群主 / 管理员）。
     *
     * @param id          会话ID
     * @param request     待添加成员
     * @param httpRequest 当前请求（读取网关 {@code X-User-Id}）
     * @return 实际新增成员
     */
    @PostMapping("/{id}/members")
    public Result<List<MemberVO>> addMembers(@PathVariable Long id,
                                             @Valid @RequestBody AddMembersRequest request,
                                             HttpServletRequest httpRequest) {
        return Result.ok(memberService.add(id, UserContext.requireUserId(httpRequest), request.getMemberIds()));
    }

    /**
     * 移除群成员（群主 / 管理员）。
     *
     * @param id          会话ID
     * @param userId      被移除用户ID
     * @param httpRequest 当前请求（读取网关 {@code X-User-Id}）
     * @return 空结果
     */
    @AuditLog(module = "whale-service-im", operation = "移除群成员", type = OperateType.DELETE,
            targetType = "im_conversation_member", targetId = "#userId")
    @DeleteMapping("/{id}/members/{userId}")
    public Result<Void> removeMember(@PathVariable Long id,
                                     @PathVariable Long userId,
                                     HttpServletRequest httpRequest) {
        memberService.remove(id, UserContext.requireUserId(httpRequest), userId);
        return Result.ok();
    }

    /**
     * 主动退群（群主不可退群）。
     *
     * @param id          会话ID
     * @param httpRequest 当前请求（读取网关 {@code X-User-Id}）
     * @return 空结果
     */
    @PostMapping("/{id}/quit")
    public Result<Void> quit(@PathVariable Long id, HttpServletRequest httpRequest) {
        memberService.quit(id, UserContext.requireUserId(httpRequest));
        return Result.ok();
    }

    /**
     * 转让群主（仅群主）。
     *
     * @param id          会话ID
     * @param request     转让请求
     * @param httpRequest 当前请求（读取网关 {@code X-User-Id}）
     * @return 空结果
     */
    @AuditLog(module = "whale-service-im", operation = "转让群主", type = OperateType.UPDATE,
            targetType = "im_conversation", targetId = "#id")
    @PostMapping("/{id}/transfer")
    public Result<Void> transfer(@PathVariable Long id,
                                 @Valid @RequestBody TransferOwnerRequest request,
                                 HttpServletRequest httpRequest) {
        conversationService.transfer(id, UserContext.requireUserId(httpRequest), request.getTargetUserId());
        return Result.ok();
    }

    /**
     * 解散群聊（仅群主，逻辑删除）。
     *
     * @param id          会话ID
     * @param httpRequest 当前请求（读取网关 {@code X-User-Id}）
     * @return 空结果
     */
    @AuditLog(module = "whale-service-im", operation = "解散群聊", type = OperateType.DELETE,
            targetType = "im_conversation", targetId = "#id")
    @DeleteMapping("/{id}")
    public Result<Void> dissolve(@PathVariable Long id, HttpServletRequest httpRequest) {
        conversationService.dissolve(id, UserContext.requireUserId(httpRequest));
        return Result.ok();
    }

    /**
     * 启用或停用群聊机器人（群主 / 管理员）。
     *
     * @param id          会话ID
     * @param request     开关请求
     * @param httpRequest 当前请求（读取网关 {@code X-User-Id}）
     * @return 空结果
     */
    @AuditLog(module = "whale-service-im", operation = "切换群机器人", type = OperateType.UPDATE,
            targetType = "im_conversation", targetId = "#id")
    @PostMapping("/{id}/bot")
    public Result<Void> toggleBot(@PathVariable Long id,
                                  @Valid @RequestBody BotToggleRequest request,
                                  HttpServletRequest httpRequest) {
        botService.setGroupBotEnabled(id, UserContext.requireUserId(httpRequest),
                Boolean.TRUE.equals(request.getEnabled()));
        return Result.ok();
    }

    /**
     * 变更成员角色（仅群主；ADMIN 设置管理员 / MEMBER 撤销管理员）。
     *
     * @param id          会话ID
     * @param userId      目标用户ID
     * @param request     角色请求
     * @param httpRequest 当前请求（读取网关 {@code X-User-Id}）
     * @return 空结果
     */
    @AuditLog(module = "whale-service-im", operation = "设置成员角色", type = OperateType.GRANT,
            targetType = "im_conversation_member", targetId = "#userId")
    @PutMapping("/{id}/members/{userId}/role")
    public Result<Void> changeMemberRole(@PathVariable Long id,
                                         @PathVariable Long userId,
                                         @Valid @RequestBody MemberRoleRequest request,
                                         HttpServletRequest httpRequest) {
        memberService.changeRole(id, UserContext.requireUserId(httpRequest), userId, request.getRole());
        return Result.ok();
    }

    /**
     * 禁言成员（群主 / 管理员；截止时间为空表示解除禁言）。
     *
     * @param id          会话ID
     * @param userId      目标用户ID
     * @param request     禁言请求
     * @param httpRequest 当前请求（读取网关 {@code X-User-Id}）
     * @return 空结果
     */
    @AuditLog(module = "whale-service-im", operation = "禁言成员", type = OperateType.UPDATE,
            targetType = "im_conversation_member", targetId = "#userId")
    @PutMapping("/{id}/members/{userId}/mute")
    public Result<Void> muteMember(@PathVariable Long id,
                                   @PathVariable Long userId,
                                   @RequestBody MemberMuteRequest request,
                                   HttpServletRequest httpRequest) {
        memberService.mute(id, UserContext.requireUserId(httpRequest), userId, request.getMuteUntil());
        return Result.ok();
    }

    /**
     * 更新群公告（群主 / 管理员，空串清除）。
     *
     * @param id          会话ID
     * @param request     公告请求
     * @param httpRequest 当前请求（读取网关 {@code X-User-Id}）
     * @return 空结果
     */
    @AuditLog(module = "whale-service-im", operation = "更新群公告", type = OperateType.UPDATE,
            targetType = "im_conversation", targetId = "#id")
    @PutMapping("/{id}/announcement")
    public Result<Void> updateAnnouncement(@PathVariable Long id,
                                           @Valid @RequestBody AnnouncementRequest request,
                                           HttpServletRequest httpRequest) {
        conversationService.updateAnnouncement(id, UserContext.requireUserId(httpRequest),
                request.getAnnouncement());
        return Result.ok();
    }

    /**
     * 更新群资料（群主 / 管理员；头像与简介）。
     *
     * @param id          会话ID
     * @param request     群资料请求
     * @param httpRequest 当前请求（读取网关 {@code X-User-Id}）
     * @return 空结果
     */
    @AuditLog(module = "whale-service-im", operation = "更新群资料", type = OperateType.UPDATE,
            targetType = "im_conversation", targetId = "#id")
    @PutMapping("/{id}/profile")
    public Result<Void> updateProfile(@PathVariable Long id,
                                      @Valid @RequestBody GroupProfileRequest request,
                                      HttpServletRequest httpRequest) {
        conversationService.updateProfile(id, UserContext.requireUserId(httpRequest),
                request.getAvatarFileId(), request.getDescription());
        return Result.ok();
    }
}
