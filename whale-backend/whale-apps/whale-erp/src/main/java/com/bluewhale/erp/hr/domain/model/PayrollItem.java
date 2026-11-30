package com.bluewhale.erp.hr.domain.model;

import com.bluewhale.erp.common.ErpErrorCode;
import lombok.Data;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * 自定义薪资项聚合。
 *
 * <p>不变量：编码必填且为 2–32 位大写字母/数字/下划线，租户内唯一（仓储唯一键保证）；
 * 名称必填；类型只能是收入项或扣减项；金额非负；状态只能是启用或停用，
 * 仅启用薪资项参与计薪。</p>
 *
 * @author BlueWhale
 */
@Data
public class PayrollItem {

    /** 金额精度 */
    private static final int MONEY_SCALE = 2;

    /** 编码格式 */
    private static final Pattern CODE_PATTERN = Pattern.compile("^[A-Z][A-Z0-9_]{1,31}$");

    /** 合法类型 */
    private static final Set<String> TYPES = Set.of(HrStatus.ITEM_EARNING, HrStatus.ITEM_DEDUCTION);

    /** 主键 */
    private Long id;

    /** 薪资项编码 */
    private String itemCode;

    /** 薪资项名称 */
    private String itemName;

    /** 类型：EARNING / DEDUCTION */
    private String itemType;

    /** 默认金额 */
    private BigDecimal amount;

    /** 状态：ENABLED / DISABLED */
    private String status;

    /** 备注 */
    private String remark;

    /**
     * 新建薪资项，初始为启用。
     *
     * @param itemCode 薪资项编码
     * @param itemName 薪资项名称
     * @param itemType 类型
     * @param amount   默认金额
     * @param remark   备注
     * @return 薪资项
     */
    public static PayrollItem create(String itemCode, String itemName, String itemType,
                                     BigDecimal amount, String remark) {
        PayrollItem item = new PayrollItem();
        item.setItemCode(itemCode);
        item.setItemName(itemName);
        item.setItemType(itemType);
        item.setAmount(amount);
        item.setStatus(HrStatus.PAYROLL_ITEM_ENABLED);
        item.setRemark(remark);
        item.validate();
        return item;
    }

    /**
     * 校验薪资项。
     */
    public void validate() {
        itemCode = requireText(itemCode, "薪资项编码").toUpperCase(Locale.ROOT);
        if (!CODE_PATTERN.matcher(itemCode).matches()) {
            throw ErpErrorCode.exception(ErpErrorCode.PAYROLL_ITEM_INVALID,
                    "薪资项编码应为 2–32 位大写字母、数字或下划线，且以字母开头");
        }
        itemName = requireText(itemName, "薪资项名称");
        if (!TYPES.contains(itemType)) {
            throw ErpErrorCode.exception(ErpErrorCode.PAYROLL_ITEM_INVALID,
                    "薪资项类型只能是 EARNING 或 DEDUCTION");
        }
        if (amount == null || amount.signum() < 0) {
            throw ErpErrorCode.exception(ErpErrorCode.PAYROLL_ITEM_INVALID, "薪资项金额不能为负");
        }
        amount = amount.setScale(MONEY_SCALE, RoundingMode.HALF_UP);
        if (!HrStatus.PAYROLL_ITEM_ENABLED.equals(status) && !HrStatus.PAYROLL_ITEM_DISABLED.equals(status)) {
            throw ErpErrorCode.exception(ErpErrorCode.PAYROLL_ITEM_INVALID,
                    "薪资项状态只能是 ENABLED 或 DISABLED");
        }
    }

    /**
     * 切换启停状态。
     *
     * @param targetStatus 目标状态
     */
    public void changeStatus(String targetStatus) {
        if (!HrStatus.PAYROLL_ITEM_ENABLED.equals(targetStatus)
                && !HrStatus.PAYROLL_ITEM_DISABLED.equals(targetStatus)) {
            throw ErpErrorCode.exception(ErpErrorCode.PAYROLL_ITEM_INVALID,
                    "薪资项状态只能是 ENABLED 或 DISABLED");
        }
        status = targetStatus;
    }

    /**
     * 判断薪资项是否启用。
     *
     * @return 启用时为真
     */
    public boolean enabled() {
        return HrStatus.PAYROLL_ITEM_ENABLED.equals(status);
    }

    /**
     * 校验文本非空。
     *
     * @param value 文本
     * @param field 字段名
     * @return 去空格后的文本
     */
    private static String requireText(String value, String field) {
        if (value == null || value.isBlank()) {
            throw ErpErrorCode.exception(ErpErrorCode.PAYROLL_ITEM_INVALID, field + "不能为空");
        }
        return value.trim();
    }
}
