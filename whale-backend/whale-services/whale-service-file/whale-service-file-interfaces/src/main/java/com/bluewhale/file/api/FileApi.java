package com.bluewhale.file.api;

import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.common.core.result.Result;
import com.bluewhale.file.model.request.FileMoveRequest;
import com.bluewhale.file.model.request.FilePageRequest;
import com.bluewhale.file.model.request.FileQuotaSettingsRequest;
import com.bluewhale.file.model.request.FileRapidUploadRequest;
import com.bluewhale.file.model.request.FileRecyclePageRequest;
import com.bluewhale.file.model.request.FileRenameRequest;
import com.bluewhale.file.model.response.FileBucketQuotaResponse;
import com.bluewhale.file.model.response.FileInfoResponse;
import com.bluewhale.file.model.response.FilePresignedResponse;
import com.bluewhale.file.model.response.FileQuotaResponse;
import com.bluewhale.file.model.response.FileQuotaSettingsResponse;
import com.bluewhale.file.model.response.FileRapidUploadResponse;
import com.bluewhale.file.model.response.FileRecycleResponse;
import com.bluewhale.file.model.response.FileUploadResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

/**
 * 文件服务 API 契约（上传/下载/预览/查询/删除；分片上传见 {@link FileChunkUploadApi}）。
 *
 * <p>本接口只声明 HTTP 契约（路径、方法、参数与返回 DTO），业务实现位于 web 适配层。
 * 路径统一版本化为 {@code /file/v1/**}，内网服务间接口见 {@link FileInternalApi}。
 * 权限注解 {@code @RequirePermission} 按项目约定标注在实现类方法上（拦截器从
 * {@code HandlerMethod} 读取，实现类即 MVC 处理器），契约层不承载权限语义。</p>
 *
 * @author BlueWhale
 */
@RequestMapping(path = "/file/v{version}", version = "1")
public interface FileApi {

    /**
     * 上传文件（普通全量上传）。
     *
     * <p>普通上传为全量读入通道，单文件上限取全局默认值（不随权限码放宽）；
     * 更大的文件请使用分片上传接口。</p>
     *
     * @param file 上传的文件，必填
     * @param bucket 目标桶名称，可选；为空时取配置的默认桶
     * @param httpRequest 当前请求（用于读取网关 {@code X-User-Id} 与权限码）
     * @return 上传结果
     */
    @PostMapping("/upload")
    Result<FileUploadResponse> upload(@RequestParam("file") MultipartFile file,
                                      @RequestParam(value = "bucket", required = false) String bucket,
                                      HttpServletRequest httpRequest);

    /**
     * 流式下载文件内容（支持 HTTP Range 分段）。
     *
     * @param id 文件ID
     * @param range 请求的 {@code Range} 头，可为 {@code null}
     * @param ifRange 请求的 {@code If-Range} 头，可为 {@code null}
     * @param httpRequest 当前请求（用于判定调用者归属与文件管理权限）
     * @return 文件内容流式响应
     */
    @GetMapping("/{id}/download")
    ResponseEntity<Resource> download(@PathVariable Long id,
                                      @RequestHeader(value = HttpHeaders.RANGE, required = false) String range,
                                      @RequestHeader(value = HttpHeaders.IF_RANGE, required = false) String ifRange,
                                      HttpServletRequest httpRequest);

    /**
     * 在线预览文件内容：安全类型以 {@code inline} 呈现，其余类型回落 {@code attachment} 下载。
     *
     * @param id 文件ID
     * @param range 请求的 {@code Range} 头，可为 {@code null}
     * @param ifRange 请求的 {@code If-Range} 头，可为 {@code null}
     * @param httpRequest 当前请求（用于判定调用者归属与文件管理权限）
     * @return 文件内容流式响应
     */
    @GetMapping("/{id}/preview")
    ResponseEntity<Resource> preview(@PathVariable Long id,
                                     @RequestHeader(value = HttpHeaders.RANGE, required = false) String range,
                                     @RequestHeader(value = HttpHeaders.IF_RANGE, required = false) String ifRange,
                                     HttpServletRequest httpRequest);

    /**
     * 批量打包下载：把多个文件以 ZIP 流返回（单次最多 50 个）。
     *
     * <p>任一文件不存在或不可见时整体失败，不返回半包；打包结果为动态流，不支持 Range。</p>
     *
     * @param ids 文件ID列表（重复参数）
     * @param httpRequest 当前请求（用于判定调用者归属与文件管理权限）
     * @param response HTTP 响应，ZIP 内容直接写入其输出流
     */
    @GetMapping("/batch/download")
    void batchDownload(@RequestParam("ids") List<Long> ids, HttpServletRequest httpRequest,
                       HttpServletResponse response);

    /**
     * 生成预签名下载 URL。
     *
     * @param id 文件ID
     * @param expiresSeconds 有效期（秒），默认 600、上限 3600
     * @param httpRequest 当前请求（用于判定调用者归属与文件管理权限）
     * @return 预签名 URL 与生效有效期
     */
    @GetMapping("/{id}/presigned")
    Result<FilePresignedResponse> presigned(@PathVariable Long id,
                                             @RequestParam(value = "expiresSeconds", required = false)
                                             Integer expiresSeconds,
                                             HttpServletRequest httpRequest);

    /**
     * 秒传（哈希去重）：命中已有物理对象时仅登记新元数据，不重复上传内容。
     *
     * @param request 秒传请求：fileName、md5（32 位十六进制）、size、contentType（可选）
     * @param httpRequest 当前请求（用于读取网关 {@code X-User-Id} 与权限码）
     * @return 秒传结果
     */
    @PostMapping("/upload/rapid")
    Result<FileRapidUploadResponse> rapidUpload(@Valid @RequestBody FileRapidUploadRequest request,
                                                HttpServletRequest httpRequest);

    /**
     * 查询个人、租户、桶三维存储配额与用量。
     *
     * <p>个人维度四字段保持原契约；租户与桶维度仅在存在租户上下文时计量，
     * 无租户态返回不限与零用量（行级租户插件在上下文为空时不追加条件，
     * 聚合会跨租户）。</p>
     *
     * @param httpRequest 当前请求（用于读取 {@code X-User-Id} 与 {@code X-Permission-Codes}）
     * @return 配额响应
     */
    @GetMapping("/quota")
    Result<FileQuotaResponse> quota(HttpServletRequest httpRequest);

    /**
     * 按桶查询当前租户的配额用量（租户管理员视图）。
     *
     * @param httpRequest 当前请求
     * @return 每个桶一条，按已用字节倒序；无租户上下文时返回空列表
     */
    @GetMapping("/quota/buckets")
    Result<List<FileBucketQuotaResponse>> quotaBuckets(HttpServletRequest httpRequest);

    /**
     * 查询当前租户的生效配额设置与来源（全局默认 / 租户覆盖）
     *
     * @param httpRequest 当前请求
     * @return 当前租户配额设置
     */
    @GetMapping("/quota/settings")
    Result<FileQuotaSettingsResponse> quotaSettings(HttpServletRequest httpRequest);

    /**
     * 保存当前租户的配额覆盖设置；平台超管权限，不授予租户管理员。
     *
     * <p>只能操作当前租户上下文：跨租户管理须先切换租户身份，避免误改别家配额。</p>
     *
     * @param request 租户与单桶配额字节数
     * @param httpRequest 当前请求
     * @return 保存后的生效设置
     */
    @PutMapping("/quota/settings")
    Result<FileQuotaSettingsResponse> saveQuotaSettings(@Valid @RequestBody FileQuotaSettingsRequest request,
                                                         HttpServletRequest httpRequest);

    /**
     * 分页查询文件元数据。
     *
     * @param request 查询条件：originalName 模糊、bucket 等值、createTime 起止、
     *                onlyMine 是否仅查本人上传的文件
     * @param httpRequest 当前请求（用于判定调用者归属与文件管理权限）
     * @return 文件分页结果
     */
    @GetMapping("/page")
    Result<PageResult<FileInfoResponse>> page(FilePageRequest request, HttpServletRequest httpRequest);

    /**
     * 分页查询回收站文件（已逻辑删除）。
     *
     * <p>无管理权限时仅返回本人上传的文件；持有 {@code sys:file:manage} 可查看全租户回收站。
     * 表未单独记录删除时间，返回的 {@code updateTime} 是最后一次业务更新时间。</p>
     *
     * @param request 查询条件：originalName 模糊、bucket 等值
     * @param httpRequest 当前请求（用于判定调用者归属与文件管理权限）
     * @return 回收站分页结果
     */
    @GetMapping("/recycle/page")
    Result<PageResult<FileRecycleResponse>> recyclePage(FileRecyclePageRequest request,
                                                        HttpServletRequest httpRequest);

    /**
     * 恢复回收站文件：重新占用个人配额并清除逻辑删除标记。
     *
     * <p>幂等：文件已恢复或不存在时按成功返回；超出个人存储配额时返回参数错误。</p>
     *
     * @param id 文件ID
     * @param httpRequest 当前请求（用于判定调用者归属、文件管理权限与生效配额）
     * @return 空结果
     */
    @PostMapping("/{id}/restore")
    Result<Void> restore(@PathVariable Long id, HttpServletRequest httpRequest);

    /**
     * 重命名文件原始文件名（不改变对象键与存储文件名）。
     *
     * <p>仅正常状态文件可重命名；新名称与当前名称相同时按成功返回。</p>
     *
     * @param id 文件ID
     * @param request 新名称
     * @param httpRequest 当前请求（用于判定调用者归属与文件管理权限）
     * @return 空结果
     */
    @PutMapping("/{id}/rename")
    Result<Void> rename(@PathVariable Long id, @Valid @RequestBody FileRenameRequest request,
                        HttpServletRequest httpRequest);

    /**
     * 跨桶移动文件：先迁移物理对象，成功后再更新元数据桶名。
     *
     * <p>仅正常状态文件可移动；目标桶与当前桶相同时按成功返回。</p>
     *
     * @param id 文件ID
     * @param request 目标桶
     * @param httpRequest 当前请求（用于判定调用者归属与文件管理权限）
     * @return 空结果
     */
    @PutMapping("/{id}/move")
    Result<Void> move(@PathVariable Long id, @Valid @RequestBody FileMoveRequest request,
                      HttpServletRequest httpRequest);

    /**
     * 删除文件元数据（逻辑删除并记录删除时间，物理对象保留至回收站到期清理）。
     *
     * @param id 文件ID
     * @param httpRequest 当前请求（用于判定调用者归属与文件管理权限）
     * @return 空结果
     */
    @DeleteMapping("/{id}")
    Result<Void> delete(@PathVariable Long id, HttpServletRequest httpRequest);
}
