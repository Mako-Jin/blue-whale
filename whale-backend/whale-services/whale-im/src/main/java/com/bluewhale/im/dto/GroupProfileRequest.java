package com.bluewhale.im.dto;

import jakarta.validation.constraints.Size;
import lombok.Data;

/**
 * 群资料请求（{@code PUT /im/conversations/{id}/profile}）。
 *
 * <p>头像与简介允许只提交其中一项。</p>
 *
 * @author BlueWhale
 */
@Data
public class GroupProfileRequest {

    /** 群头像文件ID（可空表示不修改；空串表示清除） */
    @Size(max = 64, message = "{validation.im.conversation.avatar-size}")
    private String avatarFileId;

    /** 群简介（可空表示不修改；空串表示清除） */
    @Size(max = 500, message = "{validation.im.conversation.description-size}")
    private String description;
}
