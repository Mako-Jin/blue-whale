package com.bluewhale.auth.interfaces.dto.response;

import lombok.Data;

import java.io.Serializable;

/**
 * 角色组响应
 *
 * @author BlueWhale
 */
@Data
public class RoleGroupResponse implements Serializable {

    private static final long serialVersionUID = 1L;

    private String id;
    private String groupCode;
    private String groupName;
    private String description;
    private Integer sortNo;
    private Integer status;
    private Long roleCount;
}
