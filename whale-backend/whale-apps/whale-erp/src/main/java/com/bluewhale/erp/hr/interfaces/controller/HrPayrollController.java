package com.bluewhale.erp.hr.interfaces.controller;

import com.bluewhale.auth.sdk.annotation.RequirePermission;
import com.bluewhale.common.audit.annotation.AuditLog;
import com.bluewhale.common.audit.enums.OperateType;
import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.common.core.result.Result;
import com.bluewhale.erp.hr.application.command.AnnualBonusCreateCommand;
import com.bluewhale.erp.hr.application.command.AnnualSettlementGenerateCommand;
import com.bluewhale.erp.hr.application.command.BonusFromPerformanceCommand;
import com.bluewhale.erp.hr.application.command.PayrollCreateCommand;
import com.bluewhale.erp.hr.application.command.PayrollItemCreateCommand;
import com.bluewhale.erp.hr.application.command.PayrollItemStatusCommand;
import com.bluewhale.erp.hr.application.command.SalaryAdjustmentFromPerformanceCommand;
import com.bluewhale.erp.hr.application.command.SpecialDeductionCreateCommand;
import com.bluewhale.erp.hr.application.command.SpecialDeductionStatusCommand;
import com.bluewhale.erp.hr.application.service.AnnualBonusAppService;
import com.bluewhale.erp.hr.application.service.AnnualSettlementAppService;
import com.bluewhale.erp.hr.application.service.PayrollAppService;
import com.bluewhale.erp.hr.application.service.PayrollItemAppService;
import com.bluewhale.erp.hr.application.service.SalaryAdjustmentAppService;
import com.bluewhale.erp.hr.application.service.SpecialDeductionAppService;
import com.bluewhale.erp.hr.application.view.AnnualBonusView;
import com.bluewhale.erp.hr.application.view.AnnualSettlementGenerationView;
import com.bluewhale.erp.hr.application.view.AnnualSettlementView;
import com.bluewhale.erp.hr.application.view.BonusGenerationView;
import com.bluewhale.erp.hr.application.view.PayrollItemView;
import com.bluewhale.erp.hr.application.view.PayrollRunView;
import com.bluewhale.erp.hr.application.view.SalaryAdjustmentGenerationView;
import com.bluewhale.erp.hr.application.view.SalaryAdjustmentView;
import com.bluewhale.erp.hr.application.view.SpecialDeductionView;
import com.bluewhale.erp.hr.domain.model.HrQuery;
import com.bluewhale.erp.interfaces.support.ErpUserContext;
import com.bluewhale.erp.interfaces.support.PageParams;
import jakarta.servlet.http.HttpServletRequest;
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
 * 薪资批次接口：新建、计算、审批、发放、结账、取消与我的工资条。
 *
 * @author BlueWhale
 */
@RestController
@RequestMapping(path = "/erp/v{version}/hr/payroll", version = "1")
@RequiredArgsConstructor
public class HrPayrollController {

    private final PayrollAppService payrollAppService;

    private final SpecialDeductionAppService specialDeductionAppService;

    private final AnnualBonusAppService annualBonusAppService;

    private final SalaryAdjustmentAppService salaryAdjustmentAppService;

    private final AnnualSettlementAppService annualSettlementAppService;

    private final PayrollItemAppService payrollItemAppService;

    /**
     * 薪资批次分页。
     *
     * @param query 查询条件
     * @param current 后端风格页码
     * @param pageNum 前端风格页码
     * @param size 后端风格条数
     * @param pageSize 前端风格条数
     * @return 批次分页
     */
    @GetMapping("/page")
    @RequirePermission("sys:erp:hr:payroll:list")
    public Result<PageResult<PayrollRunView>> page(
            @ModelAttribute HrQuery query,
            @RequestParam(value = "current", required = false) Long current,
            @RequestParam(value = "pageNum", required = false) Long pageNum,
            @RequestParam(value = "size", required = false) Long size,
            @RequestParam(value = "pageSize", required = false) Long pageSize) {
        query.setCurrent(PageParams.current(current, pageNum));
        query.setSize(PageParams.size(size, pageSize));
        return Result.ok(payrollAppService.page(query));
    }

    /**
     * 批次详情（含工资条）。
     *
     * @param id 批次主键
     * @return 批次视图
     */
    @GetMapping("/{id}")
    @RequirePermission("sys:erp:hr:payroll:list")
    public Result<PayrollRunView> detail(@PathVariable Long id) {
        return Result.ok(payrollAppService.detail(id));
    }

    /**
     * 新建薪资批次。
     *
     * @param command 创建命令
     * @return 批次视图
     */
    @PostMapping
    @RequirePermission("sys:erp:hr:payroll:create")
    @AuditLog(operation = "新建薪资批次", targetType = "erp_hr_payroll_run", type = OperateType.CREATE)
    public Result<PayrollRunView> create(@Valid @RequestBody PayrollCreateCommand command) {
        return Result.ok(payrollAppService.create(command));
    }

    /**
     * 计算薪资并生成工资条。
     *
     * @param id 批次主键
     * @return 批次视图
     */
    @PostMapping("/{id}/calculate")
    @RequirePermission("sys:erp:hr:payroll:calculate")
    @AuditLog(operation = "计算薪资", targetType = "erp_hr_payroll_run", type = OperateType.UPDATE)
    public Result<PayrollRunView> calculate(@PathVariable Long id) {
        return Result.ok(payrollAppService.calculate(id));
    }

    /**
     * 审批薪资（生成计提凭证）。
     *
     * @param id 批次主键
     * @param request HTTP 请求（取操作人）
     * @return 批次视图
     */
    @PostMapping("/{id}/approve")
    @RequirePermission("sys:erp:hr:payroll:approve")
    @AuditLog(operation = "审批薪资", targetType = "erp_hr_payroll_run", type = OperateType.UPDATE)
    public Result<PayrollRunView> approve(@PathVariable Long id, HttpServletRequest request) {
        return Result.ok(payrollAppService.approve(id, ErpUserContext.userId(request)));
    }

    /**
     * 发放薪资（生成发放凭证）。
     *
     * @param id 批次主键
     * @param request HTTP 请求（取操作人）
     * @return 批次视图
     */
    @PostMapping("/{id}/pay")
    @RequirePermission("sys:erp:hr:payroll:pay")
    @AuditLog(operation = "发放薪资", targetType = "erp_hr_payroll_run", type = OperateType.UPDATE)
    public Result<PayrollRunView> pay(@PathVariable Long id, HttpServletRequest request) {
        return Result.ok(payrollAppService.pay(id, ErpUserContext.userId(request)));
    }

    /**
     * 结账。
     *
     * @param id 批次主键
     * @return 批次视图
     */
    @PostMapping("/{id}/close")
    @RequirePermission("sys:erp:hr:payroll:approve")
    @AuditLog(operation = "薪资批次结账", targetType = "erp_hr_payroll_run", type = OperateType.UPDATE)
    public Result<PayrollRunView> close(@PathVariable Long id) {
        return Result.ok(payrollAppService.close(id));
    }

    /**
     * 取消批次。
     *
     * @param id 批次主键
     * @return 批次视图
     */
    @PostMapping("/{id}/cancel")
    @RequirePermission("sys:erp:hr:payroll:create")
    @AuditLog(operation = "取消薪资批次", targetType = "erp_hr_payroll_run", type = OperateType.UPDATE)
    public Result<PayrollRunView> cancel(@PathVariable Long id) {
        return Result.ok(payrollAppService.cancel(id));
    }

    /**
     * 导出银行代发文件（仅已审批批次）。
     *
     * @param id 批次主键
     * @return CSV 文本
     */
    @GetMapping("/{id}/bank-file")
    @RequirePermission("sys:erp:hr:payroll:bank:export")
    @AuditLog(operation = "导出银行代发文件", targetType = "erp_hr_payroll_run", type = OperateType.EXPORT)
    public Result<String> exportBankFile(@PathVariable Long id) {
        return Result.ok(payrollAppService.exportBankFile(id));
    }

    /**
     * 专项附加扣除分页。
     *
     * @param query 查询条件
     * @param current 后端风格页码
     * @param pageNum 前端风格页码
     * @param size 后端风格条数
     * @param pageSize 前端风格条数
     * @return 扣除配置分页
     */
    @GetMapping("/deduction/page")
    @RequirePermission("sys:erp:hr:payroll:deduction:list")
    public Result<PageResult<SpecialDeductionView>> pageDeductions(
            @ModelAttribute HrQuery query,
            @RequestParam(value = "current", required = false) Long current,
            @RequestParam(value = "pageNum", required = false) Long pageNum,
            @RequestParam(value = "size", required = false) Long size,
            @RequestParam(value = "pageSize", required = false) Long pageSize) {
        query.setCurrent(PageParams.current(current, pageNum));
        query.setSize(PageParams.size(size, pageSize));
        return Result.ok(specialDeductionAppService.page(query));
    }

    /**
     * 专项附加扣除建档。
     *
     * @param command 建档命令
     * @return 扣除配置
     */
    @PostMapping("/deduction")
    @RequirePermission("sys:erp:hr:payroll:deduction:edit")
    @AuditLog(operation = "专项附加扣除建档", targetType = "erp_hr_special_deduction", type = OperateType.CREATE)
    public Result<SpecialDeductionView> createDeduction(
            @Valid @RequestBody SpecialDeductionCreateCommand command) {
        return Result.ok(specialDeductionAppService.create(command));
    }

    /**
     * 专项附加扣除启停。
     *
     * @param id      扣除配置主键
     * @param command 状态命令
     * @return 扣除配置
     */
    @PostMapping("/deduction/{id}/status")
    @RequirePermission("sys:erp:hr:payroll:deduction:edit")
    @AuditLog(operation = "专项附加扣除启停", targetType = "erp_hr_special_deduction", type = OperateType.UPDATE)
    public Result<SpecialDeductionView> changeDeductionStatus(
            @PathVariable("id") Long id,
            @Valid @RequestBody SpecialDeductionStatusCommand command) {
        return Result.ok(specialDeductionAppService.changeStatus(id, command));
    }

    /**
     * 年终奖分页。
     *
     * @param query 查询条件
     * @param current 后端风格页码
     * @param pageNum 前端风格页码
     * @param size 后端风格条数
     * @param pageSize 前端风格条数
     * @return 年终奖分页
     */
    @GetMapping("/bonus/page")
    @RequirePermission("sys:erp:hr:bonus:list")
    public Result<PageResult<AnnualBonusView>> pageBonuses(
            @ModelAttribute HrQuery query,
            @RequestParam(value = "current", required = false) Long current,
            @RequestParam(value = "pageNum", required = false) Long pageNum,
            @RequestParam(value = "size", required = false) Long size,
            @RequestParam(value = "pageSize", required = false) Long pageSize) {
        query.setCurrent(PageParams.current(current, pageNum));
        query.setSize(PageParams.size(size, pageSize));
        return Result.ok(annualBonusAppService.page(query));
    }

    /**
     * 年终奖建档（含单独计税）。
     *
     * @param command 建档命令
     * @return 年终奖
     */
    @PostMapping("/bonus")
    @RequirePermission("sys:erp:hr:bonus:edit")
    @AuditLog(operation = "年终奖建档", targetType = "erp_hr_annual_bonus", type = OperateType.CREATE)
    public Result<AnnualBonusView> createBonus(@Valid @RequestBody AnnualBonusCreateCommand command) {
        return Result.ok(annualBonusAppService.create(command));
    }

    /**
     * 年终奖发放（生成计提与发放凭证）。
     *
     * @param id      年终奖主键
     * @param request HTTP 请求
     * @return 年终奖
     */
    @PostMapping("/bonus/{id}/pay")
    @RequirePermission("sys:erp:hr:bonus:edit")
    @AuditLog(operation = "年终奖发放", targetType = "erp_hr_annual_bonus", type = OperateType.UPDATE)
    public Result<AnnualBonusView> payBonus(@PathVariable("id") Long id, HttpServletRequest request) {
        return Result.ok(annualBonusAppService.pay(id, ErpUserContext.userId(request)));
    }

    /**
     * 取消未发放的年终奖。
     *
     * @param id 年终奖主键
     * @return 年终奖
     */
    @PostMapping("/bonus/{id}/cancel")
    @RequirePermission("sys:erp:hr:bonus:edit")
    @AuditLog(operation = "年终奖取消", targetType = "erp_hr_annual_bonus", type = OperateType.UPDATE)
    public Result<AnnualBonusView> cancelBonus(@PathVariable("id") Long id) {
        return Result.ok(annualBonusAppService.cancel(id));
    }

    /**
     * 按绩效周期结果生成年终奖（基础金额 × 等级系数，重复跳过）。
     *
     * @param command 生成命令
     * @return 生成结果
     */
    @PostMapping("/bonus/generate-from-performance")
    @RequirePermission("sys:erp:hr:bonus:edit")
    @AuditLog(operation = "按绩效生成年终奖", targetType = "erp_hr_annual_bonus", type = OperateType.CREATE)
    public Result<BonusGenerationView> generateBonuses(
            @Valid @RequestBody BonusFromPerformanceCommand command) {
        return Result.ok(annualBonusAppService.generateFromPerformance(command));
    }

    /**
     * 年度汇算分页。
     *
     * @param query 查询条件
     * @param current 后端风格页码
     * @param pageNum 前端风格页码
     * @param size 后端风格条数
     * @param pageSize 前端风格条数
     * @return 年度汇算分页
     */
    @GetMapping("/annual-settlement/page")
    @RequirePermission("sys:erp:hr:payroll:list")
    public Result<PageResult<AnnualSettlementView>> pageAnnualSettlements(
            @ModelAttribute HrQuery query,
            @RequestParam(value = "current", required = false) Long current,
            @RequestParam(value = "pageNum", required = false) Long pageNum,
            @RequestParam(value = "size", required = false) Long size,
            @RequestParam(value = "pageSize", required = false) Long pageSize) {
        query.setCurrent(PageParams.current(current, pageNum));
        query.setSize(PageParams.size(size, pageSize));
        return Result.ok(annualSettlementAppService.page(query));
    }

    /**
     * 按纳税年度生成年度汇算（汇总已确认工资条，重算综合所得税）。
     *
     * @param command 生成命令
     * @return 生成结果
     */
    @PostMapping("/annual-settlement/generate")
    @RequirePermission("sys:erp:hr:payroll:calculate")
    @AuditLog(operation = "薪资年度汇算生成", targetType = "erp_hr_annual_settlement", type = OperateType.CREATE)
    public Result<AnnualSettlementGenerationView> generateAnnualSettlements(
            @Valid @RequestBody AnnualSettlementGenerateCommand command) {
        return Result.ok(annualSettlementAppService.generateFromYear(command));
    }

    /**
     * 确认年度汇算。
     *
     * @param id 年度汇算主键
     * @return 年度汇算
     */
    @PostMapping("/annual-settlement/{id}/confirm")
    @RequirePermission("sys:erp:hr:payroll:approve")
    @AuditLog(operation = "薪资年度汇算确认", targetType = "erp_hr_annual_settlement", type = OperateType.UPDATE)
    public Result<AnnualSettlementView> confirmAnnualSettlement(@PathVariable("id") Long id) {
        return Result.ok(annualSettlementAppService.confirm(id));
    }

    /**
     * 取消草稿年度汇算。
     *
     * @param id 年度汇算主键
     * @return 年度汇算
     */
    @PostMapping("/annual-settlement/{id}/cancel")
    @RequirePermission("sys:erp:hr:payroll:create")
    @AuditLog(operation = "薪资年度汇算取消", targetType = "erp_hr_annual_settlement", type = OperateType.UPDATE)
    public Result<AnnualSettlementView> cancelAnnualSettlement(@PathVariable("id") Long id) {
        return Result.ok(annualSettlementAppService.cancel(id));
    }

    /**
     * 调薪建议分页。
     *
     * @param query 查询条件
     * @param current 后端风格页码
     * @param pageNum 前端风格页码
     * @param size 后端风格条数
     * @param pageSize 前端风格条数
     * @return 调薪建议分页
     */
    @GetMapping("/salary-adjust/page")
    @RequirePermission("sys:erp:hr:employee:list")
    public Result<PageResult<SalaryAdjustmentView>> pageSalaryAdjustments(
            @ModelAttribute HrQuery query,
            @RequestParam(value = "current", required = false) Long current,
            @RequestParam(value = "pageNum", required = false) Long pageNum,
            @RequestParam(value = "size", required = false) Long size,
            @RequestParam(value = "pageSize", required = false) Long pageSize) {
        query.setCurrent(PageParams.current(current, pageNum));
        query.setSize(PageParams.size(size, pageSize));
        return Result.ok(salaryAdjustmentAppService.page(query));
    }

    /**
     * 按绩效周期结果生成调薪建议（基本工资 × 等级比例，重复跳过）。
     *
     * @param command 生成命令
     * @return 生成结果
     */
    @PostMapping("/salary-adjust/generate-from-performance")
    @RequirePermission("sys:erp:hr:employee:update")
    @AuditLog(operation = "按绩效生成调薪建议", targetType = "erp_hr_salary_adjustment", type = OperateType.CREATE)
    public Result<SalaryAdjustmentGenerationView> generateSalaryAdjustments(
            @Valid @RequestBody SalaryAdjustmentFromPerformanceCommand command) {
        return Result.ok(salaryAdjustmentAppService.generateFromPerformance(command));
    }

    /**
     * 调薪建议生效（回写员工月基本工资）。
     *
     * @param id 调薪建议主键
     * @return 调薪建议
     */
    @PostMapping("/salary-adjust/{id}/effective")
    @RequirePermission("sys:erp:hr:employee:update")
    @AuditLog(operation = "调薪建议生效", targetType = "erp_hr_salary_adjustment", type = OperateType.UPDATE)
    public Result<SalaryAdjustmentView> effectiveSalaryAdjustment(@PathVariable("id") Long id) {
        return Result.ok(salaryAdjustmentAppService.effective(id));
    }

    /**
     * 取消草稿调薪建议。
     *
     * @param id 调薪建议主键
     * @return 调薪建议
     */
    @PostMapping("/salary-adjust/{id}/cancel")
    @RequirePermission("sys:erp:hr:employee:update")
    @AuditLog(operation = "调薪建议取消", targetType = "erp_hr_salary_adjustment", type = OperateType.UPDATE)
    public Result<SalaryAdjustmentView> cancelSalaryAdjustment(@PathVariable("id") Long id) {
        return Result.ok(salaryAdjustmentAppService.cancel(id));
    }

    /**
     * 薪资项分页。
     *
     * @param query 查询条件
     * @param current 后端风格页码
     * @param pageNum 前端风格页码
     * @param size 后端风格条数
     * @param pageSize 前端风格条数
     * @return 薪资项分页
     */
    @GetMapping("/item/page")
    @RequirePermission("sys:erp:hr:payroll:item:list")
    public Result<PageResult<PayrollItemView>> pagePayrollItems(
            @ModelAttribute HrQuery query,
            @RequestParam(value = "current", required = false) Long current,
            @RequestParam(value = "pageNum", required = false) Long pageNum,
            @RequestParam(value = "size", required = false) Long size,
            @RequestParam(value = "pageSize", required = false) Long pageSize) {
        query.setCurrent(PageParams.current(current, pageNum));
        query.setSize(PageParams.size(size, pageSize));
        return Result.ok(payrollItemAppService.page(query));
    }

    /**
     * 薪资项建档。
     *
     * @param command 建档命令
     * @return 薪资项
     */
    @PostMapping("/item")
    @RequirePermission("sys:erp:hr:payroll:item:edit")
    @AuditLog(operation = "薪资项建档", targetType = "erp_hr_payroll_item", type = OperateType.CREATE)
    public Result<PayrollItemView> createPayrollItem(
            @Valid @RequestBody PayrollItemCreateCommand command) {
        return Result.ok(payrollItemAppService.create(command));
    }

    /**
     * 薪资项启停。
     *
     * @param id      薪资项主键
     * @param command 状态命令
     * @return 薪资项
     */
    @PostMapping("/item/{id}/status")
    @RequirePermission("sys:erp:hr:payroll:item:edit")
    @AuditLog(operation = "薪资项启停", targetType = "erp_hr_payroll_item", type = OperateType.UPDATE)
    public Result<PayrollItemView> changePayrollItemStatus(
            @PathVariable("id") Long id,
            @Valid @RequestBody PayrollItemStatusCommand command) {
        return Result.ok(payrollItemAppService.changeStatus(id, command));
    }

    /**
     * 我的工资条（仅本人可见）。
     *
     * @param query 查询条件
     * @param current 后端风格页码
     * @param pageNum 前端风格页码
     * @param size 后端风格条数
     * @param pageSize 前端风格条数
     * @param request HTTP 请求（取当前账号）
     * @return 本人工资条分页
     */
    @GetMapping("/payslip/my")
    @RequirePermission("sys:erp:hr:payslip:list")
    public Result<PageResult<PayrollRunView>> myPayslips(
            @ModelAttribute HrQuery query,
            @RequestParam(value = "current", required = false) Long current,
            @RequestParam(value = "pageNum", required = false) Long pageNum,
            @RequestParam(value = "size", required = false) Long size,
            @RequestParam(value = "pageSize", required = false) Long pageSize,
            HttpServletRequest request) {
        query.setCurrent(PageParams.current(current, pageNum));
        query.setSize(PageParams.size(size, pageSize));
        return Result.ok(payrollAppService.myPayslips(ErpUserContext.userId(request), query));
    }
}
