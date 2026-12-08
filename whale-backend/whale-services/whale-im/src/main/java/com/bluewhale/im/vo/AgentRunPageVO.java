package com.bluewhale.im.vo;

import lombok.Builder;
import lombok.Data;

import java.util.List;

/**
 * 智能体运行记录分页视图。
 *
 * @author BlueWhale
 */
@Data
@Builder
public class AgentRunPageVO {

    /** 当前页记录 */
    private List<Item> records;

    /** 满足条件的总记录数 */
    private long total;

    /** 当前页码（从 1 开始） */
    private int page;

    /** 每页条数 */
    private int size;

    /** 是否还有下一页 */
    private boolean hasMore;

    /**
     * 单条运行记录摘要。
     */
    @Data
    @Builder
    public static class Item {

        /** 运行记录ID */
        private String runId;

        /** 会话ID */
        private String conversationId;

        /** 运行状态 */
        private String status;

        /** 触发本次运行的用户消息ID */
        private String requestMessageId;

        /** 智能体回复消息ID */
        private String responseMessageId;

        /** 问题摘要（触发消息内容截断） */
        private String question;

        /** 开始时间 */
        private String startedAt;

        /** 结束时间 */
        private String finishedAt;

        /** 耗时（毫秒） */
        private Long durationMs;
    }
}
