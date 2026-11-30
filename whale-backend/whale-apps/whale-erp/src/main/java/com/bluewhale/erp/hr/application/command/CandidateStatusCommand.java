package com.bluewhale.erp.hr.application.command;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

/**
 * 候选人状态推进命令。
 *
 * @author BlueWhale
 */
@Data
public class CandidateStatusCommand {

    /** 目标状态：SCREENING / INTERVIEW / OFFER / REJECTED */
    @NotBlank
    private String status;
}
