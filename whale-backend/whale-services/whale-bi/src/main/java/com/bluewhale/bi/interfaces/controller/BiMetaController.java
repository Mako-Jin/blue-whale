package com.bluewhale.bi.interfaces.controller;

import com.bluewhale.bi.application.service.BiDatasetService;
import com.bluewhale.bi.application.service.BiDatasourceService;
import com.bluewhale.bi.application.view.BiMetaView;
import com.bluewhale.common.core.result.Result;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * BI 服务元信息接口：前端壳启动时读取服务名、版本与资产规模。
 *
 * @author BlueWhale
 */
@RestController
@RequestMapping(path = "/bi/v{version}/meta", version = "1")
@RequiredArgsConstructor
public class BiMetaController {

    /** 服务名 */
    private static final String SERVICE = "whale-bi";

    /** 服务版本 */
    private static final String VERSION = "0.1.0";

    private final BiDatasourceService datasourceService;

    private final BiDatasetService datasetService;

    /**
     * 查询服务元信息。
     *
     * @return 元信息视图
     */
    @GetMapping
    public Result<BiMetaView> meta() {
        BiMetaView view = new BiMetaView();
        view.setService(SERVICE);
        view.setVersion(VERSION);
        view.setDatasourceCount(datasourceService.count());
        view.setDatasetCount(datasetService.count());
        return Result.ok(view);
    }
}
