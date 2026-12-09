package com.bluewhale.farm.infrastructure.persistence.repository;

import com.bluewhale.farm.domain.model.PlayerFarm;
import com.bluewhale.farm.domain.model.Plot;
import com.bluewhale.farm.infrastructure.persistence.entity.FarmPlotEntity;
import com.bluewhale.farm.infrastructure.persistence.entity.FarmProfileEntity;
import com.bluewhale.farm.infrastructure.persistence.mapper.FarmPlotMapper;
import com.bluewhale.farm.infrastructure.persistence.mapper.FarmProfileMapper;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.Mockito;

import java.time.LocalDateTime;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * 农场仓储单测：菜畦槽位的逻辑删除与再次播种。
 *
 * @author BlueWhale
 */
class PlayerFarmRepositoryImplTest {

    private final FarmProfileMapper profileMapper = Mockito.mock(FarmProfileMapper.class);

    private final FarmPlotMapper plotMapper = Mockito.mock(FarmPlotMapper.class);

    private final PlayerFarmRepositoryImpl repository =
            new PlayerFarmRepositoryImpl(profileMapper, plotMapper);

    /**
     * 构造一个可保存的农场。
     *
     * @return 农场
     */
    private PlayerFarm farm() {
        when(profileMapper.update(any(FarmProfileEntity.class), any())).thenReturn(1);
        PlayerFarm farm = PlayerFarm.empty(9L);
        farm.setId(100L);
        farm.setVersion(2);
        return farm;
    }

    @Test
    @DisplayName("收获清地走逻辑删除，保留行供下一季恢复")
    void shouldLogicallyDeleteEmptiedPlot() {
        PlayerFarm farm = farm();
        Plot plot = new Plot();
        plot.setId(88L);
        plot.setIndex(0);
        farm.getPlots().set(0, plot);

        assertTrue(repository.save(farm, 1L));
        verify(plotMapper).deleteById(88L);
        verify(plotMapper, never()).restore(any(FarmPlotEntity.class));
    }

    @Test
    @DisplayName("再次播种恢复同槽位逻辑删除行，避免唯一键冲突")
    void shouldRestoreSoftDeletedPlotOnReplant() {
        PlayerFarm farm = farm();
        FarmPlotEntity existing = new FarmPlotEntity();
        existing.setId(88L);
        existing.setUserId(9L);
        existing.setPlotIndex(3);
        when(plotMapper.findAnyBySlot(9L, 3)).thenReturn(existing);

        Plot plot = new Plot();
        plot.setIndex(3);
        plot.setCropCode("qingcai");
        plot.setPlantedAt(LocalDateTime.now());
        plot.setVersion(2L);
        farm.getPlots().set(3, plot);

        assertTrue(repository.save(farm, 1L));
        ArgumentCaptor<FarmPlotEntity> captor = ArgumentCaptor.forClass(FarmPlotEntity.class);
        verify(plotMapper).restore(captor.capture());
        verify(plotMapper, never()).insert(any(FarmPlotEntity.class));
        assertEquals(88L, captor.getValue().getId());
        assertEquals("qingcai", captor.getValue().getCropCode());
        assertEquals(88L, plot.getId());
    }
}
