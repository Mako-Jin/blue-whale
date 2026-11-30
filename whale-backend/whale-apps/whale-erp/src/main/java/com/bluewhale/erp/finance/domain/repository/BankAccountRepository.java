package com.bluewhale.erp.finance.domain.repository;

import com.bluewhale.erp.finance.domain.model.BankAccount;
import com.bluewhale.erp.finance.domain.model.BankAccountQuery;

import java.util.List;
import java.util.Optional;

/**
 * 银行账户仓储。
 *
 * @author BlueWhale
 */
public interface BankAccountRepository {

    /**
     * 分页查询银行账户。
     *
     * @param query 查询条件
     * @return 银行账户列表
     */
    List<BankAccount> page(BankAccountQuery query);

    /**
     * 统计银行账户数量。
     *
     * @param query 查询条件
     * @return 总条数
     */
    long count(BankAccountQuery query);

    /**
     * 按主键查询。
     *
     * @param id 主键
     * @return 银行账户
     */
    Optional<BankAccount> findById(Long id);

    /**
     * 按账户编码查询。
     *
     * @param accountNo 账户编码
     * @return 银行账户
     */
    Optional<BankAccount> findByAccountNo(String accountNo);

    /**
     * 新增银行账户。
     *
     * @param account 银行账户
     */
    void insert(BankAccount account);

    /**
     * 更新银行账户。
     *
     * @param account 银行账户
     */
    void update(BankAccount account);
}
