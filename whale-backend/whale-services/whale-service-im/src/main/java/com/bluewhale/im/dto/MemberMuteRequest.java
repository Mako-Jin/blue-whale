package com.bluewhale.im.dto;

import lombok.Data;

import java.time.LocalDateTime;

/**
 * 成员禁言请求（{@code PUT /im/conversations/{id}/members/{userId}/mute}）。
 *
 * @author BlueWhale
 */
@Data
public class MemberMuteRequest {

    /** 禁言截止时间；{@code null} 或已过期表示解除禁言 */
    private LocalDateTime muteUntil;
}
