package com.bluewhale.mes.masterdata.service.impl;

import com.bluewhale.mes.common.scope.MesDataScope;
import com.bluewhale.mes.common.scope.MesVisibleOrg;
import com.bluewhale.mes.config.MesDataScopeProperties;
import com.bluewhale.mes.masterdata.entity.MesProductionLine;
import com.bluewhale.mes.masterdata.entity.MesTeam;
import com.bluewhale.mes.masterdata.entity.MesWorkCenter;
import com.bluewhale.mes.masterdata.entity.MesWorkshop;
import com.bluewhale.mes.masterdata.mapper.MesProductionLineMapper;
import com.bluewhale.mes.masterdata.mapper.MesTeamMapper;
import com.bluewhale.mes.masterdata.mapper.MesWorkCenterMapper;
import com.bluewhale.mes.masterdata.mapper.MesWorkshopMapper;
import com.baomidou.mybatisplus.core.MybatisConfiguration;
import com.baomidou.mybatisplus.core.metadata.TableInfoHelper;
import org.apache.ibatis.builder.MapperBuilderAssistant;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

/**
 * 组织范围展开测试。
 *
 * <p>核心口径：部门只映射到车间，产线/工作中心/班组由车间派生；
 * 未绑定部门的车间对受限范围不可见（宁紧勿松）。</p>
 *
 * @author BlueWhale
 */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class MesOrgScopeProviderImplTest {

    @Mock
    private MesWorkshopMapper workshopMapper;

    @Mock
    private MesProductionLineMapper lineMapper;

    @Mock
    private MesWorkCenterMapper workCenterMapper;

    @Mock
    private MesTeamMapper teamMapper;

    @Mock
    private MesDataScopeProperties properties;

    @InjectMocks
    private MesOrgScopeProviderImpl provider;

    @BeforeAll
    static void initTableInfo() {
        MybatisConfiguration configuration = new MybatisConfiguration();
        MapperBuilderAssistant assistant = new MapperBuilderAssistant(configuration, "");
        for (Class<?> type : List.of(MesWorkshop.class, MesProductionLine.class, MesWorkCenter.class,
                MesTeam.class)) {
            TableInfoHelper.initTableInfo(assistant, type);
        }
    }

    @Test
    @DisplayName("全量范围直接放行，不查主数据")
    void allScopeShouldShortCircuit() {
        MesVisibleOrg org = provider.resolve(MesDataScope.all(9L));

        assertTrue(org.isAll());
    }

    @Test
    @DisplayName("无部门归属展开为空车间")
    void selfScopeShouldBeEmpty() {
        assertTrue(provider.resolve(MesDataScope.self(9L)).getWorkCenterIds().isEmpty());
        assertFalse(provider.resolve(MesDataScope.self(9L)).isAll());
    }

    @Test
    @DisplayName("部门命中车间后，产线/工作中心/班组按车间派生")
    void departmentShouldExpandThroughWorkshop() {
        stubMasterData();
        when(properties.getOrgCacheTtlSeconds()).thenReturn(60L);

        MesVisibleOrg org = provider.resolve(
                MesDataScope.of(9L, 100L, List.of(100L), MesDataScope.Level.DEPT));

        assertFalse(org.isAll());
        assertEquals(List.of(1L), List.copyOf(org.getWorkshopIds()));
        assertEquals(List.of(11L), List.copyOf(org.getLineIds()));
        assertEquals(List.of(21L), List.copyOf(org.getWorkCenterIds()));
        assertEquals(List.of(31L), List.copyOf(org.getTeamIds()));
    }

    @Test
    @DisplayName("部门没有对应车间时为空范围，不会退化成全量")
    void unmatchedDepartmentShouldBeEmpty() {
        stubMasterData();
        when(properties.getOrgCacheTtlSeconds()).thenReturn(60L);

        MesVisibleOrg org = provider.resolve(
                MesDataScope.of(9L, 999L, List.of(999L), MesDataScope.Level.DEPT));

        assertFalse(org.isAll());
        assertTrue(org.getWorkshopIds().isEmpty());
    }

    @Test
    @DisplayName("未绑定部门的车间对受限范围不可见")
    void workshopWithoutDepartmentShouldBeInvisible() {
        stubMasterData();
        when(properties.getOrgCacheTtlSeconds()).thenReturn(60L);

        MesVisibleOrg org = provider.resolve(
                MesDataScope.of(9L, 100L, List.of(100L), MesDataScope.Level.DEPT));

        assertFalse(org.getWorkshopIds().contains(2L));
    }

    /**
     * 布置主数据：车间 1 归部门 100（含产线 11、工作中心 21、班组 31），车间 2 未绑定部门。
     */
    private void stubMasterData() {
        MesWorkshop first = new MesWorkshop();
        first.setId(1L);
        first.setDeptId(100L);
        MesWorkshop second = new MesWorkshop();
        second.setId(2L);
        when(workshopMapper.selectList(any())).thenReturn(List.of(first, second));

        MesProductionLine line = new MesProductionLine();
        line.setId(11L);
        line.setWorkshopId(1L);
        MesProductionLine otherLine = new MesProductionLine();
        otherLine.setId(12L);
        otherLine.setWorkshopId(2L);
        when(lineMapper.selectList(any())).thenReturn(List.of(line, otherLine));

        MesWorkCenter center = new MesWorkCenter();
        center.setId(21L);
        center.setWorkshopId(1L);
        MesWorkCenter otherCenter = new MesWorkCenter();
        otherCenter.setId(22L);
        otherCenter.setWorkshopId(2L);
        when(workCenterMapper.selectList(any())).thenReturn(List.of(center, otherCenter));

        MesTeam team = new MesTeam();
        team.setId(31L);
        team.setWorkshopId(1L);
        MesTeam otherTeam = new MesTeam();
        otherTeam.setId(32L);
        otherTeam.setWorkshopId(2L);
        when(teamMapper.selectList(any())).thenReturn(List.of(team, otherTeam));
    }
}
