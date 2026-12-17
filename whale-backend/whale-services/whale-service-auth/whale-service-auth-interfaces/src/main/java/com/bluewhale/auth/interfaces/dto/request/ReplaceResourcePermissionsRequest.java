package com.bluewhale.auth.interfaces.dto.request;

import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.util.List;

/**
 * 替换资源绑定权限码请求。
 *
 * @author BlueWhale
 */
@Data
public class ReplaceResourcePermissionsRequest {

    /** 权限码集合（空集合表示清空绑定） */
    @NotNull(message = "{validation.auth.resource.perm-codes-required}")
    private List<String> permCodes;
}
