package com.bluewhale.erp.finance.application.service;

import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.erp.finance.application.command.AssetDepreciationCommand;
import com.bluewhale.erp.finance.application.command.AssetDisposalCommand;
import com.bluewhale.erp.finance.application.command.FixedAssetCreateCommand;
import com.bluewhale.erp.finance.application.command.FixedAssetUpdateCommand;
import com.bluewhale.erp.finance.application.view.AssetDepreciationView;
import com.bluewhale.erp.finance.application.view.DepreciationRunView;
import com.bluewhale.erp.finance.application.view.FixedAssetView;
import com.bluewhale.erp.finance.domain.model.FixedAssetQuery;

import java.util.List;

/**
 * 固定资产应用服务：建卡、修改、折旧计提、处置与折旧记录。
 *
 * @author BlueWhale
 */
public interface AssetAppService {

    /**
     * 资产分页。
     *
     * @param query 查询条件
     * @return 资产分页
     */
    PageResult<FixedAssetView> page(FixedAssetQuery query);

    /**
     * 资产详情。
     *
     * @param id 资产主键
     * @return 资产视图
     */
    FixedAssetView detail(Long id);

    /**
     * 建卡（可选同时生成购入凭证）。
     *
     * @param command    建卡命令
     * @param operatorId 操作人
     * @return 资产视图
     */
    FixedAssetView create(FixedAssetCreateCommand command, Long operatorId);

    /**
     * 修改资产基础信息。
     *
     * @param id      资产主键
     * @param command 修改命令
     * @return 资产视图
     */
    FixedAssetView update(Long id, FixedAssetUpdateCommand command);

    /**
     * 按期间计提折旧（同期间只允许一次）。
     *
     * @param command    计提命令
     * @param operatorId 操作人
     * @return 计提结果
     */
    DepreciationRunView depreciate(AssetDepreciationCommand command, Long operatorId);

    /**
     * 处置资产并生成处置凭证。
     *
     * @param id         资产主键
     * @param command    处置命令
     * @param operatorId 操作人
     * @return 资产视图
     */
    FixedAssetView dispose(Long id, AssetDisposalCommand command, Long operatorId);

    /**
     * 资产折旧记录。
     *
     * @param id 资产主键
     * @return 折旧记录（期间倒序）
     */
    List<AssetDepreciationView> depreciations(Long id);
}
