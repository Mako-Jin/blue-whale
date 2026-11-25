package com.bluewhale.auth.infrastructure.spreadsheet;

import com.alibaba.excel.EasyExcel;
import com.alibaba.excel.ExcelWriter;
import com.alibaba.excel.write.metadata.WriteSheet;
import com.bluewhale.auth.application.model.importexport.UserExportRow;
import com.bluewhale.auth.application.port.SpreadsheetWriter;
import com.bluewhale.common.i18n.ResultMessages;
import org.springframework.stereotype.Component;

import java.io.ByteArrayOutputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/**
 * {@link SpreadsheetWriter} 的 EasyExcel 实现（权限中心扩展 M4）。
 *
 * <p>导入模板与导出文件共用同一套表头（保证「导出文件表头与模板一致」验收项）；
 * 导出按页拉取数据流式写出，内存中只保留当前页。</p>
 *
 * @author BlueWhale
 */
@Component
public class EasyExcelSpreadsheetWriter implements SpreadsheetWriter {

    /**
     * 表头（模板与导出共用）：按当前请求语言解析，中文原文作兑底。
     *
     * <p>不能是模块级常量——表头会随请求语言变化，冻在首屏会让英文用户
     * 拿到中文模板。列顺序与 {@link #toSheetRows} 严格一致。</p>
     */
    private static List<List<String>> head() {
        return Arrays.asList(
                List.of(ResultMessages.text("meta.spreadsheet.head.username", "用户名*")),
                List.of(ResultMessages.text("meta.spreadsheet.col.nickname", "昵称")),
                List.of(ResultMessages.text("meta.spreadsheet.col.phone", "手机号")),
                List.of(ResultMessages.text("meta.spreadsheet.col.email", "邮箱")),
                List.of(ResultMessages.text("meta.spreadsheet.col.dept-id", "部门ID")),
                List.of(ResultMessages.text("meta.spreadsheet.head.role-ids", "角色ID(逗号分隔)")),
                List.of(ResultMessages.text("meta.spreadsheet.head.status", "状态(1启用/0停用)")));
    }

    /**
     * 模板示例行（按当前请求语言渲染示例昵称）。
     */
    private static List<List<Object>> sampleRow() {
        return List.of(Arrays.asList(
                "zhangsan",
                ResultMessages.text("meta.spreadsheet.sample.nickname", "张三"),
                "13800138000", "zhangsan@example.com", "", "", "1"));
    }

    /** 流式导出分页页大小 */
    private static final int PAGE_SIZE = 1_000;

    @Override
    public byte[] writeTemplate() {
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        EasyExcel.write(output).head(head()).sheet(
                ResultMessages.text("meta.spreadsheet.sheet.import", "用户导入")).doWrite(sampleRow());
        return output.toByteArray();
    }

    @Override
    public long writeUsers(OutputStream output, UserRowFetcher fetcher) {
        long written = 0;
        try (ExcelWriter writer = EasyExcel.write(output).build()) {
            WriteSheet sheet = EasyExcel.writerSheet(0,
                    ResultMessages.text("meta.spreadsheet.sheet.export", "用户导出")).head(head()).build();
            for (long pageIndex = 0; ; pageIndex++) {
                List<UserExportRow> rows = fetcher.fetch(pageIndex, PAGE_SIZE);
                if (rows.isEmpty()) {
                    break;
                }
                writer.write(toSheetRows(rows), sheet);
                written += rows.size();
                if (rows.size() < PAGE_SIZE) {
                    break;
                }
            }
        }
        return written;
    }

    /**
     * 导出行 → EasyExcel 行载荷（列顺序与表头一致）
     */
    private static List<List<Object>> toSheetRows(List<UserExportRow> rows) {
        List<List<Object>> sheetRows = new ArrayList<>(rows.size());
        for (UserExportRow row : rows) {
            sheetRows.add(Arrays.asList(
                    row.username(),
                    row.nickname() == null ? "" : row.nickname(),
                    row.phone() == null ? "" : row.phone(),
                    row.email() == null ? "" : row.email(),
                    row.deptId() == null ? "" : row.deptId(),
                    row.roleIds() == null ? "" : row.roleIds(),
                    row.status() == null ? "" : row.status()));
        }
        return sheetRows;
    }
}
