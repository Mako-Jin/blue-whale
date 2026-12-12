package com.bluewhale.bi.application.support;

import com.bluewhale.bi.domain.exception.BiErrorCode;
import com.bluewhale.bi.domain.model.BiDataset;
import com.bluewhale.bi.domain.repository.BiScopeMemberRepository;
import com.bluewhale.bi.domain.scope.BiScopeFilter;
import com.bluewhale.bi.domain.scope.BiScopeResolver;
import com.bluewhale.bi.domain.scope.BiScopeRules;
import com.bluewhale.bi.domain.scope.BiUserScope;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.regex.Pattern;

/**
 * 行级范围解析：把「数据集声明的范围列」与「当前用户的数据范围」组合成查询谓词。
 *
 * <p><b>组合口径</b>（写进契约，调用方按此预期）：</p>
 * <ul>
 *   <li>{@code TENANT}/{@code ALL} 数据集：不追加行级条件，租户条件仍由编译层强制；</li>
 *   <li>{@code SELF} 数据集：范围列 = 当前用户 ID；缺少身份直接拒绝；</li>
 *   <li>{@code DEPT} 数据集：按 auth 返回的可见部门收窄——{@code ALL} 用户不过滤，
 *       {@code DEPT}/{@code DEPT_AND_CHILD} 按部门集合，{@code SELF} 用户查不到
 *       （数据集粒度是部门，无法收窄到「仅本人」，宁可恒假也不放大）；</li>
 *   <li>{@code CUSTOM} 数据集：按 {@code bi_scope_member} 映射取「用户本身 + 可见部门」
 *       命中的范围值并集，{@code ALL} 用户不过滤；一条都没命中则恒假。</li>
 * </ul>
 *
 * <p><b>失败关闭</b>：auth 不可用、用户无部门归属、数据集缺范围列、CUSTOM 无映射，
 * 全部走拒绝/恒假，不返回「不过滤」。</p>
 *
 * @author BlueWhale
 */
@Component
@RequiredArgsConstructor
public class BiScopeSupport {

    /** 纯数字取值（映射值转 Long 后与 BIGINT 范围列比较） */
    private static final Pattern NUMERIC = Pattern.compile("^-?\\d{1,19}$");

    private final BiScopeResolver resolver;

    private final BiScopeMemberRepository memberRepository;

    /**
     * 计算数据集在当前用户下的行级范围条件。
     *
     * @param dataset 数据集
     * @param userId 当前用户（可空；定时任务/开放接口/匿名嵌入为空）
     * @return 范围条件（恒非空）
     * @throws com.bluewhale.common.core.exception.BizException 缺少身份或数据范围不可用
     */
    public BiScopeFilter filterOf(BiDataset dataset, Long userId) {
        String scopeType = BiScopeRules.normalizeScopeType(dataset.getScopeType());
        if (!BiScopeRules.isRowScoped(scopeType)) {
            return BiScopeFilter.none();
        }
        String column = requireScopeColumn(dataset);
        if (BiScopeRules.SELF.equals(scopeType)) {
            if (userId == null || userId <= 0) {
                throw BiErrorCode.exception(BiErrorCode.SCOPE_IDENTITY_MISSING,
                        "数据集 " + dataset.getCode() + " 声明 SELF 范围");
            }
            return BiScopeFilter.equals(column, userId);
        }
        if (BiScopeRules.CUSTOM.equals(scopeType)) {
            return customFilter(dataset, column, userId);
        }
        if (userId == null || userId <= 0) {
            throw BiErrorCode.exception(BiErrorCode.SCOPE_IDENTITY_MISSING,
                    "数据集 " + dataset.getCode() + " 声明 DEPT 范围");
        }
        BiUserScope scope = resolver.resolve(userId).orElseThrow(() -> BiErrorCode.exception(
                BiErrorCode.SCOPE_RESOLVE_FAILED, "userId=" + userId));
        return toFilter(column, scope);
    }

    /**
     * CUSTOM 数据集：按映射表取交集并集。
     *
     * <p>ALL 用户直接不过滤（与 DEPT 同口径：全租户授权已经覆盖映射）；
     * 其余层级取「用户映射 + 可见部门映射」的并集，没有命中即恒假。</p>
     *
     * @param dataset 数据集
     * @param column 范围列
     * @param userId 当前用户
     * @return 范围条件
     */
    private BiScopeFilter customFilter(BiDataset dataset, String column, Long userId) {
        if (userId == null || userId <= 0) {
            throw BiErrorCode.exception(BiErrorCode.SCOPE_IDENTITY_MISSING,
                    "数据集 " + dataset.getCode() + " 声明 CUSTOM 范围");
        }
        BiUserScope scope = resolver.resolve(userId).orElseThrow(() -> BiErrorCode.exception(
                BiErrorCode.SCOPE_RESOLVE_FAILED, "userId=" + userId));
        if (scope.all()) {
            return BiScopeFilter.none();
        }
        List<Long> deptIds = scope.getLevel() == BiUserScope.Level.SELF
                ? List.of() : new ArrayList<>(scope.getDeptIds());
        List<String> values = memberRepository.listScopeValues(dataset.getId(), userId, deptIds);
        if (values.isEmpty()) {
            return BiScopeFilter.deny("custom-no-mapping");
        }
        return BiScopeFilter.in(column, toBindValues(values));
    }

    /**
     * 映射值转绑定值：纯数字转 Long，其余按字符串绑定。
     *
     * <p>MySQL 可以把字符串常量与 BIGINT 列隐式比较，PostgreSQL/Kingbase 不行；
     * 按实际形态绑定，避免同一段编译结果在不同方言上一个能跑一个报错。</p>
     *
     * @param values 映射值
     * @return 绑定值（去重、保序）
     */
    private List<Object> toBindValues(List<String> values) {
        LinkedHashSet<Object> bindings = new LinkedHashSet<>();
        for (String value : values) {
            if (value == null) {
                continue;
            }
            String trimmed = value.trim();
            if (trimmed.isEmpty()) {
                continue;
            }
            bindings.add(toBinding(trimmed));
        }
        return new ArrayList<>(bindings);
    }

    /**
     * 单个映射值转绑定值（超出 long 范围时保留字符串，交给数据源按字符串比较）。
     *
     * @param value 已 trim 的映射值
     * @return 绑定值
     */
    private Object toBinding(String value) {
        if (!NUMERIC.matcher(value).matches()) {
            return value;
        }
        try {
            return Long.valueOf(value);
        } catch (NumberFormatException exception) {
            return value;
        }
    }

    /**
     * 数据范围 → 查询条件。
     *
     * @param column 范围列
     * @param scope 用户数据范围
     * @return 范围条件
     */
    private BiScopeFilter toFilter(String column, BiUserScope scope) {
        if (scope.all()) {
            return BiScopeFilter.none();
        }
        if (scope.getLevel() == BiUserScope.Level.DEPT) {
            return scope.getDeptId() == null
                    ? BiScopeFilter.deny("no-dept") : BiScopeFilter.in(column, List.of(scope.getDeptId()));
        }
        if (scope.getLevel() == BiUserScope.Level.DEPT_AND_CHILD) {
            if (scope.getDeptIds().isEmpty()) {
                return BiScopeFilter.deny("no-dept");
            }
            return BiScopeFilter.in(column, new ArrayList<>(scope.getDeptIds()));
        }
        // SELF 用户看不到「部门粒度」数据集的任何行：没有更细的归属列可判
        return BiScopeFilter.deny("dept-scope-cannot-narrow-self");
    }

    /**
     * 取数据集声明的范围列（缺失/非法按失败关闭处理）。
     *
     * @param dataset 数据集
     * @return 范围列
     * @throws com.bluewhale.common.core.exception.BizException 未声明范围列
     */
    private String requireScopeColumn(BiDataset dataset) {
        String column = dataset.getScopeColumn() == null ? "" : dataset.getScopeColumn().trim();
        if (column.isEmpty()) {
            throw BiErrorCode.exception(BiErrorCode.SCOPE_COLUMN_REQUIRED,
                    dataset.getScopeType() + "：" + dataset.getCode());
        }
        return column;
    }
}
