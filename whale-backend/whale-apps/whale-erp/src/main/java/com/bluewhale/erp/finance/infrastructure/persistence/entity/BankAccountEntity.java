package com.bluewhale.erp.finance.infrastructure.persistence.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import com.bluewhale.common.entity.BaseEntity;
import lombok.Data;
import lombok.EqualsAndHashCode;

/**
 * 银行账户实体，对应表 {@code erp_fin_bank_account}。
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("erp_fin_bank_account")
public class BankAccountEntity extends BaseEntity {

    private static final long serialVersionUID = 1L;

    /** 账户编码 */
    private String accountNo;

    /** 账户名称 */
    private String accountName;

    /** 开户行 */
    private String bankName;

    /** 银行账号 */
    private String accountNumber;

    /** 币种 */
    private String currency;

    /** 状态 */
    private String status;

    /** 备注 */
    private String remark;
}
