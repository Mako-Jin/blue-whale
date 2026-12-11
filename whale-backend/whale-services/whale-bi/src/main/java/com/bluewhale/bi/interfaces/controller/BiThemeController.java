package com.bluewhale.bi.interfaces.controller;

import com.bluewhale.auth.sdk.annotation.RequirePermission;
import com.bluewhale.bi.application.command.ThemeSaveCommand;
import com.bluewhale.bi.application.service.BiThemeService;
import com.bluewhale.bi.application.view.ThemeView;
import com.bluewhale.common.audit.annotation.AuditLog;
import com.bluewhale.common.audit.enums.OperateType;
import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.common.core.result.Result;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * BI 主题接口。
 *
 * <p>主题只承载 token，不承载 CSS/HTML 文本；默认主题唯一，删除前做引用保护。</p>
 *
 * @author BlueWhale
 */
@RestController
@RequestMapping(path = "/bi/v{version}/theme", version = "1")
@RequiredArgsConstructor
public class BiThemeController {

    private final BiThemeService themeService;

    /**
     * 分页查询主题。
     *
     * @param current 页码
     * @param size 每页条数
     * @param keyword 关键字（编码/名称）
     * @param status 状态过滤
     * @return 分页结果
     */
    @GetMapping("/page")
    @RequirePermission("sys:bi:theme:manage")
    public Result<PageResult<ThemeView>> page(@RequestParam(defaultValue = "1") int current,
                                              @RequestParam(defaultValue = "20") int size,
                                              @RequestParam(required = false) String keyword,
                                              @RequestParam(required = false) Integer status) {
        return Result.ok(themeService.page(current, size, keyword, status));
    }

    /**
     * 启用主题选项（下拉用）。
     *
     * @return 主题列表
     */
    @GetMapping("/options")
    @RequirePermission("sys:bi:theme:manage")
    public Result<List<ThemeView>> options() {
        return Result.ok(themeService.options());
    }

    /**
     * 主题详情。
     *
     * @param id 主键
     * @return 主题
     */
    @GetMapping("/{id}")
    @RequirePermission("sys:bi:theme:manage")
    public Result<ThemeView> detail(@PathVariable Long id) {
        return Result.ok(themeService.detail(id));
    }

    /**
     * 新建主题。
     *
     * @param command 保存命令
     * @return 新建的主题
     */
    @PostMapping
    @RequirePermission("sys:bi:theme:manage")
    @AuditLog(operation = "新建BI主题", type = OperateType.CREATE, targetType = "bi_theme")
    public Result<ThemeView> create(@Valid @RequestBody ThemeSaveCommand command) {
        return Result.ok(themeService.create(command));
    }

    /**
     * 编辑主题。
     *
     * @param id 主键
     * @param command 保存命令
     * @return 更新后的主题
     */
    @PutMapping("/{id}")
    @RequirePermission("sys:bi:theme:manage")
    @AuditLog(operation = "编辑BI主题", type = OperateType.UPDATE, targetType = "bi_theme", targetId = "#id")
    public Result<ThemeView> update(@PathVariable Long id,
                                    @Valid @RequestBody ThemeSaveCommand command) {
        return Result.ok(themeService.update(id, command));
    }

    /**
     * 删除主题。
     *
     * @param id 主键
     * @return 成功响应
     */
    @DeleteMapping("/{id}")
    @RequirePermission("sys:bi:theme:manage")
    @AuditLog(operation = "删除BI主题", type = OperateType.DELETE, targetType = "bi_theme", targetId = "#id")
    public Result<Void> delete(@PathVariable Long id) {
        themeService.delete(id);
        return Result.ok();
    }
}
