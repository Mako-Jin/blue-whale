package com.bluewhale.auth.infrastructure.persistence.repository;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.bluewhale.auth.domain.aggregate.ResourceAggregate;
import com.bluewhale.auth.domain.repository.ResourceRepository;
import com.bluewhale.auth.infrastructure.persistence.assembler.ResourcePersistenceAssembler;
import com.bluewhale.auth.infrastructure.persistence.mapper.SysApiDocSettingMapper;
import com.bluewhale.auth.infrastructure.persistence.mapper.SysResourceMapper;
import com.bluewhale.auth.infrastructure.persistence.mapper.SysResourcePermissionMapper;
import com.bluewhale.auth.infrastructure.persistence.po.SysApiDocSettingPo;
import com.bluewhale.auth.infrastructure.persistence.po.SysResourcePermissionPo;
import com.bluewhale.auth.infrastructure.persistence.po.SysResourcePo;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Repository;
import org.springframework.util.StringUtils;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.TreeMap;
import java.util.stream.Collectors;

/**
 * {@link ResourceRepository} 的 MyBatis-Plus 实现。
 *
 * @author BlueWhale
 */
@Repository
@RequiredArgsConstructor
public class ResourceRepositoryImpl implements ResourceRepository {

    private final SysResourceMapper resourceMapper;
    private final SysResourcePermissionMapper resourcePermissionMapper;
    private final SysApiDocSettingMapper apiDocSettingMapper;

    /**
     * 分页查询资源
     *
     * @param current 当前页码
     * @param size 每页条数
     * @param serviceName 服务名精确过滤（可空）
     * @param resourceType 资源类型精确过滤（可空）
     * @param accessMode 治理状态精确过滤（可空）
     * @param visibility 可见级别精确过滤（可空）
     * @param keyword 关键字（可空）
     * @return 资源分页结果
     */
    @Override
    public ResourcePage page(long current, long size, String serviceName, String resourceType, String accessMode,
                             String visibility, String keyword) {
        LambdaQueryWrapper<SysResourcePo> wrapper = new LambdaQueryWrapper<>();
        wrapper.eq(StringUtils.hasText(serviceName), SysResourcePo::getServiceName, trim(serviceName));
        wrapper.eq(StringUtils.hasText(resourceType), SysResourcePo::getResourceType, trim(resourceType));
        wrapper.eq(StringUtils.hasText(accessMode), SysResourcePo::getAccessMode, trim(accessMode));
        wrapper.eq(StringUtils.hasText(visibility), SysResourcePo::getVisibility, trim(visibility));
        if (StringUtils.hasText(keyword)) {
            // LIKE 关键字转义反斜杠/百分号/下划线，防止通配符被当作模式展开
            String escaped = keyword.trim().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
            wrapper.and(w -> w.like(SysResourcePo::getResourceKey, escaped)
                    .or().like(SysResourcePo::getResourceName, escaped)
                    .or().like(SysResourcePo::getPathPattern, escaped));
        }
        wrapper.orderByAsc(SysResourcePo::getServiceName)
                .orderByAsc(SysResourcePo::getResourceType)
                .orderByAsc(SysResourcePo::getResourceKey);
        Page<SysResourcePo> page = resourceMapper.selectPage(Page.of(current, size), wrapper);
        Map<Long, List<String>> permMap = loadPermMap(page.getRecords().stream().map(SysResourcePo::getId).toList());
        List<ResourceAggregate> records = page.getRecords().stream()
                .map(po -> ResourcePersistenceAssembler.toDomain(po, permMap.getOrDefault(po.getId(), List.of())))
                .toList();
        return new ResourcePage(records, page.getTotal());
    }

    /**
     * 按主键查询（含绑定权限码）
     *
     * @param id 主键
     * @return 资源聚合；不存在时返回空
     */
    @Override
    public Optional<ResourceAggregate> findById(Long id) {
        SysResourcePo po = resourceMapper.selectById(id);
        if (po == null) {
            return Optional.empty();
        }
        return Optional.of(ResourcePersistenceAssembler.toDomain(po, loadPermCodes(id)));
    }

    /**
     * 按资源键查询（含绑定权限码）
     *
     * @param resourceKey 资源键
     * @return 资源聚合；不存在时返回空
     */
    @Override
    public Optional<ResourceAggregate> findByKey(String resourceKey) {
        SysResourcePo po = resourceMapper.selectOne(new LambdaQueryWrapper<SysResourcePo>()
                .eq(SysResourcePo::getResourceKey, resourceKey));
        if (po == null) {
            return Optional.empty();
        }
        return Optional.of(ResourcePersistenceAssembler.toDomain(po, loadPermCodes(po.getId())));
    }

    /**
     * 保存资源并同步权限绑定
     *
     * @param resource 资源聚合
     * @return 保存后的资源聚合
     */
    @Override
    public ResourceAggregate save(ResourceAggregate resource) {
        SysResourcePo po = ResourcePersistenceAssembler.toPo(resource);
        if (po.getId() == null) {
            resourceMapper.insert(po);
        } else {
            resourceMapper.updateById(po);
        }
        Long resourceId = po.getId();
        resourcePermissionMapper.delete(new LambdaQueryWrapper<SysResourcePermissionPo>()
                .eq(SysResourcePermissionPo::getResourceId, resourceId));
        for (String permCode : resource.getPermCodes()) {
            resourcePermissionMapper.insert(
                    ResourcePersistenceAssembler.toPermissionPo(resourceId, permCode, ResourceAggregate.SOURCE_MANUAL));
        }
        SysResourcePo saved = resourceMapper.selectById(resourceId);
        return ResourcePersistenceAssembler.toDomain(saved == null ? po : saved, resource.getPermCodes());
    }

    /**
     * 启动上报：按资源键幂等 upsert（只刷新元数据与最近可见时间）
     *
     * @param reported 上报资源列表
     * @param seenAt 上报时间
     * @return 处理行数
     */
    @Override
    public int upsertReport(List<ResourceAggregate> reported, LocalDateTime seenAt) {
        int affected = 0;
        for (ResourceAggregate item : reported) {
            SysResourcePo existing = resourceMapper.selectOne(new LambdaQueryWrapper<SysResourcePo>()
                    .eq(SysResourcePo::getResourceKey, item.getResourceKey()));
            if (existing != null) {
                ResourceAggregate current = ResourcePersistenceAssembler.toDomain(existing, loadPermCodes(existing.getId()));
                current.refreshFromReport(item.getResourceName(), ResourceAggregate.SOURCE_REPORT, seenAt,
                        item.getLastSeenVersion());
                SysResourcePo update = ResourcePersistenceAssembler.toPo(current);
                resourceMapper.updateById(update);
                affected++;
                continue;
            }
            SysResourcePo fresh = ResourcePersistenceAssembler.toPo(item);
            fresh.setSource(ResourceAggregate.SOURCE_REPORT);
            fresh.setAccessMode(ResourceAggregate.ACCESS_UNGOVERNED);
            fresh.setVisibility(ResourceAggregate.VISIBILITY_INTERNAL);
            fresh.setStatus(ResourceAggregate.STATUS_ENABLED);
            fresh.setLastSeenAt(seenAt);
            try {
                resourceMapper.insert(fresh);
                affected++;
            } catch (DuplicateKeyException e) {
                // 并发上报撞唯一键：退回更新最近可见时间，保证幂等
                SysResourcePo concurrent = resourceMapper.selectOne(new LambdaQueryWrapper<SysResourcePo>()
                        .eq(SysResourcePo::getResourceKey, item.getResourceKey()));
                if (concurrent != null) {
                    concurrent.setLastSeenAt(seenAt);
                    concurrent.setLastSeenVersion(item.getLastSeenVersion());
                    concurrent.setUpdateTime(LocalDateTime.now());
                    resourceMapper.updateById(concurrent);
                    affected++;
                }
            }
        }
        return affected;
    }

    /**
     * 查询某服务全部启用资源（含绑定权限码）
     *
     * @param serviceName 服务名
     * @return 启用资源列表
     */
    @Override
    public List<ResourceAggregate> findEnabledByService(String serviceName) {
        List<SysResourcePo> records = resourceMapper.selectList(new LambdaQueryWrapper<SysResourcePo>()
                .eq(SysResourcePo::getServiceName, trim(serviceName))
                .eq(SysResourcePo::getStatus, ResourceAggregate.STATUS_ENABLED)
                .orderByAsc(SysResourcePo::getResourceKey));
        Map<Long, List<String>> permMap = loadPermMap(records.stream().map(SysResourcePo::getId).toList());
        return records.stream()
                .map(po -> ResourcePersistenceAssembler.toDomain(po, permMap.getOrDefault(po.getId(), List.of())))
                .toList();
    }

    /**
     * 统计各服务启用的 API 资源数量（单表量小，Java 分组即可）
     *
     * @return 服务名 → API 资源数量（按服务名升序）
     */
    @Override
    public Map<String, Long> countEnabledApiByService() {
        List<SysResourcePo> records = resourceMapper.selectList(new LambdaQueryWrapper<SysResourcePo>()
                .eq(SysResourcePo::getResourceType, ResourceAggregate.TYPE_API)
                .eq(SysResourcePo::getStatus, ResourceAggregate.STATUS_ENABLED));
        Map<String, Long> result = new TreeMap<>();
        for (SysResourcePo po : records) {
            if (!StringUtils.hasText(po.getServiceName())) {
                continue;
            }
            result.merge(po.getServiceName().trim(), 1L, Long::sum);
        }
        return result;
    }

    /**
     * 统计各治理状态资源数量
     *
     * @return 治理状态 → 数量
     */
    @Override
    public Map<String, Long> countByAccessMode() {
        return groupCount("accessMode");
    }

    /**
     * 统计各资源类型资源数量
     *
     * @return 资源类型 → 数量
     */
    @Override
    public Map<String, Long> countByResourceType() {
        return groupCount("resourceType");
    }

    /**
     * 统计从未上报过的资源数量
     *
     * @return 数量
     */
    @Override
    public long countNeverReported() {
        Long count = resourceMapper.selectCount(new LambdaQueryWrapper<SysResourcePo>()
                .isNull(SysResourcePo::getLastSeenAt));
        return count == null ? 0L : count;
    }

    /**
     * 读取接口文档设置值
     *
     * @param key 设置键
     * @return 设置值；不存在时返回空
     */
    @Override
    public Optional<String> findSetting(String key) {
        SysApiDocSettingPo po = apiDocSettingMapper.selectOne(new LambdaQueryWrapper<SysApiDocSettingPo>()
                .eq(SysApiDocSettingPo::getSettingKey, key));
        return po == null ? Optional.empty() : Optional.ofNullable(po.getSettingValue());
    }

    /**
     * 写入接口文档设置值
     *
     * @param key 设置键
     * @param value 设置值
     */
    @Override
    public void saveSetting(String key, String value) {
        SysApiDocSettingPo existing = apiDocSettingMapper.selectOne(new LambdaQueryWrapper<SysApiDocSettingPo>()
                .eq(SysApiDocSettingPo::getSettingKey, key));
        if (existing == null) {
            SysApiDocSettingPo po = new SysApiDocSettingPo();
            po.setSettingKey(key);
            po.setSettingValue(value);
            apiDocSettingMapper.insert(po);
        } else {
            existing.setSettingValue(value);
            existing.setUpdateTime(LocalDateTime.now());
            apiDocSettingMapper.updateById(existing);
        }
    }

    /**
     * 按分组字段统计数量（单表量小，Java 分组即可）
     *
     * @param field 分组字段名（accessMode / resourceType）
     * @return 分组值 → 数量
     */
    private Map<String, Long> groupCount(String field) {
        List<SysResourcePo> all = resourceMapper.selectList(new LambdaQueryWrapper<>());
        Map<String, Long> result = new HashMap<>();
        for (SysResourcePo po : all) {
            String key = "accessMode".equals(field) ? po.getAccessMode() : po.getResourceType();
            result.merge(key == null ? "" : key, 1L, Long::sum);
        }
        return result;
    }

    /**
     * 查询单资源绑定权限码
     *
     * @param resourceId 资源 ID
     * @return 权限码列表
     */
    private List<String> loadPermCodes(Long resourceId) {
        return resourcePermissionMapper.selectList(new LambdaQueryWrapper<SysResourcePermissionPo>()
                        .eq(SysResourcePermissionPo::getResourceId, resourceId)
                        .orderByAsc(SysResourcePermissionPo::getPermCode))
                .stream().map(SysResourcePermissionPo::getPermCode).toList();
    }

    /**
     * 批量加载资源绑定权限码（避免 N+1）
     *
     * @param resourceIds 资源 ID 列表
     * @return 资源 ID → 权限码列表
     */
    private Map<Long, List<String>> loadPermMap(List<Long> resourceIds) {
        if (resourceIds == null || resourceIds.isEmpty()) {
            return Map.of();
        }
        List<SysResourcePermissionPo> rows = resourcePermissionMapper.selectList(
                new LambdaQueryWrapper<SysResourcePermissionPo>()
                        .in(SysResourcePermissionPo::getResourceId, resourceIds)
                        .orderByAsc(SysResourcePermissionPo::getPermCode));
        Map<Long, List<String>> map = new HashMap<>();
        for (SysResourcePermissionPo row : rows) {
            map.computeIfAbsent(row.getResourceId(), k -> new ArrayList<>()).add(row.getPermCode());
        }
        return map.entrySet().stream()
                .collect(Collectors.toMap(Map.Entry::getKey, e -> List.copyOf(e.getValue())));
    }

    /**
     * 去除字符串首尾空白（空值保持为空）
     *
     * @param value 原始字符串
     * @return 去除首尾空白后的字符串
     */
    private static String trim(String value) {
        return value == null ? null : value.trim();
    }
}
