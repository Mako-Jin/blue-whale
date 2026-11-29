package com.bluewhale.crm.interfaces.controller;

import com.bluewhale.auth.sdk.annotation.RequirePermission;
import com.bluewhale.common.core.result.Result;
import com.bluewhale.common.i18n.ResultMessages;
import com.bluewhale.crm.config.CrmProperties;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * 客户关系门禁状态接口。
 *
 * <p>门禁通过时返回已启用的里程碑；门禁关闭时只返回规划状态与后续里程碑，
 * 不暴露任何业务数据；该接口不读写客户表。</p>
 *
 * @author BlueWhale
 */
@RestController
@RequestMapping(path = "/crm/v{version}", version = "1")
@RequiredArgsConstructor
public class CrmMetaController {

    private final CrmProperties crmProperties;

    /**
     * 查询 CRM 门禁状态。
     *
     * @return 门禁状态与后续里程碑
     */
    @GetMapping("/meta")
    @RequirePermission("sys:crm:browse")
    public Result<CrmMetaView> meta() {
        CrmMetaView view = new CrmMetaView();
        view.setDemandGatePassed(crmProperties.isDemandGatePassed());
        view.setMessage(crmProperties.isDemandGatePassed()
                ? ResultMessages.text("meta.gate.crm.passed",
                "需求门禁已通过：M0 底座与 M1 客户主数据接口已启用")
                : ResultMessages.text("meta.gate.blocked",
                "需求门禁未通过：仅保留规划与权限登记，业务接口未启用"));
        view.setMilestones(List.of(
                ResultMessages.text("meta.milestone.m0", "M0 底座"),
                ResultMessages.text("meta.milestone.m1.crm", "M1 客户主数据"),
                ResultMessages.text("meta.milestone.m2.crm", "M2 线索与商机")));
        view.setBoundaries(List.of(
                ResultMessages.text("meta.boundary.crm.1",
                        "客户主数据归 CRM，供应商归 ERP/SRM，二者不合并"),
                ResultMessages.text("meta.boundary.crm.2",
                        "合同只保存 crmCustomerId 快照，不复制客户主数据"),
                ResultMessages.text("meta.boundary.crm.3",
                        "审批走 whale-service-workflow，消息投递走 whale-service-message，附件走 whale-service-file")));
        return Result.ok(view);
    }

    /**
     * CRM 门禁状态视图。
     *
     * @author BlueWhale
     */
    @Data
    public static class CrmMetaView {

        /** 需求门禁是否通过 */
        private boolean demandGatePassed;

        /** 状态说明 */
        private String message;

        /** 后续里程碑 */
        private List<String> milestones;

        /** 边界约束 */
        private List<String> boundaries;
    }
}
