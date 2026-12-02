package com.bluewhale.file.api;

import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.common.core.result.Result;
import com.bluewhale.file.model.request.ChunkUploadCompleteRequest;
import com.bluewhale.file.model.request.ChunkUploadInitRequest;
import com.bluewhale.file.model.request.FileRapidUploadRequest;
import com.bluewhale.file.model.response.ChunkUploadInitResponse;
import com.bluewhale.file.model.response.FileChangeResponse;
import com.bluewhale.file.model.response.FileRapidUploadResponse;
import com.bluewhale.file.model.response.FileUploadResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import org.springframework.core.io.Resource;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.multipart.MultipartFile;

import java.time.LocalDateTime;
import java.util.List;

/**
 * 文件服务内网 API 契约（只读 + 归档锁定）。
 *
 * <p>路径版本段位于 {@code internal} 之前（{@code /file/v1/internal/**}），与网关
 * {@code internal-deny} 的版本化内部路径规则对齐，外部统一 403。内网来源校验由
 * common starter 的 {@code InternalTokenFilter} 统一完成（配置前缀
 * {@code bluewhale.internal-token}，默认开启；非 dev 环境缺少令牌时启动失败），
 * 契约层与服务实现均不再重复校验。</p>
 *
 * @author BlueWhale
 */
@RequestMapping(path = "/file/v{version}/internal", version = "1")
public interface FileInternalApi {

    /**
     * 按更新时间游标分页查询文件变更流。
     *
     * @param since 游标下界（不含，ISO-8601 本地时间），缺省为全量
     * @param current 页码，默认 1
     * @param size 每页条数，默认 100、上限 200
     * @param httpRequest 当前请求
     * @return 文件变更分页结果
     */
    @GetMapping("/changes")
    Result<PageResult<FileChangeResponse>> changes(
            @RequestParam(value = "since", required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime since,
            @RequestParam(value = "current", defaultValue = "1") long current,
            @RequestParam(value = "size", defaultValue = "100") long size,
            HttpServletRequest httpRequest);

    /**
     * 文件元数据（变更视图，含状态与逻辑删除标记）。
     *
     * @param id 文件ID
     * @param httpRequest 当前请求
     * @return 文件变更响应
     */
    @GetMapping("/{id}")
    Result<FileChangeResponse> detail(@PathVariable Long id, HttpServletRequest httpRequest);

    /**
     * 读取文件内容（支持 HTTP Range 分段）。
     *
     * @param id 文件ID
     * @param range 请求的 {@code Range} 头，可为 {@code null}
     * @param ifRange 请求的 {@code If-Range} 头，可为 {@code null}
     * @param httpRequest 当前请求
     * @return 文件内容流式响应
     */
    @GetMapping("/{id}/content")
    ResponseEntity<Resource> content(@PathVariable Long id,
                                     @RequestHeader(value = HttpHeaders.RANGE, required = false) String range,
                                     @RequestHeader(value = HttpHeaders.IF_RANGE, required = false) String ifRange,
                                     HttpServletRequest httpRequest);

    /**
     * 归档锁定文件（状态置 2，幂等）。
     *
     * @param id 文件ID
     * @param httpRequest 当前请求
     * @return 空结果
     */
    @PostMapping("/{id}/lock")
    Result<Void> lock(@PathVariable Long id, HttpServletRequest httpRequest);

    /**
     * 解除归档锁定（状态恢复 1，幂等）。
     *
     * @param id 文件ID
     * @param httpRequest 当前请求
     * @return 空结果
     */
    @PostMapping("/{id}/unlock")
    Result<Void> unlock(@PathVariable Long id, HttpServletRequest httpRequest);

    /**
     * 上传文件（内网服务间接口，外部经网关不可达）。
     *
     * <p>按全局默认上限与配额登记，不适用按权限码放宽的 G1 策略。</p>
     *
     * @param file 上传的文件，必填
     * @param bucket 目标桶名称，可选；为空时取配置的默认桶
     * @param httpRequest 当前请求（用于读取网关 {@code X-User-Id}）
     * @return 上传结果
     */
    @PostMapping("/upload")
    Result<FileUploadResponse> internalUpload(@RequestParam("file") MultipartFile file,
                                              @RequestParam(value = "bucket", required = false) String bucket,
                                              HttpServletRequest httpRequest);

    /**
     * 内网秒传：按 MD5 与大小匹配已有物理对象，命中时仅登记新元数据。
     *
     * <p>供报表导出等可信服务在上传前探测是否已有同内容文件，命中可跳过整个上传。</p>
     *
     * @param request 秒传请求（文件名、MD5、大小、MIME）
     * @param httpRequest 当前请求（用于读取网关 {@code X-User-Id}）
     * @return 命中标记与文件信息；未命中时 {@code hit=false} 且 {@code file=null}
     */
    @PostMapping("/upload/rapid")
    Result<FileRapidUploadResponse> rapidUpload(@Valid @RequestBody FileRapidUploadRequest request,
                                                HttpServletRequest httpRequest);

    /**
     * 初始化内网分片上传会话（供报表导出等可信服务上传大文件）。
     *
     * <p>内网路径不携带权限码，单文件上限取 {@code whale.file.internal-chunk.max-size-bytes}
     * （默认 4GB）、配额不限，与公开分片接口的按权限码策略相互独立。</p>
     *
     * @param request 初始化请求
     * @param httpRequest 当前请求
     * @return uploadId、分片大小与已上传分片索引
     */
    @PostMapping("/upload/chunk/init")
    Result<ChunkUploadInitResponse> initChunkUpload(@Valid @RequestBody ChunkUploadInitRequest request,
                                                    HttpServletRequest httpRequest);

    /**
     * 上传内网分片上传的单个分片。
     *
     * @param file 分片内容，必填
     * @param uploadId 上传会话 ID
     * @param index 分片索引（从 0 开始）
     * @return 已上传分片索引（升序）
     */
    @PostMapping("/upload/chunk/part")
    Result<List<Integer>> uploadChunkPart(
            @RequestParam("file") MultipartFile file,
            @RequestParam("uploadId")
            @NotBlank(message = "{validation.file.chunk.upload-id-required}") String uploadId,
            @RequestParam("index")
            @Min(value = 0, message = "{validation.file.chunk.index-min}") int index);

    /**
     * 完成内网分片上传并登记文件元数据。
     *
     * @param request 完成请求
     * @param httpRequest 当前请求
     * @return 上传结果
     */
    @PostMapping("/upload/chunk/complete")
    Result<FileUploadResponse> completeChunkUpload(@Valid @RequestBody ChunkUploadCompleteRequest request,
                                                   HttpServletRequest httpRequest);

    /**
     * 内网删除文件（逻辑删除，交由回收站保留期满后物理清理）。
     *
     * <p>供报表导出清理过期文件使用；以文件管理权限执行，不校验文件归属。</p>
     *
     * @param id 文件ID
     * @param httpRequest 当前请求
     * @return 空结果
     */
    @DeleteMapping("/{id}")
    Result<Void> delete(@PathVariable Long id, HttpServletRequest httpRequest);
}
