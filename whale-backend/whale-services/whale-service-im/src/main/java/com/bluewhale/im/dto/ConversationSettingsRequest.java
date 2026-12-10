package com.bluewhale.im.dto;

import lombok.Data;

/**
 * 会话个人设置请求（{@code PUT /im/conversations/{id}/settings}）。
 *
 * <p>置顶与免打扰均为用户维度设置，允许只提交其中一项。</p>
 *
 * @author BlueWhale
 */
@Data
public class ConversationSettingsRequest {

    /** 是否置顶（可空表示不修改） */
    private Boolean pinned;

    /** 是否免打扰（可空表示不修改） */
    private Boolean muted;
}
