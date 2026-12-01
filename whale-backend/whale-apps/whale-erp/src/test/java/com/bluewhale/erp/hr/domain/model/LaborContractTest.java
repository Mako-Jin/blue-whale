package com.bluewhale.erp.hr.domain.model;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.erp.common.ErpErrorCode;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

/**
 * {@link LaborContract} 单元测试。
 *
 * @author BlueWhale
 */
class LaborContractTest {

    @Test
    @DisplayName("新建固定期限合同：初始生效且字段完整")
    void shouldCreateFixedContract() {
        LaborContract contract = LaborContract.create("HT-2026001", "E001", "张三",
                HrStatus.CONTRACT_FIXED, LocalDate.of(2026, 1, 1), LocalDate.of(2027, 12, 31),
                LocalDate.of(2025, 12, 20), null, "首签");

        assertEquals("HT-2026001", contract.getContractNo());
        assertEquals("E001", contract.getEmployeeNo());
        assertEquals("张三", contract.getEmployeeName());
        assertEquals(HrStatus.CONTRACT_FIXED, contract.getContractType());
        assertEquals(HrStatus.CONTRACT_ACTIVE, contract.getStatus());
        assertEquals(LocalDate.of(2027, 12, 31), contract.getEndDate());
    }

    @Test
    @DisplayName("新建无固定期限合同：结束日期可为空")
    void shouldCreateOpenEndedContract() {
        LaborContract contract = LaborContract.create("HT-2026002", "E002", "李四",
                HrStatus.CONTRACT_OPEN_ENDED, LocalDate.of(2026, 3, 1), null,
                LocalDate.of(2026, 2, 25), null, null);

        assertEquals(HrStatus.CONTRACT_OPEN_ENDED, contract.getContractType());
        assertEquals(null, contract.getEndDate());
        assertEquals(HrStatus.CONTRACT_ACTIVE, contract.getStatus());
    }

    @Test
    @DisplayName("新建合同：固定期限缺结束日期拒绝")
    void shouldRejectFixedContractWithoutEndDate() {
        assertEquals(ErpErrorCode.HR_CONTRACT_INVALID, assertThrows(BizException.class,
                () -> LaborContract.create("HT-2026001", "E001", "张三", HrStatus.CONTRACT_FIXED,
                        LocalDate.of(2026, 1, 1), null, LocalDate.of(2026, 1, 1), null, null)).getCode());
    }

    @Test
    @DisplayName("新建合同：结束日期早于开始日期拒绝")
    void shouldRejectEndDateBeforeStartDate() {
        assertEquals(ErpErrorCode.HR_CONTRACT_INVALID, assertThrows(BizException.class,
                () -> LaborContract.create("HT-2026001", "E001", "张三", HrStatus.CONTRACT_FIXED,
                        LocalDate.of(2026, 1, 10), LocalDate.of(2026, 1, 9),
                        LocalDate.of(2026, 1, 1), null, null)).getCode());
    }

    @Test
    @DisplayName("新建合同：类型非法或合同编号为空拒绝")
    void shouldRejectInvalidTypeOrBlankNo() {
        assertEquals(ErpErrorCode.HR_CONTRACT_INVALID, assertThrows(BizException.class,
                () -> LaborContract.create("HT-2026001", "E001", "张三", "OTHER",
                        LocalDate.of(2026, 1, 1), LocalDate.of(2026, 12, 31),
                        LocalDate.of(2026, 1, 1), null, null)).getCode());
        assertEquals(ErpErrorCode.HR_CONTRACT_INVALID, assertThrows(BizException.class,
                () -> LaborContract.create(" ", "E001", "张三", HrStatus.CONTRACT_FIXED,
                        LocalDate.of(2026, 1, 1), LocalDate.of(2026, 12, 31),
                        LocalDate.of(2026, 1, 1), null, null)).getCode());
    }

    @Test
    @DisplayName("续签：更新结束日期")
    void shouldRenewContract() {
        LaborContract contract = contract();

        contract.renew(LocalDate.of(2028, 12, 31));

        assertEquals(LocalDate.of(2028, 12, 31), contract.getEndDate());
        assertEquals(HrStatus.CONTRACT_ACTIVE, contract.getStatus());
    }

    @Test
    @DisplayName("续签：已终止合同拒绝")
    void shouldRejectRenewTerminatedContract() {
        LaborContract contract = contract();
        contract.terminate(LocalDate.of(2026, 6, 30), "协商解除");

        assertEquals(ErpErrorCode.HR_CONTRACT_STATE_CONFLICT,
                assertThrows(BizException.class, () -> contract.renew(LocalDate.of(2028, 12, 31))).getCode());
    }

    @Test
    @DisplayName("终止：写入终止日期与原因")
    void shouldTerminateContract() {
        LaborContract contract = contract();

        contract.terminate(LocalDate.of(2026, 6, 30), "协商解除");

        assertEquals(HrStatus.CONTRACT_TERMINATED, contract.getStatus());
        assertEquals(LocalDate.of(2026, 6, 30), contract.getTerminatedDate());
        assertEquals("协商解除", contract.getTerminationReason());
    }

    @Test
    @DisplayName("终止：日期早于开始日期或原因为空拒绝")
    void shouldRejectInvalidTermination() {
        LaborContract contract = contract();
        assertEquals(ErpErrorCode.HR_CONTRACT_INVALID, assertThrows(BizException.class,
                () -> contract.terminate(LocalDate.of(2025, 12, 31), "提前终止")).getCode());
        assertEquals(ErpErrorCode.HR_CONTRACT_INVALID, assertThrows(BizException.class,
                () -> contract.terminate(LocalDate.of(2026, 6, 30), " ")).getCode());
    }

    @Test
    @DisplayName("终止：重复终止拒绝")
    void shouldRejectTerminateTwice() {
        LaborContract contract = contract();
        contract.terminate(LocalDate.of(2026, 6, 30), "协商解除");

        assertEquals(ErpErrorCode.HR_CONTRACT_STATE_CONFLICT, assertThrows(BizException.class,
                () -> contract.terminate(LocalDate.of(2026, 7, 31), "再次终止")).getCode());
    }

    /**
     * 构造生效中的固定期限合同。
     *
     * @return 劳动合同
     */
    private LaborContract contract() {
        return LaborContract.create("HT-2026001", "E001", "张三", HrStatus.CONTRACT_FIXED,
                LocalDate.of(2026, 1, 1), LocalDate.of(2026, 12, 31),
                LocalDate.of(2025, 12, 20), null, null);
    }
}
