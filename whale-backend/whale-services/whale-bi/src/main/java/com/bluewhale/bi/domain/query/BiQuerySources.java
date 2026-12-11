package com.bluewhale.bi.domain.query;

import com.bluewhale.bi.domain.extract.BiExtractNames;
import com.bluewhale.bi.domain.model.BiDataset;
import com.bluewhale.bi.domain.sql.BiSqlGuard;

/**
 * 数据集派生表来源：图表查询与预聚合刷新共用同一处判定。
 *
 * <p>{@code EXTRACT} 数据集只有宽表在 BI 自有库，业务库 SQL 仅用于抽取任务；若这里仍用
 * {@code sql_text} 会绕过抽取延迟直接打业务库，造成口径与性能双错。预聚合刷新如果自己
 * 再写一份来源判定，就会出现「图表读宽表、汇总读业务库」的静默口径分裂。</p>
 *
 * @author BlueWhale
 */
public final class BiQuerySources {

    /**
     * 私有构造器：工具类，禁止实例化。
     */
    private BiQuerySources() {
    }

    /**
     * 解析数据集的派生表来源 SQL。
     *
     * @param dataset 数据集
     * @return 派生表来源 SQL
     */
    public static String source(BiDataset dataset) {
        if (dataset.isExtract()) {
            return "SELECT * FROM `" + BiExtractNames.requireTable(dataset.getExtractTable()) + "`";
        }
        return BiSqlGuard.stripTrailingSemicolon(dataset.getSqlText());
    }
}
