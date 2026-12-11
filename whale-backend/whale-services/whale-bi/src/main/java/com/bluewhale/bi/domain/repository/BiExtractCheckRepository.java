package com.bluewhale.bi.domain.repository;

import com.bluewhale.bi.domain.model.BiExtractCheck;

import java.util.List;

/**
 * 抽取对账记录仓储端口。
 *
 * @author BlueWhale
 */
public interface BiExtractCheckRepository {

    /**
     * 新增对账记录。
     *
     * @param check 对账记录
     */
    void insert(BiExtractCheck check);

    /**
     * 查询任务最近若干次对账记录（按主键倒序）。
     *
     * @param taskId 任务主键
     * @param limit 条数上限
     * @return 对账记录
     */
    List<BiExtractCheck> listByTaskId(Long taskId, int limit);
}
