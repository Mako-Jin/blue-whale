package com.bluewhale.erp.hr.application.command;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.time.LocalDateTime;

/**
 * 面试登记命令。
 *
 * @author BlueWhale
 */
@Data
public class InterviewCreateCommand {

    /** 面试官 */
    @NotBlank
    private String interviewer;

    /** 面试时间 */
    @NotNull
    private LocalDateTime interviewTime;

    /** 结果：PENDING / PASS / FAIL（为空按 PENDING） */
    private String result;

    /** 面试评分（0-100） */
    private Integer score;

    /** 面试评语 */
    private String comment;
}
