package com.bluewhale.auth.application.service;

import com.bluewhale.auth.application.model.vo.OpenApiDocVO;
import com.bluewhale.auth.application.model.vo.OpenApiServiceVO;

import java.util.List;

/**
 * 接口文档聚合应用服务：按服务聚合 {@code /v3/api-docs} 并按文档两态裁剪。
 *
 * @author BlueWhale
 */
public interface OpenApiDocAppService {

    /**
     * 列出已登记 API 资源的服务（供文档页选择服务）
     *
     * @return 服务列表（按服务名升序）
     */
    List<OpenApiServiceVO> listServices();

    /**
     * 查询指定服务聚合后的 OpenAPI 文档（按当前生效文档模式裁剪）
     *
     * @param serviceName 服务名
     * @return 聚合文档视图对象
     */
    OpenApiDocVO getDoc(String serviceName);
}
