package com.bluewhale.im.dto;

import jakarta.validation.constraints.Size;
import lombok.Data;

/**
 * 会话草稿请求（{@code PUT /im/conversations/{id}/draft}）。
 *
 * @author BlueWhale
 */
@Data
public class DraftRequest {

    /** 草稿文本（空串表示清除草稿） */
    @Size(max = 2000, message = "{validation.im.conversation.draft-size}")
    private String draft;
}
