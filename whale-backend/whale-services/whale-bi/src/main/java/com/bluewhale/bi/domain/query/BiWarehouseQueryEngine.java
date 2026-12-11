package com.bluewhale.bi.domain.query;

import com.bluewhale.bi.domain.model.BiQueryResult;

import java.util.List;

/**
 * 自有库（{@code bluewhale_bi}）查询端口：{@code EXTRACT} 数据集与预览走这里取数。
 *
 * <p>与 {@link BiQueryEngine} 的区别是不需要数据源凭据——宽表就在 BI 自己的库里，
 * 因此不存在「连业务库」这一步，也不需要解密业务库口令。</p>
 *
 * @author BlueWhale
 */
public interface BiWarehouseQueryEngine {

    /**
     * 执行只读查询。
     *
     * @param sql 编译层产出的 SQL（只含 {@code ?} 占位）
     * @param params 按顺序绑定的参数
     * @param maxRows 行数上限
     * @return 查询结果
     * @throws com.bluewhale.common.core.exception.BizException 查询失败
     */
    BiQueryResult query(String sql, List<Object> params, int maxRows);
}
