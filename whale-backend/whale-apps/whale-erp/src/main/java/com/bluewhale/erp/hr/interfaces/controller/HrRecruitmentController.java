package com.bluewhale.erp.hr.interfaces.controller;

import com.bluewhale.auth.sdk.annotation.RequirePermission;
import com.bluewhale.common.audit.annotation.AuditLog;
import com.bluewhale.common.audit.enums.OperateType;
import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.common.core.result.Result;
import com.bluewhale.erp.hr.application.command.CandidateCreateCommand;
import com.bluewhale.erp.hr.application.command.CandidateStatusCommand;
import com.bluewhale.erp.hr.application.command.HireCommand;
import com.bluewhale.erp.hr.application.command.InterviewCreateCommand;
import com.bluewhale.erp.hr.application.command.OfferCreateCommand;
import com.bluewhale.erp.hr.application.service.RecruitmentAppService;
import com.bluewhale.erp.hr.application.view.CandidateDetailView;
import com.bluewhale.erp.hr.application.view.CandidateView;
import com.bluewhale.erp.hr.application.view.EmployeeView;
import com.bluewhale.erp.hr.application.view.InterviewView;
import com.bluewhale.erp.hr.application.view.OfferView;
import com.bluewhale.erp.hr.domain.model.HrQuery;
import com.bluewhale.erp.interfaces.support.PageParams;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * 招聘与入职接口：候选人、面试、Offer 与入职办理。
 *
 * @author BlueWhale
 */
@RestController
@RequestMapping(path = "/erp/v{version}/hr/recruit", version = "1")
@RequiredArgsConstructor
public class HrRecruitmentController {

    private final RecruitmentAppService recruitmentAppService;

    /**
     * 候选人分页。
     *
     * @param query    查询条件
     * @param current  后端风格页码
     * @param pageNum  前端风格页码
     * @param size     后端风格条数
     * @param pageSize 前端风格条数
     * @return 候选人分页
     */
    @GetMapping("/candidate/page")
    @RequirePermission("sys:erp:hr:recruit:list")
    public Result<PageResult<CandidateView>> pageCandidates(
            @ModelAttribute HrQuery query,
            @RequestParam(value = "current", required = false) Long current,
            @RequestParam(value = "pageNum", required = false) Long pageNum,
            @RequestParam(value = "size", required = false) Long size,
            @RequestParam(value = "pageSize", required = false) Long pageSize) {
        query.setCurrent(PageParams.current(current, pageNum));
        query.setSize(PageParams.size(size, pageSize));
        return Result.ok(recruitmentAppService.pageCandidates(query));
    }

    /**
     * 候选人详情。
     *
     * @param id 候选人主键
     * @return 详情视图
     */
    @GetMapping("/candidate/{id}")
    @RequirePermission("sys:erp:hr:recruit:list")
    public Result<CandidateDetailView> detail(@PathVariable("id") Long id) {
        return Result.ok(recruitmentAppService.detail(id));
    }

    /**
     * 候选人建档。
     *
     * @param command 建档命令
     * @return 候选人视图
     */
    @PostMapping("/candidate")
    @RequirePermission("sys:erp:hr:recruit:edit")
    @AuditLog(operation = "候选人建档", targetType = "erp_hr_candidate", type = OperateType.CREATE)
    public Result<CandidateView> createCandidate(@Valid @RequestBody CandidateCreateCommand command) {
        return Result.ok(recruitmentAppService.createCandidate(command));
    }

    /**
     * 推进候选人状态。
     *
     * @param id      候选人主键
     * @param command 状态命令
     * @return 候选人视图
     */
    @PostMapping("/candidate/{id}/status")
    @RequirePermission("sys:erp:hr:recruit:edit")
    @AuditLog(operation = "候选人状态推进", targetType = "erp_hr_candidate", type = OperateType.UPDATE)
    public Result<CandidateView> updateStatus(@PathVariable("id") Long id,
                                              @Valid @RequestBody CandidateStatusCommand command) {
        return Result.ok(recruitmentAppService.updateStatus(id, command));
    }

    /**
     * 登记面试。
     *
     * @param id      候选人主键
     * @param command 面试命令
     * @return 面试记录视图
     */
    @PostMapping("/candidate/{id}/interview")
    @RequirePermission("sys:erp:hr:recruit:edit")
    @AuditLog(operation = "面试登记", targetType = "erp_hr_interview", type = OperateType.CREATE)
    public Result<InterviewView> addInterview(@PathVariable("id") Long id,
                                              @Valid @RequestBody InterviewCreateCommand command) {
        return Result.ok(recruitmentAppService.addInterview(id, command));
    }

    /**
     * 创建 Offer。
     *
     * @param id      候选人主键
     * @param command Offer 命令
     * @return Offer 视图
     */
    @PostMapping("/candidate/{id}/offer")
    @RequirePermission("sys:erp:hr:recruit:edit")
    @AuditLog(operation = "创建招聘 Offer", targetType = "erp_hr_offer", type = OperateType.CREATE)
    public Result<OfferView> createOffer(@PathVariable("id") Long id,
                                         @Valid @RequestBody OfferCreateCommand command) {
        return Result.ok(recruitmentAppService.createOffer(id, command));
    }

    /**
     * 发送 Offer。
     *
     * @param id Offer 主键
     * @return Offer 视图
     */
    @PostMapping("/offer/{id}/send")
    @RequirePermission("sys:erp:hr:recruit:edit")
    @AuditLog(operation = "发送招聘 Offer", targetType = "erp_hr_offer", type = OperateType.UPDATE)
    public Result<OfferView> sendOffer(@PathVariable("id") Long id) {
        return Result.ok(recruitmentAppService.sendOffer(id));
    }

    /**
     * 接受 Offer。
     *
     * @param id Offer 主键
     * @return Offer 视图
     */
    @PostMapping("/offer/{id}/accept")
    @RequirePermission("sys:erp:hr:recruit:edit")
    @AuditLog(operation = "接受招聘 Offer", targetType = "erp_hr_offer", type = OperateType.UPDATE)
    public Result<OfferView> acceptOffer(@PathVariable("id") Long id) {
        return Result.ok(recruitmentAppService.acceptOffer(id));
    }

    /**
     * 拒绝 Offer。
     *
     * @param id Offer 主键
     * @return Offer 视图
     */
    @PostMapping("/offer/{id}/reject")
    @RequirePermission("sys:erp:hr:recruit:edit")
    @AuditLog(operation = "拒绝招聘 Offer", targetType = "erp_hr_offer", type = OperateType.UPDATE)
    public Result<OfferView> rejectOffer(@PathVariable("id") Long id) {
        return Result.ok(recruitmentAppService.rejectOffer(id));
    }

    /**
     * 入职办理。
     *
     * @param id      Offer 主键
     * @param command 入职命令
     * @return 员工视图
     */
    @PostMapping("/offer/{id}/hire")
    @RequirePermission("sys:erp:hr:recruit:hire")
    @AuditLog(operation = "招聘入职办理", targetType = "erp_hr_employee", type = OperateType.CREATE)
    public Result<EmployeeView> hire(@PathVariable("id") Long id,
                                     @Valid @RequestBody HireCommand command) {
        return Result.ok(recruitmentAppService.hire(id, command));
    }
}
