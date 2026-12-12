package com.bluewhale.bi.interfaces.controller;

import com.bluewhale.auth.sdk.annotation.RequirePermission;
import com.bluewhale.bi.application.command.ExportCommand;
import com.bluewhale.bi.application.service.BiExportService;
import com.bluewhale.bi.application.view.ExportFileView;
import com.bluewhale.bi.application.view.ExportTaskView;
import com.bluewhale.common.audit.annotation.AuditLog;
import com.bluewhale.common.audit.enums.OperateType;
import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.common.core.result.Result;
import com.bluewhale.common.web.UserContext;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.nio.charset.StandardCharsets;
import java.util.Locale;

/**
 * BI 导出接口。
 *
 * <p>提交后返回 {@code PENDING}，实际生成在后台线程完成；前端按 {@code GET /{id}} 轮询，
 * 成功后再走 {@code GET /{id}/download} 取回文件（BI 代理 whale-file 内网内容端点，
 * 不要求用户额外具备文件服务权限）。</p>
 *
 * @author BlueWhale
 */
@RestController
@RequestMapping(path = "/bi/v{version}/export", version = "1")
@RequiredArgsConstructor
public class BiExportController {

    /** XLSX 响应类型（Excel 工作簿，避免浏览器按纯文本下载） */
    private static final String XLSX_CONTENT_TYPE =
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

    private final BiExportService exportService;

    /**
     * 分页查询导出任务。
     *
     * @param current 页码
     * @param size 每页条数
     * @param status 状态过滤（可空）
     * @return 分页结果
     */
    @GetMapping
    @RequirePermission("sys:bi:data:export")
    public Result<PageResult<ExportTaskView>> page(@RequestParam(defaultValue = "1") int current,
                                                   @RequestParam(defaultValue = "20") int size,
                                                   @RequestParam(required = false) String status) {
        return Result.ok(exportService.page(current, size, status));
    }

    /**
     * 提交导出任务（异步生成 CSV / XLSX 并上传 whale-file）。
     *
     * @param command 导出命令
     * @param request 当前请求（取发起人作为文件归属）
     * @return 任务（初始为 PENDING）
     */
    @PostMapping
    @RequirePermission("sys:bi:data:export")
    @AuditLog(operation = "BI导出数据", type = OperateType.OTHER, targetType = "bi_export")
    public Result<ExportTaskView> submit(@Valid @RequestBody ExportCommand command,
                                         HttpServletRequest request) {
        return Result.ok(exportService.submit(command, UserContext.findUserId(request)));
    }

    /**
     * 任务详情（前端轮询）。
     *
     * @param id 主键
     * @return 任务视图
     */
    @GetMapping("/{id}")
    @RequirePermission("sys:bi:data:export")
    public Result<ExportTaskView> detail(@PathVariable Long id) {
        return Result.ok(exportService.detail(id));
    }

    /**
     * 下载导出文件。
     *
     * <p>Content-Type 跟随文件名后缀：CSV 是 {@code text/csv}，XLSX 必须是
     * Excel 工作簿类型——否则浏览器按文本下载，双击打开是一堆乱码。</p>
     *
     * @param id 主键
     * @return CSV / XLSX 附件
     */
    @GetMapping("/{id}/download")
    @RequirePermission("sys:bi:data:export")
    public ResponseEntity<byte[]> download(@PathVariable Long id) {
        ExportFileView file = exportService.download(id);
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(mediaType(file.fileName()));
        headers.setContentDisposition(ContentDisposition.attachment()
                .filename(file.fileName(), StandardCharsets.UTF_8).build());
        return new ResponseEntity<>(file.content(), headers, HttpStatus.OK);
    }

    /**
     * 按文件名后缀判定下载类型。
     *
     * @param fileName 文件名
     * @return 响应类型
     */
    private MediaType mediaType(String fileName) {
        if (fileName != null && fileName.toLowerCase(Locale.ROOT).endsWith(".xlsx")) {
            return MediaType.parseMediaType(XLSX_CONTENT_TYPE);
        }
        return MediaType.parseMediaType("text/csv;charset=UTF-8");
    }
}
