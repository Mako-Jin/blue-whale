package com.bluewhale.erp.hr.infrastructure.persistence.repository;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.bluewhale.erp.hr.domain.model.HrQuery;
import com.bluewhale.erp.hr.domain.model.HrStatus;
import com.bluewhale.erp.hr.domain.model.LaborContract;
import com.bluewhale.erp.hr.domain.repository.ContractRepository;
import com.bluewhale.erp.hr.infrastructure.persistence.entity.ContractEntity;
import com.bluewhale.erp.hr.infrastructure.persistence.mapper.ContractMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;
import org.springframework.util.StringUtils;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

/**
 * 劳动合同仓储实现（MyBatis-Plus）。
 *
 * @author BlueWhale
 */
@Repository
@RequiredArgsConstructor
public class ContractRepositoryImpl implements ContractRepository {

    private final ContractMapper contractMapper;

    @Override
    public List<LaborContract> page(HrQuery query) {
        Page<ContractEntity> page = contractMapper.selectPage(
                new Page<>(Math.max(query.getCurrent(), 1L), Math.max(query.getSize(), 1L)), filter(query));
        return page.getRecords().stream().map(this::toDomain).toList();
    }

    @Override
    public long count(HrQuery query) {
        return contractMapper.selectCount(filter(query));
    }

    @Override
    public Optional<LaborContract> findById(Long id) {
        return Optional.ofNullable(contractMapper.selectById(id)).map(this::toDomain);
    }

    @Override
    public Optional<LaborContract> findByContractNo(String contractNo) {
        return Optional.ofNullable(contractMapper.selectOne(new LambdaQueryWrapper<ContractEntity>()
                .eq(ContractEntity::getContractNo, contractNo)
                .last("limit 1"))).map(this::toDomain);
    }

    @Override
    public List<LaborContract> listExpiring(LocalDate from, LocalDate to) {
        return contractMapper.selectList(new LambdaQueryWrapper<ContractEntity>()
                        .eq(ContractEntity::getStatus, HrStatus.CONTRACT_ACTIVE)
                        .isNotNull(ContractEntity::getEndDate)
                        .ge(ContractEntity::getEndDate, from)
                        .le(ContractEntity::getEndDate, to)
                        .orderByAsc(ContractEntity::getEndDate)
                        .orderByAsc(ContractEntity::getContractNo))
                .stream().map(this::toDomain).toList();
    }

    @Override
    public void insert(LaborContract contract) {
        ContractEntity entity = new ContractEntity();
        fill(entity, contract);
        contractMapper.insert(entity);
        contract.setId(entity.getId());
    }

    @Override
    public void update(LaborContract contract) {
        ContractEntity entity = new ContractEntity();
        entity.setId(contract.getId());
        fill(entity, contract);
        contractMapper.updateById(entity);
    }

    /**
     * 构建查询条件。
     *
     * @param query 查询条件
     * @return Lambda 条件
     */
    private LambdaQueryWrapper<ContractEntity> filter(HrQuery query) {
        LambdaQueryWrapper<ContractEntity> wrapper = new LambdaQueryWrapper<>();
        if (StringUtils.hasText(query.getKeyword())) {
            wrapper.and(w -> w.like(ContractEntity::getContractNo, query.getKeyword())
                    .or().like(ContractEntity::getEmployeeNo, query.getKeyword())
                    .or().like(ContractEntity::getEmployeeName, query.getKeyword()));
        }
        if (StringUtils.hasText(query.getStatus())) {
            wrapper.eq(ContractEntity::getStatus, query.getStatus());
        }
        if (StringUtils.hasText(query.getEmployeeNo())) {
            wrapper.eq(ContractEntity::getEmployeeNo, query.getEmployeeNo());
        }
        if (query.getFromDate() != null) {
            wrapper.ge(ContractEntity::getEndDate, query.getFromDate());
        }
        if (query.getToDate() != null) {
            wrapper.le(ContractEntity::getEndDate, query.getToDate());
        }
        return wrapper.orderByAsc(ContractEntity::getEndDate)
                .orderByAsc(ContractEntity::getContractNo);
    }

    /**
     * 实体转领域模型。
     *
     * @param entity 实体
     * @return 领域模型
     */
    private LaborContract toDomain(ContractEntity entity) {
        LaborContract contract = new LaborContract();
        contract.setId(entity.getId());
        contract.setContractNo(entity.getContractNo());
        contract.setEmployeeNo(entity.getEmployeeNo());
        contract.setEmployeeName(entity.getEmployeeName());
        contract.setContractType(entity.getContractType());
        contract.setStartDate(entity.getStartDate());
        contract.setEndDate(entity.getEndDate());
        contract.setSignDate(entity.getSignDate());
        contract.setStatus(entity.getStatus());
        contract.setTerminatedDate(entity.getTerminatedDate());
        contract.setTerminationReason(entity.getTerminationReason());
        contract.setRemark(entity.getRemark());
        contract.setAttachmentUrl(entity.getAttachmentUrl());
        return contract;
    }

    /**
     * 领域模型写入实体。
     *
     * @param entity   实体
     * @param contract 领域模型
     */
    private void fill(ContractEntity entity, LaborContract contract) {
        entity.setContractNo(contract.getContractNo());
        entity.setEmployeeNo(contract.getEmployeeNo());
        entity.setEmployeeName(contract.getEmployeeName());
        entity.setContractType(contract.getContractType());
        entity.setStartDate(contract.getStartDate());
        entity.setEndDate(contract.getEndDate());
        entity.setSignDate(contract.getSignDate());
        entity.setStatus(contract.getStatus());
        entity.setTerminatedDate(contract.getTerminatedDate());
        entity.setTerminationReason(contract.getTerminationReason());
        entity.setRemark(contract.getRemark());
        entity.setAttachmentUrl(contract.getAttachmentUrl());
    }
}
