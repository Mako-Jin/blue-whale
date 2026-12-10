package com.bluewhale.im.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import lombok.Data;

/**
 * 成员角色变更请求（{@code PUT /im/conversations/{id}/members/{userId}/role}）。
 *
 * <p>仅群主可操作，角色只允许设置为 {@code ADMIN} 或 {@code MEMBER}；
 * 群主变更走转让接口。</p>
 *
 * @author BlueWhale
 */
@Data
public class MemberRoleRequest {

    /** 目标角色：ADMIN / MEMBER */
    @NotBlank(message = "{validation.im.member.role-required}")
    @Pattern(regexp = "ADMIN|MEMBER", message = "{validation.im.member.role-pattern}")
    private String role;
}
