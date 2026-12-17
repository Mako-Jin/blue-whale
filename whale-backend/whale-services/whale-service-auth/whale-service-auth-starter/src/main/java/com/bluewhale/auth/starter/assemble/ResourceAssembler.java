package com.bluewhale.auth.starter.assemble;

import com.bluewhale.auth.application.model.vo.ResourceSnapshotVO;
import com.bluewhale.auth.application.model.vo.ResourceVO;
import com.bluewhale.auth.interfaces.dto.response.ResourceResponse;
import com.bluewhale.auth.interfaces.dto.response.ResourceSnapshotResponse;
import org.mapstruct.Mapper;

import java.util.List;

/**
 * 接口/数据资源管理接口装配器：view object → response。
 *
 * @author BlueWhale
 */
@Mapper(componentModel = "spring")
public interface ResourceAssembler {

    /**
     * 资源视图对象 → 响应
     *
     * @param vo 资源视图对象
     * @return 资源响应
     */
    ResourceResponse toResponse(ResourceVO vo);

    /**
     * 资源视图对象列表 → 响应列表
     *
     * @param vos 资源视图对象列表
     * @return 资源响应列表
     */
    List<ResourceResponse> toResponses(List<ResourceVO> vos);

    /**
     * 资源快照视图对象 → 响应
     *
     * @param vo 资源快照视图对象
     * @return 快照响应
     */
    ResourceSnapshotResponse toSnapshotResponse(ResourceSnapshotVO vo);

    /**
     * 资源快照视图对象列表 → 响应列表
     *
     * @param vos 资源快照视图对象列表
     * @return 快照响应列表
     */
    List<ResourceSnapshotResponse> toSnapshotResponses(List<ResourceSnapshotVO> vos);
}
