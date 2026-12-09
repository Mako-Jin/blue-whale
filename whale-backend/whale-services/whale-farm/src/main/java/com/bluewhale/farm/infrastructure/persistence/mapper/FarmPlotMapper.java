package com.bluewhale.farm.infrastructure.persistence.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.bluewhale.farm.infrastructure.persistence.entity.FarmPlotEntity;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;
import org.apache.ibatis.annotations.Update;

/**
 * 菜畦 Mapper（租户条件由 starter 插件自动追加）。
 *
 * @author BlueWhale
 */
public interface FarmPlotMapper extends BaseMapper<FarmPlotEntity> {

    /**
     * 按槽位查一行（**包含逻辑删除行**）。
     *
     * <p>{@code fm_plot} 的唯一键是 {@code (tenant_id, user_id, plot_index)}，
     * 收获清地走逻辑删除后行仍在表里；再次播种必须先找回这行并恢复，
     * 否则插入会撞唯一键。原生 SQL 不经过 {@code @TableLogic} 过滤。</p>
     *
     * @param userId 用户 ID
     * @param plotIndex 菜畦下标
     * @return 该槽位任意状态的行；不存在返回 {@code null}
     */
    @Select("SELECT * FROM fm_plot WHERE user_id = #{userId} AND plot_index = #{plotIndex} LIMIT 1")
    FarmPlotEntity findAnyBySlot(@Param("userId") Long userId, @Param("plotIndex") Integer plotIndex);

    /**
     * 恢复一条逻辑删除行并写入新一季的作物数据。
     *
     * @param entity 菜畦实体（id 必须已设置）
     * @return 更新行数
     */
    @Update("UPDATE fm_plot SET deleted = 0, crop_code = #{cropCode}, planted_at = #{plantedAt},"
            + " watered_at = #{wateredAt}, stolen_amount = #{stolenAmount}, stolen_by = #{stolenBy},"
            + " helped_watered_at = #{helpedWateredAt}, helped_watered_by = #{helpedWateredBy},"
            + " growth_ms = #{growthMs}, last_grow_at = #{lastGrowAt},"
            + " version = #{version}, update_time = NOW() WHERE id = #{id}")
    int restore(FarmPlotEntity entity);
}
