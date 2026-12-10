package com.bluewhale.im.support.content;

/**
 * 消息内容类型处理器：按 {@code contentType} 校验并归一化消息 {@code content}。
 *
 * <p>每种内容类型（文本、图片、文件、音视频、位置、合并转发、系统提示）只放行
 * 白名单字段并重新序列化，避免任意 JSON 原样落库；新增内容类型时实现本接口并注册为
 * Spring Bean 即可，发送主链路无需改动。</p>
 *
 * @author BlueWhale
 */
public interface ContentTypeHandler {

    /**
     * 判断是否支持指定内容类型。
     *
     * @param contentType 内容类型
     * @return 支持返回 {@code true}
     */
    boolean supports(String contentType);

    /**
     * 是否允许客户端直接发送该类型。
     *
     * <p>系统提示等类型只能由服务端或机器人写入，客户端提交一律拒绝。</p>
     *
     * @return 允许客户端发送返回 {@code true}
     */
    boolean clientSendable();

    /**
     * 校验并归一化消息内容。
     *
     * @param contentType 内容类型
     * @param content     原始内容
     * @return 归一化后的内容（结构化类型为仅含白名单字段的 JSON 文本）
     */
    String normalize(String contentType, String content);
}
