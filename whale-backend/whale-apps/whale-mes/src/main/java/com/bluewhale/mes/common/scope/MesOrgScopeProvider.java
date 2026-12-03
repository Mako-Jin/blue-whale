package com.bluewhale.mes.common.scope;

/**
 * 组织范围展开端口：把「可见部门」翻译成「可见车间 / 产线 / 工作中心 / 班组」。
 *
 * <p>实现放在 {@code masterdata} 上下文（车间主数据的归属在那边定义），
 * 这里只留端口，避免 {@code common} 反向依赖具体上下文的 Mapper。</p>
 *
 * @author BlueWhale
 */
public interface MesOrgScopeProvider {

    /**
     * 展开组织范围。
     *
     * @param scope 数据范围，可为 null（视为全量）
     * @return 可见组织；范围受限且无任何车间命中时返回空范围
     */
    MesVisibleOrg resolve(MesDataScope scope);
}
