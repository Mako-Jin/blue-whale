package com.bluewhale.auth.interfaces.dto.request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.util.List;

/**
 * 服务启动资源上报请求。
 *
 * @author BlueWhale
 */
@Data
public class ResourceReportRequest {

    /** 所属服务（spring.application.name） */
    @NotBlank(message = "{validation.auth.resource.service-required}")
    @Size(max = 64, message = "{validation.auth.resource.service-size}")
    private String serviceName;

    /** 实例标识 */
    @Size(max = 128, message = "{validation.auth.resource.instance-size}")
    private String instanceId;

    /** 应用版本 */
    @Size(max = 64, message = "{validation.auth.resource.version-size}")
    private String appVersion;

    /** 清单校验和 */
    @Size(max = 64, message = "{validation.auth.resource.checksum-size}")
    private String checksum;

    /** 上报资源列表 */
    @Valid
    private List<Item> resources;

    /**
     * 单个上报资源项。
     */
    @Data
    public static class Item {

        /** 资源键 */
        @NotBlank(message = "{validation.auth.resource.key-required}")
        @Size(max = 191, message = "{validation.auth.resource.key-size}")
        private String resourceKey;

        /** 资源类型 */
        @NotBlank(message = "{validation.auth.resource.type-required}")
        @Pattern(regexp = "^(API|DATA_OBJECT|FIELD|MENU|BUTTON)$",
                message = "{validation.auth.resource.type-pattern}")
        private String resourceType;

        /** 父资源键 */
        @Size(max = 191, message = "{validation.auth.resource.key-size}")
        private String parentKey;

        /** HTTP 方法（仅 API） */
        @Size(max = 8, message = "{validation.auth.resource.http-method-size}")
        private String httpMethod;

        /** 路径模板（仅 API） */
        @Size(max = 512, message = "{validation.auth.resource.path-size}")
        private String pathPattern;

        /** 资源名称 */
        @NotBlank(message = "{validation.auth.resource.name-required}")
        @Size(max = 128, message = "{validation.auth.resource.name-size}")
        private String resourceName;
    }
}
