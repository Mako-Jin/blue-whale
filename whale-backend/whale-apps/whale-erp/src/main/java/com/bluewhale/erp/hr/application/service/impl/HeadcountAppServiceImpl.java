package com.bluewhale.erp.hr.application.service.impl;

import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.erp.common.ErpErrorCode;
import com.bluewhale.erp.hr.application.command.HeadcountCreateCommand;
import com.bluewhale.erp.hr.application.command.HeadcountStatusCommand;
import com.bluewhale.erp.hr.application.command.HeadcountUpdateCommand;
import com.bluewhale.erp.hr.application.service.HeadcountAppService;
import com.bluewhale.erp.hr.application.view.HeadcountView;
import com.bluewhale.erp.hr.domain.model.Employee;
import com.bluewhale.erp.hr.domain.model.Headcount;
import com.bluewhale.erp.hr.domain.model.HrQuery;
import com.bluewhale.erp.hr.domain.model.OrgUnit;
import com.bluewhale.erp.hr.domain.repository.EmployeeRepository;
import com.bluewhale.erp.hr.domain.repository.HeadcountRepository;
import com.bluewhale.erp.hr.domain.repository.HrOrgRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * 人力编制应用服务实现。
 *
 * <p>在职人数按员工档案当前组织与岗位实时统计；分页时一次装载在职员工并分组，
 * 避免逐行查询。</p>
 *
 * @author BlueWhale
 */
@Service
@RequiredArgsConstructor
public class HeadcountAppServiceImpl implements HeadcountAppService {

    private final HeadcountRepository headcountRepository;

    private final HrOrgRepository orgRepository;

    private final EmployeeRepository employeeRepository;

    @Override
    public PageResult<HeadcountView> page(HrQuery query) {
        Map<String, Integer> actualCounts = actualCounts();
        List<HeadcountView> records = headcountRepository.page(query).stream()
                .map(headcount -> HeadcountView.of(headcount, actualCounts.getOrDefault(
                        key(headcount.getOrgCode(), headcount.getPosition()), 0)))
                .toList();
        return PageResult.of(records, headcountRepository.count(query), query.getCurrent(), query.getSize());
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public HeadcountView create(HeadcountCreateCommand command) {
        String orgCode = command.getOrgCode().trim();
        String position = command.getPosition().trim();
        OrgUnit org = orgRepository.findByCode(orgCode)
                .orElseThrow(() -> ErpErrorCode.exception(ErpErrorCode.ORG_NOT_FOUND));
        if (!org.enabled()) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_INVALID, "组织已停用，不能新增编制");
        }
        if (headcountRepository.findByOrgAndPosition(orgCode, position).isPresent()) {
            throw ErpErrorCode.exception(ErpErrorCode.HEADCOUNT_CONFLICT);
        }
        Headcount headcount = Headcount.create(orgCode, position, command.getPlannedCount(),
                command.getRemark());
        headcountRepository.insert(headcount);
        return HeadcountView.of(headcount,
                actualCounts().getOrDefault(key(orgCode, position), 0));
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public HeadcountView update(Long id, HeadcountUpdateCommand command) {
        Headcount headcount = headcountRepository.findById(id)
                .orElseThrow(() -> ErpErrorCode.exception(ErpErrorCode.HEADCOUNT_NOT_FOUND));
        headcount.adjust(command.getPlannedCount(), command.getRemark());
        headcountRepository.update(headcount);
        return HeadcountView.of(headcount,
                actualCounts().getOrDefault(key(headcount.getOrgCode(), headcount.getPosition()), 0));
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public HeadcountView changeStatus(Long id, HeadcountStatusCommand command) {
        Headcount headcount = headcountRepository.findById(id)
                .orElseThrow(() -> ErpErrorCode.exception(ErpErrorCode.HEADCOUNT_NOT_FOUND));
        headcount.changeStatus(command.getStatus());
        headcountRepository.update(headcount);
        return HeadcountView.of(headcount,
                actualCounts().getOrDefault(key(headcount.getOrgCode(), headcount.getPosition()), 0));
    }

    /**
     * 统计各「组织 + 岗位」的在职人数。
     *
     * @return 在职人数映射
     */
    private Map<String, Integer> actualCounts() {
        Map<String, Integer> counts = new HashMap<>();
        for (Employee employee : employeeRepository.listActive()) {
            counts.merge(key(employee.getOrgCode(), employee.getPosition()), 1, Integer::sum);
        }
        return counts;
    }

    /**
     * 构造「组织 + 岗位」统计键。
     *
     * @param orgCode  组织编码
     * @param position 岗位名称
     * @return 统计键
     */
    private static String key(String orgCode, String position) {
        return (orgCode == null ? "" : orgCode.trim()) + "|" + (position == null ? "" : position.trim());
    }
}
