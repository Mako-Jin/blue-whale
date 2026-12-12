package com.bluewhale.bi.application.support;

import com.bluewhale.bi.domain.exception.BiErrorCode;
import com.bluewhale.bi.domain.model.BiDataset;
import com.bluewhale.bi.domain.scope.BiScopeFilter;
import com.bluewhale.bi.domain.scope.BiScopeResolver;
import com.bluewhale.bi.domain.scope.BiScopeRules;
import com.bluewhale.bi.domain.scope.BiUserScope;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;

/**
 * 行级范围解析：把「数据集声明的范围列」与「当前用户的数据范围」组合成查询谓词。
 *
 * <p><b>组合口径</b>（写进契约，调用方按此预期）：</p>
 * <ul>
 *   <li>{@code TENANT}/{@code ALL} 数据集：不追加行级条件，租户条件仍由编译层强制；</li>
 *   <li>{@code SELF} 数据集：范围列 = 当前用户 ID；缺少身份直接拒绝；</li>
 *   <li>{@code DEPT} 数据集：按 auth 返回的可见部门收窄——{@code ALL} 用户不过滤，
 *       {@code DEPT}/{@code DEPT_AND_CHILD} 按部门集合，{@code SELF} 用户查不到
 *       （数据集粒度是部门，无法收窄到「仅本人」，宁可恒假也不放大）。</li>
 * </ul>
 *
 * <p><b>失败关闭</b>：auth 不可用、用户无部门归属、数据集缺范围列，全部走拒绝/恒假，
 * 不返回「不过滤」。</p>
 *
 * @author BlueWhale
 */
@Component
@RequiredArgsConstructor
public class BiScopeSupport {

    private final BiScopeResolver resolver;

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
        if (userId == null || userId <= 0) {
            throw BiErrorCode.exception(BiErrorCode.SCOPE_IDENTITY_MISSING,
                    "数据集 " + dataset.getCode() + " 声明 DEPT 范围");
        }
        BiUserScope scope = resolver.resolve(userId).orElseThrow(() -> BiErrorCode.exception(
                BiErrorCode.SCOPE_RESOLVE_FAILED, "userId=" + userId));
        return toFilter(column, scope);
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
