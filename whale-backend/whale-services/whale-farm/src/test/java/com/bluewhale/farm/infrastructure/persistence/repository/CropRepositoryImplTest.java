package com.bluewhale.farm.infrastructure.persistence.repository;

import com.bluewhale.farm.domain.model.Crop;
import com.bluewhale.farm.infrastructure.persistence.entity.CropEntity;
import com.bluewhale.farm.infrastructure.persistence.mapper.CropMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * 作物目录仓储单测：实体 / 领域映射与 CRUD 转发。
 *
 * @author BlueWhale
 */
class CropRepositoryImplTest {

    private CropMapper cropMapper;

    private CropRepositoryImpl repository;

    /**
     * 构造 mock Mapper 与仓储实现。
     */
    @BeforeEach
    void setUp() {
        cropMapper = Mockito.mock(CropMapper.class);
        repository = new CropRepositoryImpl(cropMapper);
    }

    @Test
    @DisplayName("查询列表映射完整字段")
    void listShouldMapFields() {
        CropEntity entity = entity();
        when(cropMapper.selectList(any())).thenReturn(List.of(entity));

        List<Crop> crops = repository.listAll();

        assertEquals(1, crops.size());
        Crop crop = crops.get(0);
        assertEquals("qingcai", crop.getCropCode());
        assertEquals(180, crop.getGrowSeconds());
        assertTrue(crop.isEnabled());
        assertFalse(repository.listEnabled().isEmpty());
    }

    @Test
    @DisplayName("空字段按默认值映射")
    void nullFieldsShouldUseDefaults() {
        CropEntity entity = new CropEntity();
        entity.setId(1L);
        entity.setCropCode("empty");
        when(cropMapper.selectOne(any())).thenReturn(entity);

        Crop crop = repository.findByCode("empty").orElseThrow();

        assertEquals(0, crop.getSeason());
        assertEquals(0, crop.getGrowSeconds());
        assertEquals(0, crop.getWaterBoost());
        assertEquals(0, crop.getYieldAmount());
        assertFalse(crop.isEnabled());
        assertEquals(0, crop.getSortNo());
    }

    @Test
    @DisplayName("按编码 / 主键查询与缺失分支")
    void findShouldReturnEmptyWhenAbsent() {
        when(cropMapper.selectOne(any())).thenReturn(null);
        when(cropMapper.selectById(9L)).thenReturn(null);

        assertTrue(repository.findByCode("none").isEmpty());
        assertTrue(repository.findById(9L).isEmpty());
    }

    @Test
    @DisplayName("新增回填主键，更新与删除转发 Mapper")
    void writeOperationsShouldDelegate() {
        Mockito.doAnswer(invocation -> {
            CropEntity entity = invocation.getArgument(0);
            entity.setId(88L);
            entity.setCreateTime(LocalDateTime.now());
            entity.setUpdateTime(LocalDateTime.now());
            return 1;
        }).when(cropMapper).insert(any(CropEntity.class));
        when(cropMapper.selectById(88L)).thenReturn(entityWithId(88L));

        Crop crop = new Crop();
        crop.setCropCode("qingcai");
        crop.setNameZh("青菜");
        crop.setNameEn("Greens");
        crop.setSeason(0);
        crop.setGrowSeconds(180);
        crop.setWaterBoost(0.4);
        crop.setYieldAmount(2);
        crop.setLeafColor("#6f9a45");
        crop.setRipeColor("#a8c95a");
        crop.setEnabled(true);
        crop.setSortNo(1);
        repository.insert(crop);
        assertEquals(88L, crop.getId());
        Optional<Crop> loaded = repository.findById(88L);
        assertEquals("青菜", loaded.orElseThrow().getNameZh());

        repository.update(crop);
        repository.deleteById(88L);

        verify(cropMapper).insert(any(CropEntity.class));
        verify(cropMapper).updateById(any(CropEntity.class));
        verify(cropMapper).deleteById(88L);
    }

    /**
     * 构造完整实体。
     *
     * @return 实体
     */
    private CropEntity entity() {
        return entityWithId(1L);
    }

    /**
     * 构造指定主键的完整实体。
     *
     * @param id 主键
     * @return 实体
     */
    private CropEntity entityWithId(Long id) {
        CropEntity entity = new CropEntity();
        entity.setId(id);
        entity.setCropCode("qingcai");
        entity.setNameZh("青菜");
        entity.setNameEn("Greens");
        entity.setSeason(0);
        entity.setGrowSeconds(180);
        entity.setWaterBoost(0.4);
        entity.setYieldAmount(2);
        entity.setLeafColor("#6f9a45");
        entity.setRipeColor("#a8c95a");
        entity.setEnabled(1);
        entity.setSortNo(1);
        entity.setDescription("春季主作物");
        entity.setCreateTime(LocalDateTime.now());
        entity.setUpdateTime(LocalDateTime.now());
        return entity;
    }
}
