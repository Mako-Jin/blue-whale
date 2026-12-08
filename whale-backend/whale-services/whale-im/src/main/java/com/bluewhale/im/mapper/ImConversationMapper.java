package com.bluewhale.im.mapper;

import com.baomidou.mybatisplus.annotation.InterceptorIgnore;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.bluewhale.im.po.ImConversationPo;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

/**
 * 会话 Mapper。
 *
 * <p>无需 {@code @Mapper} 注解：由 {@code MybatisPlusConfig} 的
 * {@code @MapperScan("com.bluewhale.**.mapper")} 统一扫描注册。</p>
 *
 * @author BlueWhale
 */
public interface ImConversationMapper extends BaseMapper<ImConversationPo> {

    /**
     * 按主键读取会话并带上真实归属租户，<b>绕过租户插件</b>。
     *
     * <p>用途是成员校验的第二道闸：租户插件在 {@code TenantContext} 为空（后台线程、
     * 未传播上下文）或表被误加入忽略白名单时会整体跳过过滤，此时仅靠 {@code selectById}
     * 无法暴露跨租户访问。这里显式取回 {@code tenant_id}，由
     * {@code ImConversationGuard} 与当前租户比对，做到「插件失效也不放行」。</p>
     *
     * <p>逻辑删除条件手写（绕过插件后 {@code @TableLogic} 不再自动追加）。</p>
     *
     * @param id 会话ID
     * @return 会话（含 {@code tenantId}）；不存在或已删除返回 {@code null}
     */
    @InterceptorIgnore(tenantLine = "true")
    @Select("SELECT id, tenant_id, type, title, owner_id, pair_key, last_seq, last_message_id, "
            + "last_active_at, create_time, update_time, deleted "
            + "FROM im_conversation WHERE id = #{id} AND deleted = 0")
    ImConversationPo selectByIdWithTenant(@Param("id") Long id);
}
