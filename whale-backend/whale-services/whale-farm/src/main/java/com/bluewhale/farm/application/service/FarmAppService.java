package com.bluewhale.farm.application.service;

import com.bluewhale.farm.application.command.CropSaveCommand;
import com.bluewhale.farm.application.command.LegacyImportCommand;
import com.bluewhale.farm.application.command.PlotActionCommand;
import com.bluewhale.farm.application.command.PlotPlantCommand;
import com.bluewhale.farm.application.view.CropView;
import com.bluewhale.farm.application.view.FarmStateView;
import com.bluewhale.farm.application.view.HarvestResultView;
import com.bluewhale.farm.application.view.NeighborView;
import com.bluewhale.farm.application.view.PublicFarmStateView;
import com.bluewhale.farm.application.view.StealResultView;

import java.util.List;

/**
 * 农庄应用服务：玩家农场用例与管理端作物用例。
 *
 * @author BlueWhale
 */
public interface FarmAppService {

    /**
     * 查询已启用作物目录。
     *
     * @param season 可选季节过滤；{@code null} 返回全部
     * @return 作物视图列表
     */
    List<CropView> playerCrops(Integer season);

    /**
     * 查询当前用户农场状态。
     *
     * @param userId 用户 ID
     * @return 农场状态
     */
    FarmStateView state(Long userId);

    /**
     * 只读围观其他玩家的农庄（不含粮仓与农事册）。
     *
     * @param viewerId 当前访问者 ID
     * @param playerId 被围观玩家 ID
     * @return 围观视图
     */
    PublicFarmStateView publicState(Long viewerId, Long playerId);

    /**
     * 同租户可参观的邻居列表（排除自己，按最近活跃倒序）。
     *
     * @param userId 当前用户 ID
     * @return 邻居列表
     */
    List<NeighborView> neighbors(Long userId);

    /**
     * 访客帮忙浇水。
     *
     * @param visitorId 当前访客 ID
     * @param ownerId 被帮浇玩家 ID
     * @param index 菜畦下标
     * @param command 携带被帮浇农场的期望版本
     * @return 帮浇后被帮浇农场的最新围观状态
     */
    PublicFarmStateView helpWater(Long visitorId, Long ownerId, int index, PlotActionCommand command);

    /**
     * 访客偷菜（固定 1 份，主人至少保留 1 份）。
     *
     * @param visitorId 当前访客 ID
     * @param ownerId 被偷玩家 ID
     * @param index 菜畦下标
     * @param command 携带被偷农场的期望版本
     * @return 偷取结果与被偷农场的最新围观状态
     */
    StealResultView steal(Long visitorId, Long ownerId, int index, PlotActionCommand command);

    /**
     * 播种。
     *
     * @param userId 用户 ID
     * @param index 菜畦下标
     * @param command 播种命令
     * @return 播种后的农场状态
     */
    FarmStateView plant(Long userId, int index, PlotPlantCommand command);

    /**
     * 浇水。
     *
     * @param userId 用户 ID
     * @param index 菜畦下标
     * @param command 浇水命令
     * @return 浇水后的农场状态
     */
    FarmStateView water(Long userId, int index, PlotActionCommand command);

    /**
     * 收获。
     *
     * @param userId 用户 ID
     * @param index 菜畦下标
     * @param command 收获命令
     * @return 收获结果与最新状态
     */
    HarvestResultView harvest(Long userId, int index, PlotActionCommand command);

    /**
     * 一次性导入本地旧存档（仅空白农场可用）。
     *
     * @param userId 用户 ID
     * @param command 导入命令
     * @return 导入后的农场状态
     */
    FarmStateView importLegacy(Long userId, LegacyImportCommand command);

    /**
     * 管理端查询全部作物。
     *
     * @return 作物视图列表
     */
    List<CropView> adminCrops();

    /**
     * 新增作物。
     *
     * @param command 作物命令
     * @return 新建的作物
     */
    CropView createCrop(CropSaveCommand command);

    /**
     * 编辑作物。
     *
     * @param id 作物主键
     * @param command 作物命令
     * @return 更新后的作物
     */
    CropView updateCrop(Long id, CropSaveCommand command);

    /**
     * 上下架作物。
     *
     * @param id 作物主键
     * @param enabled 是否启用
     * @return 更新后的作物
     */
    CropView changeEnabled(Long id, boolean enabled);

    /**
     * 逻辑删除作物。
     *
     * @param id 作物主键
     */
    void deleteCrop(Long id);
}
