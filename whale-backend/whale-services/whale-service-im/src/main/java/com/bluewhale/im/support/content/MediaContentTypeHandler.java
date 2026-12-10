package com.bluewhale.im.support.content;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.exception.ErrorCode;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.node.ObjectNode;

import java.util.Locale;
import java.util.Set;

/**
 * 音视频内容处理器：{@code AUDIO} / {@code VIDEO}。
 *
 * <p>媒体文件同样由 {@code whale-file} 承载，消息只保存 {@code fileId}、时长与基础元信息。
 * MIME 按音视频白名单校验，避免把可执行文件伪装成媒体消息下发。</p>
 *
 * @author BlueWhale
 */
@Component
@RequiredArgsConstructor
public class MediaContentTypeHandler implements ContentTypeHandler {

    /** 内容类型：音频 */
    private static final String TYPE_AUDIO = "AUDIO";

    /** 支持的内容类型 */
    private static final Set<String> TYPES = Set.of(TYPE_AUDIO, "VIDEO");

    /** 音频 MIME 白名单 */
    private static final Set<String> AUDIO_MIME_WHITELIST = Set.of(
            "audio/mpeg", "audio/mp4", "audio/aac", "audio/ogg", "audio/wav", "audio/x-wav", "audio/webm");

    /** 视频 MIME 白名单 */
    private static final Set<String> VIDEO_MIME_WHITELIST = Set.of(
            "video/mp4", "video/webm", "video/ogg", "video/quicktime");

    /** fileId 最大长度 */
    private static final int MAX_FILE_ID_LENGTH = 64;

    /** 文件名最大长度 */
    private static final int MAX_FILE_NAME_LENGTH = 255;

    /** MIME 类型最大长度 */
    private static final int MAX_MIME_LENGTH = 128;

    private final ObjectMapper objectMapper;

    @Override
    public boolean supports(String contentType) {
        return TYPES.contains(contentType);
    }

    @Override
    public boolean clientSendable() {
        return true;
    }

    @Override
    public String normalize(String contentType, String content) {
        JsonNode node = JsonContentSupport.parseObject(objectMapper, content);
        String fileId = JsonContentSupport.text(node, "fileId");
        if (!StringUtils.hasText(fileId)) {
            throw new BizException(ErrorCode.PARAM_ERROR, "im.media.file-id-missing", "媒体消息缺少 fileId");
        }
        if (fileId.length() > MAX_FILE_ID_LENGTH) {
            throw new BizException(ErrorCode.PARAM_ERROR, "im.media.file-id-invalid", "媒体 fileId 非法");
        }
        ObjectNode normalized = objectMapper.createObjectNode();
        normalized.put("fileId", fileId);
        JsonContentSupport.putText(normalized, "fileName", JsonContentSupport.text(node, "fileName"),
                MAX_FILE_NAME_LENGTH);
        String mime = JsonContentSupport.text(node, "contentType");
        assertAllowedMime(contentType, mime);
        JsonContentSupport.putText(normalized, "contentType", mime, MAX_MIME_LENGTH);
        Long fileSize = JsonContentSupport.number(node, "fileSize");
        if (fileSize != null) {
            if (fileSize < 0) {
                throw new BizException(ErrorCode.PARAM_ERROR, "im.media.size-invalid", "媒体大小非法");
            }
            normalized.put("fileSize", fileSize);
        }
        Double duration = JsonContentSupport.decimal(node, "duration");
        if (duration != null) {
            if (duration < 0) {
                throw new BizException(ErrorCode.PARAM_ERROR, "im.media.duration-invalid", "媒体时长非法");
            }
            normalized.put("duration", duration);
        }
        return objectMapper.writeValueAsString(normalized);
    }

    /**
     * 媒体 MIME 白名单校验；未填 {@code contentType} 时放行（客户端可不带）。
     *
     * @param contentType 内容类型（AUDIO / VIDEO）
     * @param mime        MIME（可空）
     */
    private static void assertAllowedMime(String contentType, String mime) {
        if (mime == null) {
            return;
        }
        String normalized = mime.toLowerCase(Locale.ROOT);
        Set<String> whitelist = TYPE_AUDIO.equals(contentType) ? AUDIO_MIME_WHITELIST : VIDEO_MIME_WHITELIST;
        if (!whitelist.contains(normalized)) {
            throw new BizException(ErrorCode.PARAM_ERROR, "im.media.type-invalid", "媒体消息的 contentType 不受支持");
        }
    }
}
