package com.bluewhale.erp.hr.application.view;

import lombok.Data;

import java.util.List;

/**
 * 候选人详情视图：档案、面试记录与 Offer。
 *
 * @author BlueWhale
 */
@Data
public class CandidateDetailView {

    /** 候选人档案 */
    private CandidateView candidate;

    /** 面试记录（按轮次升序） */
    private List<InterviewView> interviews;

    /** 录用 Offer（可能为空） */
    private OfferView offer;
}
