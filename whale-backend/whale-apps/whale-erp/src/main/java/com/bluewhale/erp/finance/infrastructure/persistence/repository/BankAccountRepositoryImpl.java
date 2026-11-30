package com.bluewhale.erp.finance.infrastructure.persistence.repository;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.bluewhale.erp.finance.domain.model.BankAccount;
import com.bluewhale.erp.finance.domain.model.BankAccountQuery;
import com.bluewhale.erp.finance.domain.repository.BankAccountRepository;
import com.bluewhale.erp.finance.infrastructure.persistence.entity.BankAccountEntity;
import com.bluewhale.erp.finance.infrastructure.persistence.mapper.BankAccountMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;
import org.springframework.util.StringUtils;

import java.util.List;
import java.util.Optional;

/**
 * 银行账户仓储实现（MyBatis-Plus）。
 *
 * @author BlueWhale
 */
@Repository
@RequiredArgsConstructor
public class BankAccountRepositoryImpl implements BankAccountRepository {

    private final BankAccountMapper bankAccountMapper;

    @Override
    public List<BankAccount> page(BankAccountQuery query) {
        Page<BankAccountEntity> page = bankAccountMapper.selectPage(
                new Page<>(Math.max(query.getCurrent(), 1L), Math.max(query.getSize(), 1L)),
                filter(query));
        return page.getRecords().stream().map(this::toDomain).toList();
    }

    @Override
    public long count(BankAccountQuery query) {
        return bankAccountMapper.selectCount(filter(query));
    }

    @Override
    public Optional<BankAccount> findById(Long id) {
        return Optional.ofNullable(bankAccountMapper.selectById(id)).map(this::toDomain);
    }

    @Override
    public Optional<BankAccount> findByAccountNo(String accountNo) {
        return Optional.ofNullable(bankAccountMapper.selectOne(new LambdaQueryWrapper<BankAccountEntity>()
                .eq(BankAccountEntity::getAccountNo, accountNo)
                .last("limit 1"))).map(this::toDomain);
    }

    @Override
    public void insert(BankAccount account) {
        BankAccountEntity entity = new BankAccountEntity();
        fill(entity, account);
        bankAccountMapper.insert(entity);
        account.setId(entity.getId());
    }

    @Override
    public void update(BankAccount account) {
        BankAccountEntity entity = new BankAccountEntity();
        entity.setId(account.getId());
        fill(entity, account);
        bankAccountMapper.updateById(entity);
    }

    /**
     * 构建查询条件。
     *
     * @param query 查询条件
     * @return Lambda 条件
     */
    private LambdaQueryWrapper<BankAccountEntity> filter(BankAccountQuery query) {
        LambdaQueryWrapper<BankAccountEntity> wrapper = new LambdaQueryWrapper<>();
        if (StringUtils.hasText(query.getKeyword())) {
            wrapper.and(w -> w.like(BankAccountEntity::getAccountNo, query.getKeyword())
                    .or().like(BankAccountEntity::getAccountName, query.getKeyword())
                    .or().like(BankAccountEntity::getBankName, query.getKeyword()));
        }
        if (StringUtils.hasText(query.getStatus())) {
            wrapper.eq(BankAccountEntity::getStatus, query.getStatus());
        }
        return wrapper.orderByAsc(BankAccountEntity::getAccountNo);
    }

    /**
     * 实体转领域模型。
     *
     * @param entity 实体
     * @return 领域模型
     */
    private BankAccount toDomain(BankAccountEntity entity) {
        BankAccount account = new BankAccount();
        account.setId(entity.getId());
        account.setAccountNo(entity.getAccountNo());
        account.setAccountName(entity.getAccountName());
        account.setBankName(entity.getBankName());
        account.setAccountNumber(entity.getAccountNumber());
        account.setCurrency(entity.getCurrency());
        account.setStatus(entity.getStatus());
        account.setRemark(entity.getRemark());
        return account;
    }

    /**
     * 领域模型写入实体。
     *
     * @param entity  实体
     * @param account 领域模型
     */
    private void fill(BankAccountEntity entity, BankAccount account) {
        entity.setAccountNo(account.getAccountNo());
        entity.setAccountName(account.getAccountName());
        entity.setBankName(account.getBankName());
        entity.setAccountNumber(account.getAccountNumber());
        entity.setCurrency(account.getCurrency());
        entity.setStatus(account.getStatus());
        entity.setRemark(account.getRemark());
    }
}
