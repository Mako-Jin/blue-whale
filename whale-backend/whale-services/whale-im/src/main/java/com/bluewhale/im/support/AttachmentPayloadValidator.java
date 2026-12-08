package com.bluewhale.im.support;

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
 * 附件消息内容校验与归一化。
 *
 * <p>图片与文件消息不承载文件本体：客户端先上传到 {@code whale-file}，再把上传结果的
 * {@code fileId}、文件名、大小、MIME 以 JSON 引用形式写入消息 {@code content}。
 * 本类只放行白名单字段并重新序列化，避免任意 JSON 落库。</p>
 *
 * @author BlueWhale
 */
@Component
@RequiredArgsConstructor
public class AttachmentPayloadValidator {

    /** 内容类型：图片 */
    private static final String TYPE_IMAGE = "IMAGE";

    /** 内容类型：文件 */
    private static final String TYPE_FILE = "FILE";

    /** fileId 最大长度 */
    private static final int MAX_FILE_ID_LENGTH = 64;

    /** 文件名最大长度 */
    private static final int MAX_FILE_NAME_LENGTH = 255;

    /** MIME 类型最大长度 */
    private static final int MAX_MIME_LENGTH = 128;

    /**
     * 图片消息允许的 MIME 白名单。
     *
     * <p><b>为什么不用 {@code image/*}</b>：{@code image/svg+xml} 是脚本载体（可内嵌
     * {@code <script>}），前端若按 MIME 直接内联渲染就成了存储型 XSS 入口。这里只放行
     * 位图格式，SVG 一律拒绝——要传矢量图请走 FILE 附件下载。</p>
     */
    private static final Set<String> IMAGE_MIME_WHITELIST = Set.of(
            "image/png", "image/jpeg", "image/gif", "image/webp", "image/avif", "image/bmp");

    /**
     * 文件消息允许的 MIME 白名单。
     *
     * <p>文件只做下载、不按 MIME 内联渲染，但客户端传来的 {@code contentType} 不可信，
     * 这里做纵深防御：只放行常见文档、压缩包与位图，HTML/SVG/可执行文件一律拒绝。
     * 真实 MIME 由 {@code whale-file} 上传时校验，本层是第二道闸。</p>
     */
    private static final Set<String> FILE_MIME_WHITELIST = Set.of(
            "application/pdf",
            "application/msword",
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            "application/vnd.ms-excel",
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            "application/vnd.ms-powerpoint",
            "application/vnd.openxmlformats-officedocument.presentationml.presentation",
            "text/plain", "text/csv", "text/markdown",
            "application/zip", "application/x-zip-compressed",
            "application/vnd.rar", "application/x-7z-compressed", "application/gzip",
            "image/png", "image/jpeg", "image/gif", "image/webp", "image/avif", "image/bmp");

    private final ObjectMapper objectMapper;

    /**
     * 校验并归一化附件内容；非附件类型原样返回。
     *
     * @param contentType 内容类型
     * @param content     原始内容
     * @return 归一化后的 JSON 文本（仅白名单字段）
     */
    public String validateAndNormalize(String contentType, String content) {
        if (!TYPE_IMAGE.equals(contentType) && !TYPE_FILE.equals(contentType)) {
            return content;
        }
        JsonNode node = parse(content);
        String fileId = text(node, "fileId");
        if (!StringUtils.hasText(fileId)) {
            throw new BizException(ErrorCode.PARAM_ERROR, "im.attachment.file-id-missing", "附件消息缺少 fileId");
        }
        if (fileId.length() > MAX_FILE_ID_LENGTH) {
            throw new BizException(ErrorCode.PARAM_ERROR, "im.attachment.file-id-invalid", "附件 fileId 非法");
        }
        ObjectNode normalized = objectMapper.createObjectNode();
        normalized.put("fileId", fileId);
        putText(normalized, "fileName", text(node, "fileName"), MAX_FILE_NAME_LENGTH);
        String mime = text(node, "contentType");
        assertAllowedMime(contentType, mime);
        putText(normalized, "contentType", mime, MAX_MIME_LENGTH);
        Long fileSize = number(node, "fileSize");
        if (fileSize != null) {
            if (fileSize < 0) {
                throw new BizException(ErrorCode.PARAM_ERROR, "im.attachment.size-invalid", "附件大小非法");
            }
            normalized.put("fileSize", fileSize);
        }
        Long width = number(node, "width");
        if (width != null && width > 0) {
            normalized.put("width", width);
        }
        Long height = number(node, "height");
        if (height != null && height > 0) {
            normalized.put("height", height);
        }
        return objectMapper.writeValueAsString(normalized);
    }

    /**
     * 附件 MIME 白名单校验；未填 {@code contentType} 时放行（客户端可不带）。
     *
     * <p>图片与文件各有一张白名单：图片额外拒绝 SVG 等脚本载体，文件只放行常见文档类型。</p>
     *
     * @param contentType 内容类型（IMAGE / FILE）
     * @param mime        MIME（可空）
     */
    private static void assertAllowedMime(String contentType, String mime) {
        if (mime == null) {
            return;
        }
        String normalized = mime.toLowerCase(Locale.ROOT);
        if (TYPE_IMAGE.equals(contentType) && !IMAGE_MIME_WHITELIST.contains(normalized)) {
            throw new BizException(ErrorCode.PARAM_ERROR, "im.attachment.image-type-invalid",
                    "图片附件的 contentType 不受支持");
        }
        if (TYPE_FILE.equals(contentType) && !FILE_MIME_WHITELIST.contains(normalized)) {
            throw new BizException(ErrorCode.PARAM_ERROR, "im.attachment.file-type-invalid",
                    "文件附件的 contentType 不受支持");
        }
    }

    /**
     * 解析附件内容为 JSON 对象。
     *
     * @param content 原始内容
     * @return JSON 对象节点
     */
    private JsonNode parse(String content) {
        if (!StringUtils.hasText(content)) {
            throw new BizException(ErrorCode.PARAM_ERROR, "im.attachment.file-ref-missing", "附件消息缺少文件引用");
        }
        JsonNode node;
        try {
            node = objectMapper.readTree(content);
        } catch (RuntimeException e) {
            throw new BizException(ErrorCode.PARAM_ERROR, "im.attachment.content-invalid", "附件消息内容必须为 JSON 对象");
        }
        if (node == null || !node.isObject()) {
            throw new BizException(ErrorCode.PARAM_ERROR, "im.attachment.content-invalid", "附件消息内容必须为 JSON 对象");
        }
        return node;
    }

    /**
     * 读取文本字段。
     *
     * @param node  JSON 对象
     * @param field 字段名
     * @return 字段文本；缺失或空返回 {@code null}
     */
    private static String text(JsonNode node, String field) {
        JsonNode value = node.get(field);
        if (value == null || value.isNull()) {
            return null;
        }
        String text = value.asText();
        return StringUtils.hasText(text) ? text.trim() : null;
    }

    /**
     * 读取数值字段（兼容数字与数字字符串）。
     *
     * @param node  JSON 对象
     * @param field 字段名
     * @return 字段数值；缺失或非法返回 {@code null}
     */
    private static Long number(JsonNode node, String field) {
        JsonNode value = node.get(field);
        if (value == null || value.isNull() || !value.isNumber()) {
            return null;
        }
        return value.asLong();
    }

    /**
     * 写入受限长度的文本字段。
     *
     * @param target   目标对象
     * @param field    字段名
     * @param value    字段值
     * @param maxLength 最大长度
     */
    private static void putText(ObjectNode target, String field, String value, int maxLength) {
        if (value == null) {
            return;
        }
        target.put(field, value.length() > maxLength ? value.substring(0, maxLength) : value);
    }
}
