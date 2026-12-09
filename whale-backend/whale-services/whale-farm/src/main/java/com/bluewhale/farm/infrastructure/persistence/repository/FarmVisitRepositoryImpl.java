package com.bluewhale.farm.infrastructure.persistence.repository;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.bluewhale.farm.domain.repository.FarmVisitRepository;
import com.bluewhale.farm.infrastructure.persistence.entity.FarmHelpLogEntity;
import com.bluewhale.farm.infrastructure.persistence.entity.FarmStealLogEntity;
import com.bluewhale.farm.infrastructure.persistence.mapper.FarmHelpLogMapper;
import com.bluewhale.farm.infrastructure.persistence.mapper.FarmStealLogMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;

/**
 * 跨玩家拜访记录实现（MyBatis-Plus）。
 *
 * <p>唯一键冲突是正常的业务幂等信号（同一访客重复帮浇 / 偷菜），
 * 这里捕获后返回 {@code false}，由应用层转成具体业务错误码。</p>
 *
 * @author BlueWhale
 */
@Repository
@RequiredArgsConstructor
public class FarmVisitRepositoryImpl implements FarmVisitRepository {

    private final FarmHelpLogMapper helpLogMapper;

    private final FarmStealLogMapper stealLogMapper;

    @Override
    public boolean tryRecordHelp(Long ownerId, Long visitorId, int plotIndex, String cropCode,
                                 LocalDateTime plantedAt) {
        FarmHelpLogEntity entity = new FarmHelpLogEntity();
        entity.setOwnerId(ownerId);
        entity.setVisitorId(visitorId);
        entity.setPlotIndex(plotIndex);
        entity.setCropCode(cropCode);
        entity.setPlantedAt(plantedAt);
        try {
            helpLogMapper.insert(entity);
            return true;
        } catch (DuplicateKeyException exception) {
            return false;
        }
    }

    @Override
    public boolean tryRecordSteal(Long ownerId, Long visitorId, int plotIndex, String cropCode,
                                  LocalDateTime plantedAt, int amount) {
        FarmStealLogEntity entity = new FarmStealLogEntity();
        entity.setOwnerId(ownerId);
        entity.setVisitorId(visitorId);
        entity.setPlotIndex(plotIndex);
        entity.setCropCode(cropCode);
        entity.setPlantedAt(plantedAt);
        entity.setAmount(amount);
        try {
            stealLogMapper.insert(entity);
            return true;
        } catch (DuplicateKeyException exception) {
            return false;
        }
    }

    @Override
    public int countHelps(Long visitorId, LocalDateTime since) {
        Long count = helpLogMapper.selectCount(new LambdaQueryWrapper<FarmHelpLogEntity>()
                .eq(FarmHelpLogEntity::getVisitorId, visitorId)
                .ge(FarmHelpLogEntity::getCreateTime, since));
        return count == null ? 0 : count.intValue();
    }

    @Override
    public int countSteals(Long visitorId, LocalDateTime since) {
        Long count = stealLogMapper.selectCount(new LambdaQueryWrapper<FarmStealLogEntity>()
                .eq(FarmStealLogEntity::getVisitorId, visitorId)
                .ge(FarmStealLogEntity::getCreateTime, since));
        return count == null ? 0 : count.intValue();
    }
}
