package com.bluewhale.auth.domain.repository;

import com.bluewhale.auth.domain.aggregate.ResourceAggregate;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * 资源聚合仓储端口：契约定义于领域层，由 {@code infrastructure} 适配实现。
 *
 * <p>{@code sys_resource} 为平台级全局表（与 {@code sys_permission} 一致），不参与租户行级过滤。</p>
 *
 * @author BlueWhale
 */
public interface ResourceRepository {

    /**
     * 分页查询资源（按服务 / 类型 / 治理状态 / 可见级别 / 关键字过滤）
     *
     * @param current 当前页码
     * @param size 每页条数
     * @param serviceName 服务名精确过滤（可空）
     * @param resourceType 资源类型精确过滤（可空）
     * @param accessMode 治理状态精确过滤（可空）
     * @param visibility 可见级别精确过滤（可空）
     * @param keyword 资源键/名称/路径模糊匹配关键字（可空）
     * @return 资源分页结果
     */
    ResourcePage page(long current, long size, String serviceName, String resourceType, String accessMode,
                      String visibility, String keyword);

    /**
     * 按主键查询（含绑定权限码）
     *
     * @param id 主键
     * @return 资源聚合；不存在时返回空
     */
    Optional<ResourceAggregate> findById(Long id);

    /**
     * 按资源键查询（含绑定权限码）
     *
     * @param resourceKey 资源键
     * @return 资源聚合；不存在时返回空
     */
    Optional<ResourceAggregate> findByKey(String resourceKey);

    /**
     * 保存资源（主键为空时新增，否则更新）并同步权限绑定
     *
     * @param resource 资源聚合
     * @return 保存后的资源聚合
     */
    ResourceAggregate save(ResourceAggregate resource);

    /**
     * 启动上报：按资源键幂等 upsert，只刷新元数据与最近可见时间，不删除既有行、不改治理状态与权限绑定
     *
     * @param reported 上报的资源列表
     * @param seenAt 上报时间
     * @return 实际新增或更新的行数
     */
    int upsertReport(List<ResourceAggregate> reported, LocalDateTime seenAt);

    /**
     * 查询某服务全部启用资源（含绑定权限码），用于运行期判权快照
     *
     * @param serviceName 服务名
     * @return 启用资源列表
     */
    List<ResourceAggregate> findEnabledByService(String serviceName);

    /**
     * 统计各服务启用的 API 资源数量（服务名 → 数量，按服务名升序）
     *
     * @return 服务名 → API 资源数量
     */
    Map<String, Long> countEnabledApiByService();

    /**
     * 统计各治理状态下的资源数量
     *
     * @return 治理状态 → 数量
     */
    Map<String, Long> countByAccessMode();

    /**
     * 统计各资源类型的资源数量
     *
     * @return 资源类型 → 数量
     */
    Map<String, Long> countByResourceType();

    /**
     * 统计从未上报过（清单/手工数据）的资源数量
     *
     * @return 从未上报的资源数量
     */
    long countNeverReported();

    /**
     * 读取接口文档设置值
     *
     * @param key 设置键
     * @return 设置值；不存在时返回空
     */
    Optional<String> findSetting(String key);

    /**
     * 写入接口文档设置值（存在则更新，不存在则新增）
     *
     * @param key 设置键
     * @param value 设置值
     */
    void saveSetting(String key, String value);

    /**
     * 资源分页结果
     *
     * @param records 当前页资源
     * @param total 总条数
     */
    record ResourcePage(List<ResourceAggregate> records, long total) {
    }
}
