package com.bluewhale.bi.application.support;

import com.bluewhale.bi.application.view.ChartColumnView;
import com.bluewhale.bi.application.view.ChartDataView;
import com.bluewhale.bi.application.view.ChartView;
import com.bluewhale.bi.application.view.DashboardVersionView;
import com.bluewhale.bi.application.view.DashboardView;
import com.bluewhale.bi.application.view.DatasetFieldView;
import com.bluewhale.bi.application.view.DatasetValidateView;
import com.bluewhale.bi.application.view.DatasetView;
import com.bluewhale.bi.application.view.DatasourceView;
import com.bluewhale.bi.application.view.PreviewColumnView;
import com.bluewhale.bi.application.view.PreviewView;
import com.bluewhale.bi.domain.model.BiChart;
import com.bluewhale.bi.domain.model.BiDashboard;
import com.bluewhale.bi.domain.model.BiDashboardVersion;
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
        return toDatasetView(dataset, datasource, null);
    }

    /**
     * 装配数据集视图（详情带字段明细）。
     *
     * @param dataset 数据集
     * @param datasource 所属数据源（可能为空）
     * @param fields 字段明细（列表页传 {@code null} 避免 N+1）
     * @return 数据集视图
     */
    public static DatasetView toDatasetView(BiDataset dataset, BiDatasource datasource,
                                            List<BiDatasetField> fields) {
        DatasetView view = new DatasetView();
        view.setId(dataset.getId());
        view.setCode(dataset.getCode());
        view.setName(dataset.getName());
        view.setDatasourceId(dataset.getDatasourceId());
        view.setDatasourceCode(datasource == null ? null : datasource.getCode());
        view.setDatasourceName(datasource == null ? null : datasource.getName());
        view.setSourceMode(dataset.getSourceMode());
        view.setExtractTable(dataset.getExtractTable());
        view.setSqlText(dataset.getSqlText());
        view.setTenantColumn(dataset.getTenantColumn());
        view.setScopeType(dataset.getScopeType());
        view.setScopeColumn(dataset.getScopeColumn());
        view.setDescription(dataset.getDescription());
        view.setStatus(dataset.getStatus());
        view.setUpdateTime(dataset.getUpdateTime());
        view.setFields(fields == null ? null : toFieldViews(fields));
        return view;
    }

    /**
     * 装配图表视图。
     *
     * @param chart 图表
     * @param dataset 所属数据集（可能为空，仅影响展示字段）
     * @return 图表视图
     */
    public static ChartView toChartView(BiChart chart, BiDataset dataset) {
        ChartView view = new ChartView();
        view.setId(chart.getId());
        view.setCode(chart.getCode());
        view.setName(chart.getName());
        view.setDatasetId(chart.getDatasetId());
        view.setDatasetCode(dataset == null ? null : dataset.getCode());
        view.setDatasetName(dataset == null ? null : dataset.getName());
        view.setChartType(chart.getChartType());
        view.setSlotJson(chart.getSlotJson());
        view.setStyleJson(chart.getStyleJson());
        view.setFilterJson(chart.getFilterJson());
        view.setTopN(chart.getTopN());
        view.setStatus(chart.getStatus());
        view.setDescription(chart.getDescription());
        view.setUpdateTime(chart.getUpdateTime());
        return view;
    }

    /**
     * 装配大屏视图。
     *
     * @param dashboard 大屏
     * @return 大屏视图
     */
    public static DashboardView toDashboardView(BiDashboard dashboard) {
        DashboardView view = new DashboardView();
        view.setId(dashboard.getId());
        view.setCode(dashboard.getCode());
        view.setName(dashboard.getName());
        view.setLayoutMode(dashboard.getLayoutMode());
        view.setDesignWidth(dashboard.getDesignWidth());
        view.setDesignHeight(dashboard.getDesignHeight());
        view.setLayoutJson(dashboard.getLayoutJson());
        view.setThemeId(dashboard.getThemeId());
        view.setFolderId(dashboard.getFolderId());
        view.setStatus(dashboard.getStatus());
        view.setDescription(dashboard.getDescription());
        view.setVersion(dashboard.getVersion());
        view.setUpdateTime(dashboard.getUpdateTime());
        return view;
    }

    /**
     * 装配发布版本视图。
     *
     * @param version 版本
     * @return 版本视图
     */
    public static DashboardVersionView toDashboardVersionView(BiDashboardVersion version) {
        DashboardVersionView view = new DashboardVersionView();
        view.setVersionNo(version.getVersionNo());
        view.setPublishedBy(version.getPublishedBy());
        view.setPublishedAt(version.getPublishedAt());
        view.setRemark(version.getRemark());
        return view;
    }

    /**
     * 装配图表取数视图。
     *
     * @param result 查询结果（列元数据已由编译层覆盖）
     * @return 图表数据视图
     */
    public static ChartDataView toChartDataView(BiQueryResult result) {
        ChartDataView view = new ChartDataView();
        List<ChartColumnView> columns = new ArrayList<>(result.getColumns().size());
        for (BiQueryColumn column : result.getColumns()) {
            ChartColumnView columnView = new ChartColumnView();
            columnView.setKey(column.getKey());
            columnView.setLabel(column.getLabel());
            columnView.setType(column.getType());
            columnView.setField(column.getField());
            columnView.setRole(column.getRole());
            columnView.setAgg(column.getAgg());
            columnView.setFormat(column.getFormat());
            columns.add(columnView);
        }
        view.setColumns(columns);
        view.setRows(result.getRows());
        view.setTotal(result.getRows().size());
        view.setCached(false);
        view.setTruncated(result.isTruncated());
        view.setCostMs(result.getCostMs());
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
