package com.bluewhale.bi.application.service.impl;

import com.bluewhale.bi.application.command.DatasourceSaveCommand;
import com.bluewhale.bi.application.command.DatasourceTestCommand;
import com.bluewhale.bi.application.service.BiDatasourceService;
import com.bluewhale.bi.application.support.BiViewAssembler;
import com.bluewhale.bi.application.view.ConnectionTestView;
import com.bluewhale.bi.application.view.DatasourceView;
import com.bluewhale.bi.domain.exception.BiErrorCode;
import com.bluewhale.bi.domain.model.BiDatasource;
import com.bluewhale.bi.domain.query.BiQueryEngine;
import com.bluewhale.bi.domain.repository.BiDatasetRepository;
import com.bluewhale.bi.domain.repository.BiDatasourceRepository;
import com.bluewhale.bi.domain.security.BiSecretCipher;
import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.common.tenant.TenantContext;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.util.List;
import java.util.Locale;

/**
 * BI 数据源用例实现。
 *
 * <p>四个不变量：租户上下文缺失直接 400；数据源增删改与试连只允许平台租户；
 * 密码只写不读（落库即密文）；连接参数变化后立即关闭旧连接池，避免继续用旧凭据查业务库。</p>
 *
 * @author BlueWhale
 */
@Service
@RequiredArgsConstructor
public class BiDatasourceServiceImpl implements BiDatasourceService {

    /** 单页最多返回条数 */
    private static final int MAX_PAGE_SIZE = 200;

    /** M0 唯一支持的数据源类型 / 方言 */
    private static final String MYSQL = "MYSQL";

    /** 试连成功提示 */
    private static final String CONNECT_OK = "连接成功";

    private final BiDatasourceRepository datasourceRepository;

    private final BiDatasetRepository datasetRepository;

    private final BiSecretCipher secretCipher;

    private final BiQueryEngine queryEngine;

    @Override
    public PageResult<DatasourceView> page(int current, int size, String keyword, Integer status) {
        TenantContext.requireId();
        int pageNo = Math.max(current, 1);
        int pageSize = Math.min(Math.max(size, 1), MAX_PAGE_SIZE);
        List<DatasourceView> records = datasourceRepository.page(keyword, status, pageNo, pageSize).stream()
                .map(BiViewAssembler::toDatasourceView)
                .toList();
        return PageResult.of(records, datasourceRepository.count(keyword, status), pageNo, pageSize);
    }

    @Override
    public DatasourceView detail(Long id) {
        TenantContext.requireId();
        return BiViewAssembler.toDatasourceView(requireDatasource(id));
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public DatasourceView create(DatasourceSaveCommand command) {
        requirePlatformTenant();
        if (datasourceRepository.findByCode(command.getCode()).isPresent()) {
            throw BiErrorCode.exception(BiErrorCode.DATASOURCE_CODE_CONFLICT);
        }
        if (!StringUtils.hasText(command.getPassword())) {
            throw BiErrorCode.exception(BiErrorCode.DATASOURCE_PASSWORD_REQUIRED);
        }
        BiDatasource datasource = new BiDatasource();
        apply(datasource, command, true);
        datasourceRepository.insert(datasource);
        return BiViewAssembler.toDatasourceView(datasource);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public DatasourceView update(Long id, DatasourceSaveCommand command) {
        requirePlatformTenant();
        BiDatasource datasource = requireDatasource(id);
        boolean codeChanged = !datasource.getCode().equals(command.getCode());
        if (codeChanged && datasourceRepository.findByCode(command.getCode()).isPresent()) {
            throw BiErrorCode.exception(BiErrorCode.DATASOURCE_CODE_CONFLICT);
        }
        apply(datasource, command, false);
        datasourceRepository.update(datasource);
        // 连接参数或口令可能已变化：旧池必须作废，否则会继续用旧凭据连业务库
        queryEngine.evict(id);
        return BiViewAssembler.toDatasourceView(datasource);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void delete(Long id) {
        requirePlatformTenant();
        requireDatasource(id);
        if (datasetRepository.existsByDatasourceId(id)) {
            throw BiErrorCode.exception(BiErrorCode.DATASOURCE_IN_USE);
        }
        datasourceRepository.deleteById(id);
        queryEngine.evict(id);
    }

    @Override
    public ConnectionTestView testConnection(Long id) {
        requirePlatformTenant();
        BiDatasource datasource = requireDatasource(id);
        String password = secretCipher.decrypt(datasource.getPasswordCipher());
        return test(datasource, password);
    }

    @Override
    public ConnectionTestView testConnection(DatasourceTestCommand command) {
        requirePlatformTenant();
        BiDatasource datasource = new BiDatasource();
        datasource.setType(normalizeType(command.getType()));
        datasource.setDialect(normalizeType(command.getDialect()));
        datasource.setHost(command.getHost());
        datasource.setPort(command.getPort());
        datasource.setDatabaseName(command.getDatabaseName());
        datasource.setUsername(command.getUsername());
        return test(datasource, command.getPassword());
    }

    @Override
    public long count() {
        return datasourceRepository.countAll();
    }

    /**
     * 执行试连并包装成前端可展示的结果。
     *
     * @param datasource 数据源配置
     * @param password 明文密码
     * @return 连接测试结果（失败时 {@code success=false}，不抛业务异常）
     */
    private ConnectionTestView test(BiDatasource datasource, String password) {
        long start = System.currentTimeMillis();
        try {
            long cost = queryEngine.testConnection(datasource, password);
            return toConnectionView(true, CONNECT_OK, cost);
        } catch (BizException exception) {
            return toConnectionView(false, exception.getMessage(), System.currentTimeMillis() - start);
        }
    }

    /**
     * 校验当前请求来自平台租户。
     *
     * @throws BizException 缺少租户上下文或非平台租户
     */
    private void requirePlatformTenant() {
        Long tenantId = TenantContext.requireId();
        if (tenantId.longValue() != TenantContext.DEFAULT_TENANT_ID) {
            throw BiErrorCode.exception(BiErrorCode.PLATFORM_TENANT_ONLY);
        }
    }

    /**
     * 按主键加载数据源。
     *
     * @param id 主键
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
     * 把命令写入数据源。
     *
     * @param datasource 数据源
     * @param command 命令
     * @param create 是否新建（新建必须带密码）
     */
    private void apply(BiDatasource datasource, DatasourceSaveCommand command, boolean create) {
        datasource.setCode(command.getCode().trim());
        datasource.setName(command.getName().trim());
        datasource.setType(normalizeType(command.getType()));
        datasource.setDialect(normalizeType(command.getDialect()));
        datasource.setHost(command.getHost().trim().toLowerCase(Locale.ROOT));
        datasource.setPort(command.getPort());
        datasource.setDatabaseName(command.getDatabaseName().trim());
        datasource.setUsername(command.getUsername().trim());
        datasource.setDescription(StringUtils.hasText(command.getDescription())
                ? command.getDescription().trim() : null);
        if (create) {
            datasource.setStatus(1);
        }
        if (StringUtils.hasText(command.getPassword())) {
            datasource.setPasswordCipher(secretCipher.encrypt(command.getPassword()));
        }
    }

    /**
     * 归一化数据源类型 / 方言，M0 只支持 MySQL。
     *
     * @param value 类型或方言
     * @return 归一化后的取值
     * @throws BizException 取值不受支持
     */
    private String normalizeType(String value) {
        String normalized = StringUtils.hasText(value) ? value.trim().toUpperCase(Locale.ROOT) : MYSQL;
        if (!MYSQL.equals(normalized)) {
            throw BiErrorCode.exception(BiErrorCode.DATASOURCE_CONFIG_INVALID, "M0 仅支持 MYSQL");
        }
        return normalized;
    }

    /**
     * 装配连接测试结果。
     *
     * @param success 是否成功
     * @param message 结果说明
     * @param costMs 耗时（毫秒）
     * @return 连接测试视图
     */
    private ConnectionTestView toConnectionView(boolean success, String message, long costMs) {
        ConnectionTestView view = new ConnectionTestView();
        view.setSuccess(success);
        view.setMessage(message);
        view.setCostMs(costMs);
        return view;
    }
}
