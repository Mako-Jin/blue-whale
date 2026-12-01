package com.bluewhale.erp.hr.domain.model;

/**
 * 人力模块状态、异动类型与凭证来源类型常量。
 *
 * <p>集中定义避免各聚合重复声明字符串字面量。</p>
 *
 * @author BlueWhale
 */
public final class HrStatus {

    /** 组织启用 */
    public static final String ORG_ENABLED = "ENABLED";

    /** 组织停用 */
    public static final String ORG_DISABLED = "DISABLED";

    /** 组织变更：新增 */
    public static final String ORG_CHANGE_CREATE = "CREATE";

    /** 组织变更：编辑 */
    public static final String ORG_CHANGE_UPDATE = "UPDATE";

    /** 组织变更：启用 */
    public static final String ORG_CHANGE_ENABLE = "ENABLE";

    /** 组织变更：停用 */
    public static final String ORG_CHANGE_DISABLE = "DISABLE";

    /** 打卡：上班 */
    public static final String PUNCH_IN = "IN";

    /** 打卡：下班 */
    public static final String PUNCH_OUT = "OUT";

    /** 打卡来源：手动登记 */
    public static final String PUNCH_SOURCE_MANUAL = "MANUAL";

    /** 员工在职 */
    public static final String EMPLOYEE_ACTIVE = "ACTIVE";

    /** 员工离职 */
    public static final String EMPLOYEE_LEFT = "LEFT";

    /** 异动草稿 */
    public static final String CHANGE_DRAFT = "DRAFT";

    /** 异动生效 */
    public static final String CHANGE_EFFECTIVE = "EFFECTIVE";

    /** 异动取消 */
    public static final String CHANGE_CANCELLED = "CANCELLED";

    /** 入职 */
    public static final String CHANGE_HIRE = "HIRE";

    /** 调动 */
    public static final String CHANGE_TRANSFER = "TRANSFER";

    /** 晋升 */
    public static final String CHANGE_PROMOTION = "PROMOTION";

    /** 离职 */
    public static final String CHANGE_RESIGN = "RESIGN";

    /** 返聘/复职 */
    public static final String CHANGE_RETURN = "RETURN";

    /** 薪资批次草稿 */
    public static final String PAYROLL_DRAFT = "DRAFT";

    /** 薪资已计算 */
    public static final String PAYROLL_CALCULATED = "CALCULATED";

    /** 薪资已审批 */
    public static final String PAYROLL_APPROVED = "APPROVED";

    /** 薪资已发放 */
    public static final String PAYROLL_PAID = "PAID";

    /** 薪资已结账 */
    public static final String PAYROLL_CLOSED = "CLOSED";

    /** 薪资取消 */
    public static final String PAYROLL_CANCELLED = "CANCELLED";

    /** 绩效周期草稿 */
    public static final String CYCLE_DRAFT = "DRAFT";

    /** 绩效周期进行中 */
    public static final String CYCLE_IN_PROGRESS = "IN_PROGRESS";

    /** 绩效周期已关闭 */
    public static final String CYCLE_CLOSED = "CLOSED";

    /** 评估人类型：自评 */
    public static final String EVALUATOR_SELF = "SELF";

    /** 评估人类型：上级评估 */
    public static final String EVALUATOR_MANAGER = "MANAGER";

    /** 评估人类型：同事评估 */
    public static final String EVALUATOR_PEER = "PEER";

    /** 合同生效中 */
    public static final String CONTRACT_ACTIVE = "ACTIVE";

    /** 合同已终止 */
    public static final String CONTRACT_TERMINATED = "TERMINATED";

    /** 固定期限合同 */
    public static final String CONTRACT_FIXED = "FIXED";

    /** 无固定期限合同 */
    public static final String CONTRACT_OPEN_ENDED = "OPEN_ENDED";

    /** 实习合同 */
    public static final String CONTRACT_INTERN = "INTERN";

    /** 候选人新建 */
    public static final String CANDIDATE_NEW = "NEW";

    /** 候选人筛选中 */
    public static final String CANDIDATE_SCREENING = "SCREENING";

    /** 候选人面试中 */
    public static final String CANDIDATE_INTERVIEW = "INTERVIEW";

    /** 候选人已发 Offer */
    public static final String CANDIDATE_OFFER = "OFFER";

    /** 候选人已入职 */
    public static final String CANDIDATE_HIRED = "HIRED";

    /** 候选人已淘汰 */
    public static final String CANDIDATE_REJECTED = "REJECTED";

    /** 面试待定 */
    public static final String INTERVIEW_PENDING = "PENDING";

    /** 面试通过 */
    public static final String INTERVIEW_PASS = "PASS";

    /** 面试未通过 */
    public static final String INTERVIEW_FAIL = "FAIL";

    /** Offer 草稿 */
    public static final String OFFER_DRAFT = "DRAFT";

    /** Offer 已发送 */
    public static final String OFFER_SENT = "SENT";

    /** Offer 已接受 */
    public static final String OFFER_ACCEPTED = "ACCEPTED";

    /** Offer 已拒绝 */
    public static final String OFFER_REJECTED = "REJECTED";

    /** 班次启用 */
    public static final String SHIFT_ENABLED = "ENABLED";

    /** 班次停用 */
    public static final String SHIFT_DISABLED = "DISABLED";

    /** 专项附加扣除启用 */
    public static final String DEDUCTION_ENABLED = "ENABLED";

    /** 专项附加扣除停用 */
    public static final String DEDUCTION_DISABLED = "DISABLED";

    /** 年终奖已计税 */
    public static final String BONUS_DRAFT = "DRAFT";

    /** 年终奖已发放 */
    public static final String BONUS_PAID = "PAID";

    /** 年终奖已取消 */
    public static final String BONUS_CANCELLED = "CANCELLED";

    /** 调薪建议草稿 */
    public static final String ADJUST_DRAFT = "DRAFT";

    /** 调薪建议已生效 */
    public static final String ADJUST_EFFECTIVE = "EFFECTIVE";

    /** 调薪建议已取消 */
    public static final String ADJUST_CANCELLED = "CANCELLED";

    /** 年度汇算草稿 */
    public static final String SETTLE_DRAFT = "DRAFT";

    /** 年度汇算已确认 */
    public static final String SETTLE_CONFIRMED = "CONFIRMED";

    /** 年度汇算已取消 */
    public static final String SETTLE_CANCELLED = "CANCELLED";

    /** 薪资项启用 */
    public static final String PAYROLL_ITEM_ENABLED = "ENABLED";

    /** 薪资项停用 */
    public static final String PAYROLL_ITEM_DISABLED = "DISABLED";

    /** 薪资项类型：收入项 */
    public static final String ITEM_EARNING = "EARNING";

    /** 薪资项类型：扣减项 */
    public static final String ITEM_DEDUCTION = "DEDUCTION";

    /** 编制启用 */
    public static final String HEADCOUNT_ENABLED = "ENABLED";

    /** 编制停用 */
    public static final String HEADCOUNT_DISABLED = "DISABLED";

    /** 岗位启用 */
    public static final String POSITION_ENABLED = "ENABLED";

    /** 岗位停用 */
    public static final String POSITION_DISABLED = "DISABLED";

    /** 薪资计提凭证来源 */
    public static final String SOURCE_PAYROLL_ACCRUAL = "PAYROLL_ACCRUAL";

    /** 薪资发放凭证来源 */
    public static final String SOURCE_PAYROLL_PAYMENT = "PAYROLL_PAYMENT";

    /** 年终奖计提凭证来源 */
    public static final String SOURCE_BONUS_ACCRUAL = "BONUS_ACCRUAL";

    /** 年终奖发放凭证来源 */
    public static final String SOURCE_BONUS_PAYMENT = "BONUS_PAYMENT";

    /**
     * 判断是否为合法评估人类型。
     *
     * @param value 评估人类型
     * @return 是否合法
     */
    public static boolean isEvaluatorType(String value) {
        return EVALUATOR_SELF.equals(value) || EVALUATOR_MANAGER.equals(value) || EVALUATOR_PEER.equals(value);
    }

    /**
     * 私有构造器：常量类，禁止实例化。
     */
    private HrStatus() {
    }
}
