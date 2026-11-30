package com.bluewhale.erp.hr.infrastructure.persistence.repository;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.bluewhale.erp.hr.domain.model.HrQuery;
import com.bluewhale.erp.hr.domain.model.HrStatus;
import com.bluewhale.erp.hr.domain.model.PayrollItem;
import com.bluewhale.erp.hr.domain.repository.PayrollItemRepository;
import com.bluewhale.erp.hr.infrastructure.persistence.entity.PayrollItemEntity;
import com.bluewhale.erp.hr.infrastructure.persistence.mapper.PayrollItemMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;
import org.springframework.util.StringUtils;

import java.util.List;
import java.util.Optional;

/**
 * 自定义薪资项仓储实现（MyBatis-Plus）。
 *
 * @author BlueWhale
 */
@Repository
@RequiredArgsConstructor
public class PayrollItemRepositoryImpl implements PayrollItemRepository {

    private final PayrollItemMapper payrollItemMapper;

    @Override
    public List<PayrollItem> page(HrQuery query) {
        Page<PayrollItemEntity> page = payrollItemMapper.selectPage(
                new Page<>(Math.max(query.getCurrent(), 1L), Math.max(query.getSize(), 1L)), filter(query));
        return page.getRecords().stream().map(this::toDomain).toList();
    }

    @Override
    public long count(HrQuery query) {
        return payrollItemMapper.selectCount(filter(query));
    }

    @Override
    public Optional<PayrollItem> findById(Long id) {
        return Optional.ofNullable(payrollItemMapper.selectById(id)).map(this::toDomain);
    }

    @Override
    public Optional<PayrollItem> findByCode(String itemCode) {
        return Optional.ofNullable(payrollItemMapper.selectOne(new LambdaQueryWrapper<PayrollItemEntity>()
                .eq(PayrollItemEntity::getItemCode, itemCode)
                .last("limit 1"))).map(this::toDomain);
    }

    @Override
    public List<PayrollItem> listEnabled() {
        return payrollItemMapper.selectList(new LambdaQueryWrapper<PayrollItemEntity>()
                        .eq(PayrollItemEntity::getStatus, HrStatus.PAYROLL_ITEM_ENABLED)
                        .orderByAsc(PayrollItemEntity::getItemCode))
                .stream().map(this::toDomain).toList();
    }

    @Override
    public void insert(PayrollItem item) {
        PayrollItemEntity entity = new PayrollItemEntity();
        fill(entity, item);
        payrollItemMapper.insert(entity);
        item.setId(entity.getId());
    }

    @Override
    public void update(PayrollItem item) {
        PayrollItemEntity entity = new PayrollItemEntity();
        entity.setId(item.getId());
        entity.setStatus(item.getStatus());
        payrollItemMapper.updateById(entity);
    }

    /**
     * 构建查询条件。
     *
     * @param query 查询条件
     * @return Lambda 条件
     */
    private LambdaQueryWrapper<PayrollItemEntity> filter(HrQuery query) {
        LambdaQueryWrapper<PayrollItemEntity> wrapper = new LambdaQueryWrapper<>();
        if (StringUtils.hasText(query.getKeyword())) {
            wrapper.and(w -> w.like(PayrollItemEntity::getItemCode, query.getKeyword())
                    .or().like(PayrollItemEntity::getItemName, query.getKeyword()));
        }
        if (StringUtils.hasText(query.getStatus())) {
            wrapper.eq(PayrollItemEntity::getStatus, query.getStatus());
        }
        return wrapper.orderByAsc(PayrollItemEntity::getItemCode);
    }

    /**
     * 实体转领域模型。
     *
     * @param entity 实体
     * @return 领域模型
     */
    private PayrollItem toDomain(PayrollItemEntity entity) {
        PayrollItem item = new PayrollItem();
        item.setId(entity.getId());
        item.setItemCode(entity.getItemCode());
        item.setItemName(entity.getItemName());
        item.setItemType(entity.getItemType());
        item.setAmount(entity.getAmount());
        item.setStatus(entity.getStatus());
        item.setRemark(entity.getRemark());
        return item;
    }

    /**
     * 领域模型写入实体。
     *
     * @param entity 实体
     * @param item   领域模型
     */
    private void fill(PayrollItemEntity entity, PayrollItem item) {
        entity.setItemCode(item.getItemCode());
        entity.setItemName(item.getItemName());
        entity.setItemType(item.getItemType());
        entity.setAmount(item.getAmount());
        entity.setStatus(item.getStatus());
        entity.setRemark(item.getRemark());
    }
}
