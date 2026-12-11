package com.bluewhale.bi.application.support;

import com.bluewhale.bi.application.view.DatasetFieldView;
import com.bluewhale.bi.application.view.DatasetValidateView;
import com.bluewhale.bi.application.view.DatasetView;
import com.bluewhale.bi.application.view.DatasourceView;
import com.bluewhale.bi.application.view.PreviewColumnView;
import com.bluewhale.bi.application.view.PreviewView;
import com.bluewhale.bi.domain.model.BiDataset;
import com.bluewhale.bi.domain.model.BiDatasetField;
import com.bluewhale.bi.domain.model.BiDatasource;
import com.bluewhale.bi.domain.model.BiQueryColumn;
import com.bluewhale.bi.domain.model.BiQueryResult;
import com.bluewhale.bi.domain.model.DatasetFieldType;

import java.util.ArrayList;
import java.util.List;

/**
 * 领域模型 → 视图装配。
 *
 * <p>装配层只做字段搬运与空值归一，不做业务判断；密码密度在数据源视图里收敛为
 * {@code hasPassword}，字段类型拆成 {@code type}（列类型名）与 {@code role}（字段角色）。</p>
 *
 * @author BlueWhale
 */
public final class BiViewAssembler {

    /** 校验通过提示语 */
    private static final String VALID_MESSAGE = "校验通过";

    /**
     * 私有构造器：工具类，禁止实例化。
     */
    private BiViewAssembler() {
    }

    /**
     * 装配数据源视图。
     *
     * @param datasource 数据源
     * @return 数据源视图
     */
    public static DatasourceView toDatasourceView(BiDatasource datasource) {
        DatasourceView view = new DatasourceView();
        view.setId(datasource.getId());
        view.setCode(datasource.getCode());
        view.setName(datasource.getName());
        view.setType(datasource.getType());
        view.setDialect(datasource.getDialect());
        view.setHost(datasource.getHost());
        view.setPort(datasource.getPort());
        view.setDatabaseName(datasource.getDatabaseName());
        view.setUsername(datasource.getUsername());
        view.setHasPassword(datasource.hasPassword());
        view.setDescription(datasource.getDescription());
        view.setStatus(datasource.getStatus());
        view.setUpdateTime(datasource.getUpdateTime());
        return view;
    }

    /**
     * 装配数据集视图。
     *
     * @param dataset 数据集
     * @param datasource 所属数据源（可能为空，仅影响展示字段）
     * @return 数据集视图
     */
    public static DatasetView toDatasetView(BiDataset dataset, BiDatasource datasource) {
        DatasetView view = new DatasetView();
        view.setId(dataset.getId());
        view.setCode(dataset.getCode());
        view.setName(dataset.getName());
        view.setDatasourceId(dataset.getDatasourceId());
        view.setDatasourceCode(datasource == null ? null : datasource.getCode());
        view.setDatasourceName(datasource == null ? null : datasource.getName());
        view.setSqlText(dataset.getSqlText());
        view.setTenantColumn(dataset.getTenantColumn());
        view.setScopeType(dataset.getScopeType());
        view.setDescription(dataset.getDescription());
        view.setStatus(dataset.getStatus());
        view.setUpdateTime(dataset.getUpdateTime());
        return view;
    }

    /**
     * 装配字段视图列表。
     *
     * @param fields 字段列表
     * @return 字段视图列表
     */
    public static List<DatasetFieldView> toFieldViews(List<BiDatasetField> fields) {
        List<DatasetFieldView> views = new ArrayList<>(fields.size());
        for (BiDatasetField field : fields) {
            views.add(toFieldView(field));
        }
        return views;
    }

    /**
     * 装配单个字段视图。
     *
     * @param field 字段
     * @return 字段视图
     */
    public static DatasetFieldView toFieldView(BiDatasetField field) {
        DatasetFieldView view = new DatasetFieldView();
        view.setKey(field.getFieldKey());
        view.setLabel(field.getFieldLabel());
        view.setType(field.getSqlType() == null || field.getSqlType().isBlank()
                ? DatasetFieldType.DIMENSION.name() : field.getSqlType());
        view.setRole(field.getFieldType() == null
                ? DatasetFieldType.DIMENSION.name() : field.getFieldType().name());
        return view;
    }

    /**
     * 装配 SQL 校验结果视图。
     *
     * @param fields 字段发现结果
     * @return 校验结果（恒为通过，失败会抛业务异常）
     */
    public static DatasetValidateView toValidateView(List<BiDatasetField> fields) {
        DatasetValidateView view = new DatasetValidateView();
        view.setValid(true);
        view.setMessage(VALID_MESSAGE);
        view.setFields(toFieldViews(fields));
        return view;
    }

    /**
     * 装配预览视图。
     *
     * @param result 查询结果
     * @return 预览视图
     */
    public static PreviewView toPreviewView(BiQueryResult result) {
        PreviewView view = new PreviewView();
        List<PreviewColumnView> columns = new ArrayList<>(result.getColumns().size());
        for (BiQueryColumn column : result.getColumns()) {
            PreviewColumnView columnView = new PreviewColumnView();
            columnView.setKey(column.getKey());
            columnView.setLabel(column.getLabel());
            columnView.setType(column.getType());
            columns.add(columnView);
        }
        view.setColumns(columns);
        view.setRows(result.getRows());
        view.setTotal(result.getRows().size());
        view.setCached(false);
        view.setCostMs(result.getCostMs());
        return view;
    }
}
