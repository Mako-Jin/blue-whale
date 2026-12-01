package com.bluewhale.erp.hr.application.service.impl;

import com.bluewhale.erp.common.ErpErrorCode;
import com.bluewhale.erp.hr.application.command.OrgStatusCommand;
import com.bluewhale.erp.hr.application.command.OrgUnitSaveCommand;
import com.bluewhale.erp.hr.application.service.OrgAppService;
import com.bluewhale.erp.hr.application.view.OrgHistoryView;
import com.bluewhale.erp.hr.application.view.OrgUnitView;
import com.bluewhale.erp.hr.domain.model.HrQuery;
import com.bluewhale.erp.hr.domain.model.HrStatus;
import com.bluewhale.erp.hr.domain.model.OrgHistory;
import com.bluewhale.erp.hr.domain.model.OrgUnit;
import com.bluewhale.erp.hr.domain.repository.EmployeeRepository;
import com.bluewhale.erp.hr.domain.repository.HrOrgHistoryRepository;
import com.bluewhale.erp.hr.domain.repository.HrOrgRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.time.LocalDateTime;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * 组织单元应用服务实现。
 *
 * <p>停用组织按 {@code parentCode} 级联全部下级组织，子树内存在在职员工时整体拒绝；
 * 启用仅恢复当前组织，且要求上级组织处于启用状态。</p>
 *
 * @author BlueWhale
 */
@Service
@RequiredArgsConstructor
public class OrgAppServiceImpl implements OrgAppService {

    private final HrOrgRepository orgRepository;

    private final HrOrgHistoryRepository orgHistoryRepository;

    private final EmployeeRepository employeeRepository;

    @Override
    public List<OrgUnitView> list(HrQuery query) {
        return orgRepository.list(query).stream().map(OrgUnitView::of).toList();
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public OrgUnitView create(OrgUnitSaveCommand command) {
        if (orgRepository.findByCode(command.getCode()).isPresent()) {
            throw ErpErrorCode.exception(ErpErrorCode.ORG_CODE_CONFLICT);
        }
        requireEnabledParent(command.getParentCode());
        OrgUnit org = new OrgUnit();
        org.setCode(command.getCode().trim());
        org.setName(command.getName().trim());
        org.setParentCode(command.getParentCode());
        org.setManager(command.getManager());
        org.setStatus(command.getStatus() == null ? HrStatus.ORG_ENABLED : command.getStatus());
        org.setRemark(command.getRemark());
        org.validate();
        orgRepository.insert(org);
        recordHistory(org, HrStatus.ORG_CHANGE_CREATE);
        return OrgUnitView.of(org);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public OrgUnitView update(String code, OrgUnitSaveCommand command) {
        OrgUnit org = orgRepository.findByCode(code)
                .orElseThrow(() -> ErpErrorCode.exception(ErpErrorCode.ORG_NOT_FOUND));
        requireEnabledParent(command.getParentCode());
        requireNoCycle(org, command.getParentCode());
        org.setName(command.getName().trim());
        org.setParentCode(command.getParentCode());
        org.setManager(command.getManager());
        org.setRemark(command.getRemark());
        org.validate();
        orgRepository.update(org);
        recordHistory(org, HrStatus.ORG_CHANGE_UPDATE);
        return OrgUnitView.of(org);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public List<OrgUnitView> changeStatus(String code, OrgStatusCommand command) {
        OrgUnit target = orgRepository.findByCode(code)
                .orElseThrow(() -> ErpErrorCode.exception(ErpErrorCode.ORG_NOT_FOUND));
        target.changeStatus(command.getStatus());
        if (!target.enabled()) {
            return disableSubtree(target, LocalDateTime.now());
        }
        requireEnabledParent(target.getParentCode());
        orgRepository.update(target);
        recordHistory(target, HrStatus.ORG_CHANGE_ENABLE);
        return List.of(OrgUnitView.of(target));
    }

    @Override
    public List<OrgHistoryView> history(String code) {
        orgRepository.findByCode(code)
                .orElseThrow(() -> ErpErrorCode.exception(ErpErrorCode.ORG_NOT_FOUND));
        return orgHistoryRepository.listByOrg(code).stream().map(OrgHistoryView::of).toList();
    }

    /**
     * 级联停用整棵子树，子树内存在在职员工时拒绝。
     *
     * @param target 停用根组织
     * @param changedAt 变更时间
     * @return 受影响的组织列表
     */
    private List<OrgUnitView> disableSubtree(OrgUnit target, LocalDateTime changedAt) {
        List<OrgUnit> subtree = collectSubtree(orgRepository.list(new HrQuery()), target);
        Set<String> codes = subtree.stream().map(OrgUnit::getCode).collect(Collectors.toSet());
        boolean hasActiveEmployee = employeeRepository.listActive().stream()
                .anyMatch(employee -> codes.contains(employee.getOrgCode()));
        if (hasActiveEmployee) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_STATE_CONFLICT,
                    "组织或下级组织存在在职员工，请先调离后再停用");
        }
        List<OrgUnitView> views = new ArrayList<>(subtree.size());
        for (OrgUnit org : subtree) {
            org.changeStatus(HrStatus.ORG_DISABLED);
            orgRepository.update(org);
            recordHistory(org, HrStatus.ORG_CHANGE_DISABLE, changedAt);
            views.add(OrgUnitView.of(org));
        }
        return views;
    }

    /**
     * 按上级编码广度优先收集子树（含根组织），visited 集合避免脏数据成环导致死循环。
     *
     * @param all 全部组织
     * @param root 根组织
     * @return 子树组织列表
     */
    private List<OrgUnit> collectSubtree(List<OrgUnit> all, OrgUnit root) {
        Map<String, List<OrgUnit>> children = all.stream()
                .filter(org -> StringUtils.hasText(org.getParentCode()))
                .collect(Collectors.groupingBy(OrgUnit::getParentCode));
        List<OrgUnit> result = new ArrayList<>();
        Set<String> visited = new HashSet<>();
        Deque<OrgUnit> queue = new ArrayDeque<>();
        queue.add(root);
        while (!queue.isEmpty()) {
            OrgUnit current = queue.poll();
            if (!visited.add(current.getCode())) {
                continue;
            }
            result.add(current);
            queue.addAll(children.getOrDefault(current.getCode(), List.of()));
        }
        return result;
    }

    /**
     * 记录组织变更快照（变更时间为当前时间）。
     *
     * @param org        组织
     * @param changeType 变更类型
     */
    private void recordHistory(OrgUnit org, String changeType) {
        recordHistory(org, changeType, LocalDateTime.now());
    }

    /**
     * 记录组织变更快照。
     *
     * @param org        组织
     * @param changeType 变更类型
     * @param changedAt  变更时间
     */
    private void recordHistory(OrgUnit org, String changeType, LocalDateTime changedAt) {
        orgHistoryRepository.append(OrgHistory.snapshot(org, changeType, changedAt));
    }

    /**
     * 校验新上级不是自身或其下级组织，避免组织树成环。
     *
     * @param org 当前组织
     * @param parentCode 目标上级编码
     */
    private void requireNoCycle(OrgUnit org, String parentCode) {
        if (!StringUtils.hasText(parentCode)) {
            return;
        }
        boolean descendant = collectSubtree(orgRepository.list(new HrQuery()), org).stream()
                .anyMatch(item -> !item.getCode().equals(org.getCode())
                        && item.getCode().equals(parentCode));
        if (descendant) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_INVALID, "上级组织不能是自身或其下级组织");
        }
    }

    /**
     * 校验上级组织存在且启用（顶层为空时跳过）。
     *
     * @param parentCode 上级组织编码
     */
    private void requireEnabledParent(String parentCode) {
        if (parentCode == null || parentCode.isBlank()) {
            return;
        }
        OrgUnit parent = orgRepository.findByCode(parentCode)
                .orElseThrow(() -> ErpErrorCode.exception(ErpErrorCode.ORG_NOT_FOUND, "上级组织不存在"));
        if (!parent.enabled()) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_INVALID, "上级组织已停用");
        }
    }
}
