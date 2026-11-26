package com.bluewhale.file.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.bluewhale.file.po.TenantQuotaPo;
import org.apache.ibatis.annotations.Mapper;

/**
 * 租户配额覆盖表 Mapper。
 *
 * <p>租户条件由行级插件按 {@code TenantContext} 自动追加；仓储层另显式传入
 * tenant_id 做双保险，避免无上下文线程跨租户读写。</p>
 *
 * @author BlueWhale
 */
@Mapper
public interface TenantQuotaMapper extends BaseMapper<TenantQuotaPo> {
}
