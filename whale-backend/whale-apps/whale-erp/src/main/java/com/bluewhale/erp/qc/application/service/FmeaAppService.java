package com.bluewhale.erp.qc.application.service;

import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.erp.qc.application.command.FmeaSaveCommand;
import com.bluewhale.erp.qc.application.view.FmeaView;
import com.bluewhale.erp.qc.domain.model.QcQuery;

/**
 * FMEA 失效模式与影响分析应用服务。
 *
 * @author BlueWhale
 */
public interface FmeaAppService {

    /**
     * 分页查询 FMEA 条目。
     *
     * @param query 查询条件
     * @return 条目分页
     */
    PageResult<FmeaView> pageFmea(QcQuery query);

    /**
     * 新增 FMEA 条目。
     *
     * @param command 保存命令
     * @return 条目
     */
    FmeaView createFmea(FmeaSaveCommand command);

    /**
     * 更新 FMEA 条目。
     *
     * @param id 主键
     * @param command 保存命令
     * @return 条目
     */
    FmeaView updateFmea(Long id, FmeaSaveCommand command);
}
