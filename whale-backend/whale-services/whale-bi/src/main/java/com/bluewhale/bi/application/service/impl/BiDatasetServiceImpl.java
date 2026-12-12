package com.bluewhale.bi.application.service.impl;

import com.bluewhale.bi.application.command.DatasetSaveCommand;
import com.bluewhale.bi.application.command.DatasetValidateCommand;
import com.bluewhale.bi.application.service.BiDatasetService;
import com.bluewhale.bi.application.service.BiExtractService;
import com.bluewhale.bi.application.service.BiPreAggregateService;
import com.bluewhale.bi.application.support.BiQueryRouter;
import com.bluewhale.bi.application.support.BiScopeSupport;
import com.bluewhale.bi.application.support.BiViewAssembler;
import com.bluewhale.bi.application.view.DatasetValidateView;
import com.bluewhale.bi.application.view.DatasetView;
import com.bluewhale.bi.application.view.PreviewView;
import com.bluewhale.bi.domain.exception.BiErrorCode;
import com.bluewhale.bi.domain.extract.BiExtractNames;
import com.bluewhale.bi.domain.model.BiDataset;
import com.bluewhale.bi.domain.model.BiDatasetField;
import com.bluewhale.bi.domain.model.BiDatasource;
import com.bluewhale.bi.domain.model.BiQueryResult;
import com.bluewhale.bi.domain.model.DatasetFieldType;
import com.bluewhale.bi.domain.query.BiQueryEngine;
import com.bluewhale.bi.domain.repository.BiChartRepository;
import com.bluewhale.bi.domain.repository.BiDatasetFieldRepository;
import com.bluewhale.bi.domain.repository.BiDatasetRepository;
import com.bluewhale.bi.domain.repository.BiDatasourceRepository;
import com.bluewhale.bi.domain.repository.BiScopeMemberRepository;
import com.bluewhale.bi.domain.scope.BiScopeFilter;
import com.bluewhale.bi.domain.scope.BiScopeRules;
import com.bluewhale.bi.domain.security.BiSecretCipher;
import com.bluewhale.bi.domain.sql.BiSqlGuard;
import com.bluewhale.common.context.RequestContextHolder;
import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.common.tenant.TenantContext;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * BI 数据集用例实现。
 *
 * <p>保存链路是固定顺序：AST 白名单 → 字段发现 → 结果列含租户列 → 落库 + 覆盖字段。
 * 任何一步失败都不落库，避免出现「SQL 存进去了但租户列缺失」的半成品数据集。</p>
 *
 * @author BlueWhale
 */
@Service
@RequiredArgsConstructor
public class BiDatasetServiceImpl implements BiDatasetService {

    /** 单页最多返回条数 */
    private static final int MAX_PAGE_SIZE = 200;

    /** 直连模式 */
    private static final String DIRECT = "DIRECT";

    /** 抽取模式 */
    private static final String EXTRACT = "EXTRACT";

    private final BiDatasetRepository datasetRepository;

    private final BiDatasetFieldRepository fieldRepository;

    private final BiChartRepository chartRepository;

    private final BiDatasourceRepository datasourceRepository;

    private final BiScopeMemberRepository scopeMemberRepository;

    private final BiSecretCipher secretCipher;

    private final BiQueryEngine queryEngine;

    private final BiQueryRouter queryRouter;

    private final BiScopeSupport scopeSupport;

    private final BiExtractService extractService;

    private final BiPreAggregateService preAggregateService;

    @Override
    public PageResult<DatasetView> page(int current, int size, String keyword, Long datasourceId) {
        TenantContext.requireId();
        int pageNo = Math.max(current, 1);
        int pageSize = Math.min(Math.max(size, 1), MAX_PAGE_SIZE);
        List<BiDataset> datasets = datasetRepository.page(keyword, datasourceId, pageNo, pageSize);
        Map<Long, BiDatasource> datasourceMap = loadDatasources(datasets);
        List<DatasetView> records = datasets.stream()
                .map(dataset -> BiViewAssembler.toDatasetView(dataset,
                        datasourceMap.get(dataset.getDatasourceId())))
                .toList();
        return PageResult.of(records, datasetRepository.count(keyword, datasourceId), pageNo, pageSize);
    }

    @Override
    public DatasetView detail(Long id) {
        TenantContext.requireId();
        BiDataset dataset = requireDataset(id);
        return BiViewAssembler.toDatasetView(dataset, requireDatasource(dataset.getDatasourceId()),
                fieldRepository.listByDatasetId(id));
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public DatasetView create(DatasetSaveCommand command) {
        TenantContext.requireId();
        if (datasetRepository.findByCode(command.getCode()).isPresent()) {
            throw BiErrorCode.exception(BiErrorCode.DATASET_CODE_CONFLICT);
        }
        BiDatasource datasource = requireDatasource(command.getDatasourceId());
        BiDataset dataset = new BiDataset();
        apply(dataset, command);
        List<BiDatasetField> fields = validateAndDiscover(datasource, dataset);
        requireExtractFields(dataset, fields, command.getWatermarkField());
        datasetRepository.insert(dataset);
        fieldRepository.replace(dataset.getId(), fields);
        extractService.syncForDataset(dataset, fields, command.getWatermarkField());
        return BiViewAssembler.toDatasetView(dataset, datasource);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public DatasetView update(Long id, DatasetSaveCommand command) {
        TenantContext.requireId();
        BiDataset dataset = requireDataset(id);
        boolean codeChanged = !dataset.getCode().equals(command.getCode());
        if (codeChanged && datasetRepository.findByCode(command.getCode()).isPresent()) {
            throw BiErrorCode.exception(BiErrorCode.DATASET_CODE_CONFLICT);
        }
        BiDatasource datasource = requireDatasource(command.getDatasourceId());
        apply(dataset, command);
        List<BiDatasetField> fields = validateAndDiscover(datasource, dataset);
        requireExtractFields(dataset, fields, command.getWatermarkField());
        if (!dataset.isExtract()) {
            extractService.removeForDataset(id);
        }
        datasetRepository.update(dataset);
        fieldRepository.replace(id, fields);
        extractService.syncForDataset(dataset, fields, command.getWatermarkField());
        return BiViewAssembler.toDatasetView(dataset, datasource);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void delete(Long id) {
        TenantContext.requireId();
        requireDataset(id);
        if (chartRepository.existsByDatasetId(id)) {
            throw BiErrorCode.exception(BiErrorCode.DATASET_IN_USE);
        }
        extractService.removeForDataset(id);
        preAggregateService.removeForDataset(id);
        scopeMemberRepository.deleteByDatasetId(id);
        fieldRepository.replace(id, List.of());
        datasetRepository.deleteById(id);
    }

    @Override
    public DatasetValidateView validate(DatasetValidateCommand command) {
        TenantContext.requireId();
        BiDatasource datasource = requireDatasource(command.getDatasourceId());
        String sql = command.getSqlText().trim();
        BiSqlGuard.validate(sql);
        List<BiDatasetField> fields = discover(datasource, sql);
        BiSqlGuard.requireTenantColumn(labels(fields), BiSqlGuard.DEFAULT_TENANT_COLUMN);
        return BiViewAssembler.toValidateView(fields);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public DatasetValidateView refreshFields(Long id) {
        TenantContext.requireId();
        BiDataset dataset = requireDataset(id);
        BiDatasource datasource = requireDatasource(dataset.getDatasourceId());
        List<BiDatasetField> fields = validateAndDiscover(datasource, dataset);
        fieldRepository.replace(id, fields);
        if (dataset.isExtract()) {
            extractService.refreshForDataset(dataset, fields);
        }
        return BiViewAssembler.toValidateView(fields);
    }

    @Override
    public PreviewView preview(Long id) {
        long tenantId = TenantContext.requireId();
        BiDataset dataset = requireDataset(id);
        BiDatasource datasource = requireDatasource(dataset.getDatasourceId());
        BiScopeFilter scope = scopeSupport.filterOf(dataset, RequestContextHolder.getUserId());
        BiQueryResult result = queryRouter.preview(dataset, datasource, tenantId, scope);
        return BiViewAssembler.toPreviewView(result);
    }

    @Override
    public long count() {
        return datasetRepository.countAll();
    }

    /**
     * 校验 SQL 并发现字段，同时强制结果列包含租户列与所声明的范围列。
     *
     * @param datasource 数据源
     * @param dataset 数据集（SQL、租户列与范围声明已填充）
     * @return 字段发现结果
     * @throws BizException SQL 不合法、缺少租户列或范围列
     */
    private List<BiDatasetField> validateAndDiscover(BiDatasource datasource, BiDataset dataset) {
        BiSqlGuard.validate(dataset.getSqlText());
        List<BiDatasetField> fields = discover(datasource, dataset.getSqlText());
        BiSqlGuard.requireTenantColumn(labels(fields), dataset.getTenantColumn());
        dataset.setScopeColumn(BiScopeRules.normalizeScopeColumn(dataset.getScopeType(),
                dataset.getScopeColumn(), fields));
        return fields;
    }

    /**
     * 调用查询引擎做字段发现（用解密后的口令建/取连接池）。
     *
     * @param datasource 数据源
     * @param sql 已校验的 SQL
     * @return 字段发现结果
     * @throws BizException 口令解密或查询失败
     */
    private List<BiDatasetField> discover(BiDatasource datasource, String sql) {
        String password = secretCipher.decrypt(datasource.getPasswordCipher());
        return queryEngine.discoverFields(datasource, password, sql);
    }

    /**
     * 批量加载数据集所属数据源（列表页回填编码/名称，避免逐行查库）。
     *
     * @param datasets 数据集列表
     * @return 数据源主键 → 数据源
     */
    private Map<Long, BiDatasource> loadDatasources(List<BiDataset> datasets) {
        Set<Long> ids = new HashSet<>();
        for (BiDataset dataset : datasets) {
            if (dataset.getDatasourceId() != null) {
                ids.add(dataset.getDatasourceId());
            }
        }
        if (ids.isEmpty()) {
            return Map.of();
        }
        Map<Long, BiDatasource> result = new HashMap<>(ids.size());
        for (BiDatasource datasource : datasourceRepository.listByIds(ids)) {
            result.put(datasource.getId(), datasource);
        }
        return result;
    }

    /**
     * 提取字段标签列表。
     *
     * @param fields 字段列表
     * @return 列标签列表
     */
    private List<String> labels(List<BiDatasetField> fields) {
        List<String> labels = new ArrayList<>(fields.size());
        for (BiDatasetField field : fields) {
            labels.add(field.getFieldKey());
        }
        return labels;
    }

    /**
     * 按主键加载数据集。
     *
     * @param id 主键
     * @return 数据集
     * @throws BizException 不存在
     */
    private BiDataset requireDataset(Long id) {
        if (id == null) {
            throw BiErrorCode.exception(BiErrorCode.DATASET_NOT_FOUND);
        }
        return datasetRepository.findById(id)
                .orElseThrow(() -> BiErrorCode.exception(BiErrorCode.DATASET_NOT_FOUND));
    }

    /**
     * 按主键加载数据源。
     *
     * @param id 数据源主键
     * @return 数据源
     * @throws BizException 不存在
     */
    private BiDatasource requireDatasource(Long id) {
        if (id == null) {
            throw BiErrorCode.exception(BiErrorCode.DATASOURCE_NOT_FOUND);
        }
        return datasourceRepository.findById(id)
                .orElseThrow(() -> BiErrorCode.exception(BiErrorCode.DATASOURCE_NOT_FOUND));
    }

    /**
     * 把命令写入数据集。
     *
     * @param dataset 数据集
     * @param command 命令
     * @throws BizException 范围类型不受支持
     */
    private void apply(BiDataset dataset, DatasetSaveCommand command) {
        dataset.setCode(command.getCode().trim());
        dataset.setName(command.getName().trim());
        dataset.setDatasourceId(command.getDatasourceId());
        dataset.setSourceMode(normalizeSourceMode(command.getSourceMode()));
        if (!dataset.isExtract()) {
            dataset.setExtractTable(null);
        }
        dataset.setSqlText(command.getSqlText().trim());
        dataset.setTenantColumn(StringUtils.hasText(command.getTenantColumn())
                ? command.getTenantColumn().trim() : BiSqlGuard.DEFAULT_TENANT_COLUMN);
        dataset.setScopeType(BiScopeRules.normalizeScopeType(command.getScopeType()));
        dataset.setScopeColumn(StringUtils.hasText(command.getScopeColumn())
                ? command.getScopeColumn().trim() : null);
        dataset.setDescription(StringUtils.hasText(command.getDescription())
                ? command.getDescription().trim() : null);
        if (dataset.getId() == null) {
            dataset.setStatus(1);
        }
    }

    /**
     * 归一化取数模式：留空按 DIRECT。
     *
     * @param value 取数模式
     * @return DIRECT / EXTRACT
     */
    private String normalizeSourceMode(String value) {
        String normalized = StringUtils.hasText(value)
                ? value.trim().toUpperCase(Locale.ROOT) : DIRECT;
        if (!DIRECT.equals(normalized) && !EXTRACT.equals(normalized)) {
            throw BiErrorCode.exception(BiErrorCode.SOURCE_MODE_UNSUPPORTED);
        }
        return normalized;
    }

    /**
     * 抽取模式的前置校验：字段名可作宽表列、水位字段在字段内且非纯维度。
     *
     * <p>在落库前失败，避免「数据集已写入、宽表却建不出来」的半成品状态。</p>
     *
     * @param dataset 数据集
     * @param fields 字段
     * @param watermarkField 水位字段（可空）
     */
    private void requireExtractFields(BiDataset dataset, List<BiDatasetField> fields,
                                      String watermarkField) {
        if (!dataset.isExtract()) {
            return;
        }
        BiExtractNames.requireColumns(labels(fields));
        if (!StringUtils.hasText(watermarkField)) {
            return;
        }
        String watermark = watermarkField.trim();
        boolean matched = fields.stream().anyMatch(field -> field.getFieldKey() != null
                && field.getFieldKey().equalsIgnoreCase(watermark)
                && field.getFieldType() != DatasetFieldType.DIMENSION);
        if (!matched) {
            throw BiErrorCode.exception(BiErrorCode.EXTRACT_WATERMARK_FIELD_INVALID,
                    "水位字段必须是数据集内的时间或数值字段：" + watermark);
        }
    }
}
