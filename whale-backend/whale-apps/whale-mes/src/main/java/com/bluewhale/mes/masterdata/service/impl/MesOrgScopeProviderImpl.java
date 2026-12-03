package com.bluewhale.mes.masterdata.service.impl;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.bluewhale.common.tenant.TenantContext;
import com.bluewhale.mes.common.scope.MesDataScope;
import com.bluewhale.mes.common.scope.MesOrgScopeProvider;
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
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

/**
 * 组织范围展开实现：部门集合 → 车间 → 产线 / 工作中心 / 班组。
 *
 * <p>只认一个映射点：{@code mes_md_workshop.dept_id}。产线、工作中心、班组都挂在车间下，
 * 由车间派生，避免同一份组织调整要在四个层级各维护一遍。</p>
 *
 * <p>全量主数据索引按租户缓存 {@code whale.mes.data-scope.org-cache-ttl-seconds} 秒：
 * 车间/产线/工作中心/班组都是几十行量级的配置数据，每个请求查四次库不值得；
 * 增删改主数据时由主数据服务显式失效，配置类变更无需等 TTL 到期。</p>
 *
 * @author BlueWhale
 */
@Service
@RequiredArgsConstructor
public class MesOrgScopeProviderImpl implements MesOrgScopeProvider {

    private final MesWorkshopMapper workshopMapper;

    private final MesProductionLineMapper lineMapper;

    private final MesWorkCenterMapper workCenterMapper;

    private final MesTeamMapper teamMapper;

    private final MesDataScopeProperties properties;

    /** 按租户缓存的组织索引 */
    private final Map<Long, CacheEntry> cache = new ConcurrentHashMap<>();

    @Override
    public MesVisibleOrg resolve(MesDataScope scope) {
        if (scope == null || scope.all()) {
            return MesVisibleOrg.all();
        }
        Set<Long> deptIds = scope.getDeptIds();
        if (deptIds.isEmpty()) {
            return MesVisibleOrg.none();
        }
        OrgIndex index = index();
        Set<Long> workshopIds = new LinkedHashSet<>();
        for (Map.Entry<Long, Long> entry : index.workshopDept.entrySet()) {
            if (entry.getValue() != null && deptIds.contains(entry.getValue())) {
                workshopIds.add(entry.getKey());
            }
        }
        if (workshopIds.isEmpty()) {
            return MesVisibleOrg.none();
        }
        return MesVisibleOrg.of(workshopIds,
                children(index.lineWorkshop, workshopIds),
                children(index.centerWorkshop, workshopIds),
                children(index.teamWorkshop, workshopIds));
    }

    /**
     * 使当前租户的组织索引失效（主数据增删改后调用）。
     */
    public void evict() {
        cache.remove(tenantId());
    }

    /**
     * 取组织索引（带租户级 TTL 缓存）。
     *
     * @return 索引
     */
    private OrgIndex index() {
        Long tenantId = tenantId();
        long now = System.currentTimeMillis();
        CacheEntry cached = cache.get(tenantId);
        if (cached != null && cached.expiresAt > now) {
            return cached.index;
        }
        OrgIndex loaded = load();
        long ttlSeconds = properties.getOrgCacheTtlSeconds();
        if (ttlSeconds > 0) {
            cache.put(tenantId, new CacheEntry(loaded, now + ttlSeconds * 1000L));
        }
        return loaded;
    }

    /**
     * 读取当前租户的全部主数据层级关系。
     *
     * @return 索引
     */
    private OrgIndex load() {
        Map<Long, Long> workshopDept = new HashMap<>();
        for (MesWorkshop workshop : workshopMapper.selectList(
                new LambdaQueryWrapper<MesWorkshop>().select(MesWorkshop::getId, MesWorkshop::getDeptId))) {
            workshopDept.put(workshop.getId(), workshop.getDeptId());
        }
        Map<Long, Long> lineWorkshop = new HashMap<>();
        for (MesProductionLine line : lineMapper.selectList(
                new LambdaQueryWrapper<MesProductionLine>().select(MesProductionLine::getId,
                        MesProductionLine::getWorkshopId))) {
            lineWorkshop.put(line.getId(), line.getWorkshopId());
        }
        Map<Long, Long> centerWorkshop = new HashMap<>();
        for (MesWorkCenter center : workCenterMapper.selectList(
                new LambdaQueryWrapper<MesWorkCenter>().select(MesWorkCenter::getId,
                        MesWorkCenter::getWorkshopId))) {
            centerWorkshop.put(center.getId(), center.getWorkshopId());
        }
        Map<Long, Long> teamWorkshop = new HashMap<>();
        for (MesTeam team : teamMapper.selectList(
                new LambdaQueryWrapper<MesTeam>().select(MesTeam::getId, MesTeam::getWorkshopId))) {
            teamWorkshop.put(team.getId(), team.getWorkshopId());
        }
        return new OrgIndex(workshopDept, lineWorkshop, centerWorkshop, teamWorkshop);
    }

    /**
     * 取属于给定车间的子级 ID。
     *
     * @param parentByChild 子级 → 车间的映射
     * @param workshopIds 车间集合
     * @return 子级 ID 集合
     */
    private Set<Long> children(Map<Long, Long> parentByChild, Set<Long> workshopIds) {
        Set<Long> ids = new LinkedHashSet<>();
        for (Map.Entry<Long, Long> entry : parentByChild.entrySet()) {
            if (entry.getValue() != null && workshopIds.contains(entry.getValue())) {
                ids.add(entry.getKey());
            }
        }
        return ids;
    }

    /**
     * 当前租户 ID。
     *
     * @return 租户 ID；无上下文时为默认租户
     */
    private Long tenantId() {
        Long tenantId = TenantContext.get();
        return tenantId == null ? TenantContext.DEFAULT_TENANT_ID : tenantId;
    }

    /**
     * 组织索引快照。
     *
     * @param workshopDept 车间 → 部门
     * @param lineWorkshop 产线 → 车间
     * @param centerWorkshop 工作中心 → 车间
     * @param teamWorkshop 班组 → 车间
     */
    private record OrgIndex(Map<Long, Long> workshopDept, Map<Long, Long> lineWorkshop,
                            Map<Long, Long> centerWorkshop, Map<Long, Long> teamWorkshop) {
    }

    /**
     * 缓存条目。
     *
     * @param index 组织索引
     * @param expiresAt 过期时间戳（毫秒）
     */
    private record CacheEntry(OrgIndex index, long expiresAt) {
    }
}
