package com.bluewhale.bi.domain.sql;

import com.bluewhale.bi.domain.exception.BiErrorCode;
import com.bluewhale.common.core.exception.BizException;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

/**
 * 数据集 SQL 守卫单测（M0 安全门禁）。
 *
 * @author BlueWhale
 */
class BiSqlGuardTest {

    @Test
    @DisplayName("合法 SELECT 通过，且结果列含 tenant_id 时放行")
    void legalSelectShouldPass() {
        assertDoesNotThrow(() -> BiSqlGuard.validate(
                "SELECT tenant_id, customer_id, amount FROM v_erp_bi_receivable WHERE amount > 0"));
        assertDoesNotThrow(() -> BiSqlGuard.validate(
                "WITH t AS (SELECT tenant_id, amount FROM v_erp_bi_order) SELECT tenant_id, SUM(amount) AS amount FROM t GROUP BY tenant_id"));
        assertDoesNotThrow(() -> BiSqlGuard.requireTenantColumn(List.of("tenant_id", "amount"), "tenant_id"));
    }

    @Test
    @DisplayName("多语句拒绝")
    void multipleStatementsShouldBeRejected() {
        BizException exception = assertThrows(BizException.class, () -> BiSqlGuard.validate(
                "SELECT tenant_id FROM v_erp_bi_order; SELECT tenant_id FROM v_erp_bi_order"));
        assertEquals(BiErrorCode.SQL_FORBIDDEN, exception.getCode());
    }

    @Test
    @DisplayName("DML 拒绝")
    void updateShouldBeRejected() {
        BizException exception = assertThrows(BizException.class, () -> BiSqlGuard.validate(
                "UPDATE v_erp_bi_order SET amount = 0 WHERE tenant_id = 1"));
        assertEquals(BiErrorCode.SQL_FORBIDDEN, exception.getCode());
    }

    @Test
    @DisplayName("INTO OUTFILE 拒绝")
    void intoOutfileShouldBeRejected() {
        BizException exception = assertThrows(BizException.class, () -> BiSqlGuard.validate(
                "SELECT tenant_id FROM v_erp_bi_order INTO OUTFILE '/tmp/bi.csv'"));
        assertEquals(BiErrorCode.SQL_FORBIDDEN, exception.getCode());
    }

    @Test
    @DisplayName("SLEEP 拒绝")
    void sleepShouldBeRejected() {
        BizException exception = assertThrows(BizException.class, () -> BiSqlGuard.validate(
                "SELECT tenant_id, SLEEP(3) FROM v_erp_bi_order"));
        assertEquals(BiErrorCode.SQL_FORBIDDEN, exception.getCode());
    }

    @Test
    @DisplayName("顶层 ORDER BY 拒绝")
    void topLevelOrderByShouldBeRejected() {
        BizException exception = assertThrows(BizException.class, () -> BiSqlGuard.validate(
                "SELECT tenant_id, amount FROM v_erp_bi_order ORDER BY amount DESC"));
        assertEquals(BiErrorCode.SQL_FORBIDDEN, exception.getCode());
    }

    @Test
    @DisplayName("顶层 LIMIT 拒绝")
    void topLevelLimitShouldBeRejected() {
        BizException exception = assertThrows(BizException.class, () -> BiSqlGuard.validate(
                "SELECT tenant_id, amount FROM v_erp_bi_order LIMIT 10"));
        assertEquals(BiErrorCode.SQL_FORBIDDEN, exception.getCode());
    }

    @Test
    @DisplayName("占位参数拒绝")
    void placeholderShouldBeRejected() {
        BizException exception = assertThrows(BizException.class, () -> BiSqlGuard.validate(
                "SELECT tenant_id FROM v_erp_bi_order WHERE amount > ?"));
        assertEquals(BiErrorCode.SQL_FORBIDDEN, exception.getCode());
    }

    @Test
    @DisplayName("MySQL 可执行注释拒绝")
    void executableCommentShouldBeRejected() {
        BizException exception = assertThrows(BizException.class, () -> BiSqlGuard.validate(
                "SELECT tenant_id /*!50000, SLEEP(3) */ FROM v_erp_bi_order"));
        assertEquals(BiErrorCode.SQL_FORBIDDEN, exception.getCode());
    }

    @Test
    @DisplayName("反引号包裹的系统库/SLEEP 仍被拒绝")
    void backtickedForbiddenFragmentShouldBeRejected() {
        assertThrows(BizException.class, () -> BiSqlGuard.validate(
                "SELECT tenant_id FROM `information_schema`.`tables`"));
        assertThrows(BizException.class, () -> BiSqlGuard.validate(
                "SELECT tenant_id, `sleep`(3) FROM v_erp_bi_order"));
    }

    @Test
    @DisplayName("结果列缺少 tenant_id 拒绝")
    void missingTenantColumnShouldBeRejected() {
        BizException exception = assertThrows(BizException.class,
                () -> BiSqlGuard.requireTenantColumn(List.of("amount", "order_date"), "tenant_id"));
        assertEquals(BiErrorCode.SQL_TENANT_COLUMN_MISSING, exception.getCode());
        assertThrows(BizException.class, () -> BiSqlGuard.requireTenantColumn(List.of(), "tenant_id"));
    }
}
