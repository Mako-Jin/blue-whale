package com.bluewhale.farm.interfaces.controller;

import com.bluewhale.common.core.result.Result;
import com.bluewhale.farm.application.command.LegacyImportCommand;
import com.bluewhale.farm.application.command.PlotActionCommand;
import com.bluewhale.farm.application.command.PlotPlantCommand;
import com.bluewhale.farm.application.service.FarmAppService;
import com.bluewhale.farm.application.view.CropView;
import com.bluewhale.farm.application.view.FarmStateView;
import com.bluewhale.farm.application.view.HarvestResultView;
import com.bluewhale.farm.application.view.NeighborView;
import com.bluewhale.farm.application.view.PublicFarmStateView;
import com.bluewhale.farm.application.view.StealResultView;
import com.bluewhale.farm.interfaces.support.FarmUserContext;
import com.bluewhale.farm.interfaces.sse.SseFarmEventPublisher;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.util.List;

/**
 * 玩家农庄接口：作物目录、农场状态、播种 / 浇水 / 收获。
 *
 * <p>农场状态以服务端为权威，写操作携带客户端读取到的版本号，
 * 版本不匹配时返回冲突码，由客户端重拉后重试。</p>
 *
 * @author BlueWhale
 */
@RestController
@RequestMapping(path = "/farm/v{version}", version = "1")
@RequiredArgsConstructor
public class FarmController {

    private final FarmAppService farmAppService;

    private final SseFarmEventPublisher eventPublisher;

    /**
     * 订阅当前用户的农场状态变更（SSE）。
     *
     * <p>写操作成功后服务端推 {@code state-changed}，客户端按版本号决定是否重拉；
     * 只推版本号，避免长连接里传完整状态。断线由客户端重连，轮询作为兜底。</p>
     *
     * @param request 当前请求
     * @return SSE 连接
     */
    @GetMapping(path = "/events", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter events(HttpServletRequest request) {
        return eventPublisher.subscribe(FarmUserContext.requireUser(request));
    }

    /**
     * 已启用作物目录。
     *
     * @param season 可选季节过滤
     * @return 作物列表
     */
    @GetMapping("/crops")
    public Result<List<CropView>> crops(@RequestParam(value = "season", required = false) Integer season) {
        return Result.ok(farmAppService.playerCrops(season));
    }

    /**
     * 当前用户农场状态。
     *
     * @param request 当前请求
     * @return 农场状态
     */
    @GetMapping("/state")
    public Result<FarmStateView> state(HttpServletRequest request) {
        return Result.ok(farmAppService.state(FarmUserContext.requireUser(request)));
    }

    /**
     * 同租户可参观的邻居列表（排除自己，按最近活跃倒序，最多 8 个）。
     *
     * @param request 当前请求
     * @return 邻居列表
     */
    @GetMapping("/neighbors")
    public Result<List<NeighborView>> neighbors(HttpServletRequest request) {
        return Result.ok(farmAppService.neighbors(FarmUserContext.requireUser(request)));
    }

    /**
     * 只读围观其他玩家的农庄。
     *
     * @param playerId 被围观玩家 ID
     * @param request 当前请求
     * @return 围观状态（不含粮仓与农事册）
     */
    @GetMapping("/players/{playerId}/state")
    public Result<PublicFarmStateView> playerState(@PathVariable Long playerId,
                                                   HttpServletRequest request) {
        return Result.ok(farmAppService.publicState(FarmUserContext.requireUser(request), playerId));
    }

    /**
     * 帮忙浇水。
     *
     * @param playerId 被帮浇玩家 ID
     * @param index 菜畦下标
     * @param command 携带对方农场的期望版本
     * @param request 当前请求
     * @return 帮浇后的围观状态
     */
    @PostMapping("/players/{playerId}/plots/{index}/water")
    public Result<PublicFarmStateView> helpWater(@PathVariable Long playerId,
                                                 @PathVariable int index,
                                                 @Valid @RequestBody PlotActionCommand command,
                                                 HttpServletRequest request) {
        return Result.ok(farmAppService.helpWater(
                FarmUserContext.requireUser(request), playerId, index, command));
    }

    /**
     * 偷菜（固定 1 份）。
     *
     * @param playerId 被偷玩家 ID
     * @param index 菜畦下标
     * @param command 携带对方农场的期望版本
     * @param request 当前请求
     * @return 偷取结果与对方最新围观状态
     */
    @PostMapping("/players/{playerId}/plots/{index}/steal")
    public Result<StealResultView> steal(@PathVariable Long playerId,
                                         @PathVariable int index,
                                         @Valid @RequestBody PlotActionCommand command,
                                         HttpServletRequest request) {
        return Result.ok(farmAppService.steal(
                FarmUserContext.requireUser(request), playerId, index, command));
    }

    /**
     * 播种。
     *
     * @param index 菜畦下标
     * @param command 播种命令
     * @param request 当前请求
     * @return 播种后的农场状态
     */
    @PostMapping("/plots/{index}/plant")
    public Result<FarmStateView> plant(@PathVariable int index,
                                       @Valid @RequestBody PlotPlantCommand command,
                                       HttpServletRequest request) {
        return Result.ok(farmAppService.plant(FarmUserContext.requireUser(request), index, command));
    }

    /**
     * 浇水。
     *
     * @param index 菜畦下标
     * @param command 浇水命令
     * @param request 当前请求
     * @return 浇水后的农场状态
     */
    @PostMapping("/plots/{index}/water")
    public Result<FarmStateView> water(@PathVariable int index,
                                       @Valid @RequestBody PlotActionCommand command,
                                       HttpServletRequest request) {
        return Result.ok(farmAppService.water(FarmUserContext.requireUser(request), index, command));
    }

    /**
     * 收获。
     *
     * @param index 菜畦下标
     * @param command 收获命令
     * @param request 当前请求
     * @return 收获结果与最新状态
     */
    @PostMapping("/plots/{index}/harvest")
    public Result<HarvestResultView> harvest(@PathVariable int index,
                                             @Valid @RequestBody PlotActionCommand command,
                                             HttpServletRequest request) {
        return Result.ok(farmAppService.harvest(FarmUserContext.requireUser(request), index, command));
    }

    /**
     * 一次性导入本地旧存档（仅空白农场可用，幂等由服务端版本与空白校验保证）。
     *
     * @param command 导入命令
     * @param request 当前请求
     * @return 导入后的农场状态
     */
    @PostMapping("/state/import")
    public Result<FarmStateView> importLegacy(@Valid @RequestBody LegacyImportCommand command,
                                              HttpServletRequest request) {
        return Result.ok(farmAppService.importLegacy(FarmUserContext.requireUser(request), command));
    }
}
