package com.bluewhale.farm.infrastructure.persistence.repository;

import com.bluewhale.farm.infrastructure.persistence.entity.FarmHelpLogEntity;
import com.bluewhale.farm.infrastructure.persistence.entity.FarmStealLogEntity;
import com.bluewhale.farm.infrastructure.persistence.mapper.FarmHelpLogMapper;
import com.bluewhale.farm.infrastructure.persistence.mapper.FarmStealLogMapper;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import org.springframework.dao.DuplicateKeyException;

import java.time.LocalDateTime;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

/**
 * 跨玩家拜访日志仓储单测：唯一键幂等与每日次数读取。
 *
 * @author BlueWhale
 */
class FarmVisitRepositoryImplTest {

    private final FarmHelpLogMapper helpLogMapper = Mockito.mock(FarmHelpLogMapper.class);

    private final FarmStealLogMapper stealLogMapper = Mockito.mock(FarmStealLogMapper.class);

    private final FarmVisitRepositoryImpl repository =
            new FarmVisitRepositoryImpl(helpLogMapper, stealLogMapper);

    @Test
    @DisplayName("帮浇日志唯一键冲突返回 false")
    void duplicateHelpShouldReturnFalse() {
        when(helpLogMapper.insert(any(FarmHelpLogEntity.class)))
                .thenThrow(new DuplicateKeyException("duplicate"));

        assertFalse(repository.tryRecordHelp(9L, 7L, 0, "qingcai", LocalDateTime.now()));
    }

    @Test
    @DisplayName("偷菜日志首次写入返回 true")
    void firstStealShouldReturnTrue() {
        when(stealLogMapper.insert(any(FarmStealLogEntity.class))).thenReturn(1);

        assertTrue(repository.tryRecordSteal(9L, 7L, 0, "qingcai", LocalDateTime.now(), 1));
    }

    @Test
    @DisplayName("每日次数读取映射为整数")
    void countsShouldBeMapped() {
        when(helpLogMapper.selectCount(any())).thenReturn(3L);
        when(stealLogMapper.selectCount(any())).thenReturn(5L);

        assertEquals(3, repository.countHelps(7L, LocalDateTime.now()));
        assertEquals(5, repository.countSteals(7L, LocalDateTime.now()));
    }
}
