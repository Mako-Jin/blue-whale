package com.bluewhale.map.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.bluewhale.map.po.MapLocationPo;
import org.apache.ibatis.annotations.Delete;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.util.Collection;
import java.util.List;

/**
 * 业务打点 Mapper。
 *
 * @author BlueWhale
 */
public interface MapLocationMapper extends BaseMapper<MapLocationPo> {

    /**
     * 物理删除某业务对象的打点
     *
     * <p>绕开 {@code BaseMapper#deleteById}：本表没有逻辑删除列，但统一用一条显式 SQL
     * 表达「取消打点就是删掉这行」，避免以后有人给实体补上 {@code @TableLogic}
     * 之后语义悄悄变成「留一条看不见的记录，还占着唯一键」。</p>
     *
     * @param id       打点主键
     * @param tenantId 租户ID
     * @return 影响行数
     */
    @Delete("DELETE FROM map_location WHERE id = #{id} AND tenant_id = #{tenantId}")
    int deletePhysical(@Param("id") Long id, @Param("tenantId") Long tenantId);

    /**
     * 按 geohash 前缀区间圈定附近候选。
     *
     * <p><b>为什么是区间而不是 {@code IN (前缀)}</b>：库里 {@code geohash} 是定长 9 位
     * （{@code GEOHASH_PRECISION}），查询前缀长度由半径算出——1 公里约 5 位、100 米约 7 位，
     * 只有半径小于约 4.7 米才会算出 9 位。等值匹配永远等不上更长的存储值，
     * 附近查询会稳定返回空且不报错（这条路径曾经就是这么写错的）。区间
     * {@code geohash >= 前缀 AND geohash <= 前缀 + 'z' 补齐} 既走
     * {@code idx_map_location_geo} 的范围扫描，又不必处理 {@code LIKE} 的转义规则。</p>
     *
     * <p><b>租户条件显式写出</b>：与 {@code MapFenceMapper#selectCandidates} 同口径，
     * 不依赖租户插件——插件在 {@code TenantContext} 缺失时会整表跳过条件（不报错），
     * 那种静默跨租户比这里多写一个字段危险得多。</p>
     *
     * <p><b>{@code LIMIT} 是防爆阀而不是「最近 N 条」</b>：SQL 里没有距离排序，
     * 截断顺序按主键，最近的点不保证进候选。<b>别把这里的行数当结果</b>——
     * 半径精筛与排序都在内存里做（见 {@code MapLocationServiceImpl#nearby}）。</p>
     *
     * @param tenantId 租户ID
     * @param bizType  业务类型（可空，空则不限）
     * @param prefixes geohash 前缀（九宫格枚举结果，最多 9 个）
     * @param upperPad 右边界补齐串（{@code 'z'} × 存储精度）
     * @param limit    候选行上限
     * @return 候选行
     */
    @Select("""
            <script>
            SELECT * FROM map_location
            WHERE tenant_id = #{tenantId}
              <if test="bizType != null">AND biz_type = #{bizType}</if>
              AND (<foreach collection="prefixes" item="prefix" separator=" OR ">
                geohash BETWEEN #{prefix} AND CONCAT(#{prefix}, #{upperPad})
              </foreach>)
            ORDER BY id
            LIMIT #{limit}
            </script>
            """)
    List<MapLocationPo> selectByGeohashPrefixes(@Param("tenantId") Long tenantId,
                                                @Param("bizType") String bizType,
                                                @Param("prefixes") Collection<String> prefixes,
                                                @Param("upperPad") String upperPad,
                                                @Param("limit") int limit);
}
