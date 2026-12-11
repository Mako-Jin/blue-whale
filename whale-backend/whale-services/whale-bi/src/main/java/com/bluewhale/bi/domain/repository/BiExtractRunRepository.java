package com.bluewhale.bi.domain.repository;

import com.bluewhale.bi.domain.model.BiExtractRun;

import java.util.List;

/**
 * 抽取运行明细仓储端口。
 *
 * @author BlueWhale
 */
public interface BiExtractRunRepository {

    /**
     * 新增运行明细。
     *
     * @param run 运行明细
     */
    void insert(BiExtractRun run);

    /**
     * 查询任务最近若干次运行明细（按主键倒序）。
     *
     * @param taskId 任务主键
     * @param limit 条数上限
     * @return 运行明细
     */
    List<BiExtractRun> listByTaskId(Long taskId, int limit);
}
