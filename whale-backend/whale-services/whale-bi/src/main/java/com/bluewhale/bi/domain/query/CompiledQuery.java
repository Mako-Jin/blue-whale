package com.bluewhale.bi.domain.query;

import com.bluewhale.bi.domain.model.BiQueryColumn;
import lombok.Data;

import java.util.ArrayList;
import java.util.List;

/**
 * 编译后的只读查询（SQL + 绑定参数 + 结果列元数据）。
 *
 * <p>SQL 中的标识符全部来自字段白名单并已按方言引用，值全部是 {@code ?} 占位；
 * 调用方只需按顺序绑定 {@link #params}，不得再拼接任何字符串。</p>
 *
 * @author BlueWhale
 */
@Data
public class CompiledQuery {

    /** 可执行 SQL */
    private String sql;

    /** 绑定参数（顺序与 SQL 中 ? 一致） */
    private List<Object> params = new ArrayList<>();

    /** 结果列元数据（顺序与结果集一致） */
    private List<BiQueryColumn> columns = new ArrayList<>();

    /** 本次查询行数上限 */
    private int limit;
}
