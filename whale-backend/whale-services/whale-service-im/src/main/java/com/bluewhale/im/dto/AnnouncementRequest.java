package com.bluewhale.im.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Data;

/**
 * 群公告请求（{@code PUT /im/conversations/{id}/announcement}）。
 *
 * @author BlueWhale
 */
@Data
public class AnnouncementRequest {

    /** 群公告（空串表示清除公告） */
    @NotNull(message = "{validation.im.conversation.announcement-required}")
    @Size(max = 1000, message = "{validation.im.conversation.announcement-size}")
    private String announcement;
}
