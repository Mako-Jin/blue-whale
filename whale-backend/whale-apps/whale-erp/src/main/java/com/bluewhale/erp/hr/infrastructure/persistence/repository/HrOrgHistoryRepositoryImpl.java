package com.bluewhale.erp.hr.infrastructure.persistence.repository;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.bluewhale.erp.hr.domain.model.OrgHistory;
import com.bluewhale.erp.hr.domain.repository.HrOrgHistoryRepository;
import com.bluewhale.erp.hr.infrastructure.persistence.entity.OrgHistoryEntity;
import com.bluewhale.erp.hr.infrastructure.persistence.mapper.OrgHistoryMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;

import java.util.List;

/**
 * 组织历史版本仓储实现（MyBatis-Plus）。
 *
 * @author BlueWhale
 */
@Repository
@RequiredArgsConstructor
public class HrOrgHistoryRepositoryImpl implements HrOrgHistoryRepository {

    private final OrgHistoryMapper orgHistoryMapper;

    @Override
    public void append(OrgHistory history) {
        OrgHistoryEntity entity = new OrgHistoryEntity();
        entity.setOrgCode(history.getOrgCode());
        entity.setChangeType(history.getChangeType());
        entity.setName(history.getName());
        entity.setParentCode(history.getParentCode());
        entity.setManager(history.getManager());
        entity.setStatus(history.getStatus());
        entity.setRemark(history.getRemark());
        entity.setChangedAt(history.getChangedAt());
        orgHistoryMapper.insert(entity);
        history.setId(entity.getId());
    }

    @Override
    public List<OrgHistory> listByOrg(String orgCode) {
        return orgHistoryMapper.selectList(new LambdaQueryWrapper<OrgHistoryEntity>()
                        .eq(OrgHistoryEntity::getOrgCode, orgCode)
                        .orderByDesc(OrgHistoryEntity::getChangedAt)
                        .orderByDesc(OrgHistoryEntity::getId))
                .stream().map(this::toDomain).toList();
    }

    /**
     * 实体转领域模型。
     *
     * @param entity 实体
     * @return 领域模型
     */
    private OrgHistory toDomain(OrgHistoryEntity entity) {
        OrgHistory history = new OrgHistory();
        history.setId(entity.getId());
        history.setOrgCode(entity.getOrgCode());
        history.setChangeType(entity.getChangeType());
        history.setName(entity.getName());
        history.setParentCode(entity.getParentCode());
        history.setManager(entity.getManager());
        history.setStatus(entity.getStatus());
        history.setRemark(entity.getRemark());
        history.setChangedAt(entity.getChangedAt());
        return history;
    }
}
