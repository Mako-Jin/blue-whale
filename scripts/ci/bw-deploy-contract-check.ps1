# 部署契约静态检查（V-08 / V-09）
#
# 目的：在不依赖 Docker 守护进程的情况下，提前拦住三类部署回归：
#   1) 前端镜像与同名后端服务共用 GHCR package / cache scope；
#   2) 生产 Nginx 缺少 qiankun 子应用前缀，或仍保留旧 /sub-app 示例；
#   3) 生产 compose 覆盖层缺少 TLS 证书挂载或 read-only 加固。
#
# 用法（PowerShell 5.1 / PowerShell 7 / GitHub Actions pwsh 均可）：
#   powershell -NoProfile -File scripts/ci/bw-deploy-contract-check.ps1
#   pwsh -NoProfile -File scripts/ci/bw-deploy-contract-check.ps1
#
# 兼容说明：脚本需要匹配工作流中的 GitHub Actions 表达式字面量 "${{ matrix.xxx }}"，
#   但 PowerShell 5.1 无法解析单引号外的 "${{ ... }}"（会当成变量引用报语法错误），
#   因此统一用 [char]36 拼接美元符号，避免字面量出现在脚本源码里。
#
# 退出码：0 通过；1 失败；2 文件缺失。

$ErrorActionPreference = 'Stop'
$script:failed = $false

# GitHub Actions 表达式字面量片段（PS 5.1 友好拼接）
$usd = [string][char]36
$exprBeScope = $usd + '{{ matrix.service }}'
$exprFeScope = $usd + '{{ matrix.image }}'
$exprLegacyScope = 'scope=' + $exprFeScope

function Assert-Contract {
    param(
        [string]$Label,
        [bool]$Condition,
        [string]$Detail = ''
    )
    if ($Condition) {
        Write-Host "OK   $Label $Detail"
        return
    }
    Write-Host "FAIL $Label $Detail"
    $script:failed = $true
}

function Read-Required {
    param([string]$Path)
    if (-not (Test-Path -LiteralPath $Path -PathType Leaf)) {
        Write-Host "MISSING $Path"
        exit 2
    }
    return Get-Content -LiteralPath $Path -Raw -Encoding UTF8
}

$root = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$workflowPath = Join-Path $root '.github/workflows/docker-deploy.yml'
$nginxPath = Join-Path $root 'infrastructure/docker/nginx/conf.d/micro-frontend.conf'
$prodComposePath = Join-Path $root 'infrastructure/docker/docker-compose.prod.yml'
$frontendDockerfilePath = Join-Path $root 'deploy/frontend/Dockerfile'

$workflow = Read-Required $workflowPath
$nginx = Read-Required $nginxPath
$prodCompose = Read-Required $prodComposePath
$frontendDockerfile = Read-Required $frontendDockerfilePath

# ---- 1. 镜像清单与命名空间 ----
# R8：镜像矩阵唯一来源改为 deploy/ci/images.json（工作流按 git diff 过滤），
# 本脚本直接校验清单，避免「工作流矩阵」与「真实模块路径」两处各说一套。
$manifestPath = Join-Path $root 'deploy/ci/images.json'
$manifest = Read-Required $manifestPath | ConvertFrom-Json
if (-not $manifest) {
    Write-Host 'FAIL 无法解析 deploy/ci/images.json'
    $script:failed = $true
}

$backendServices = @($manifest.backend | ForEach-Object { $_.service } | Sort-Object -Unique)
$frontendImages = @($manifest.frontend | ForEach-Object { $_.image } | Sort-Object -Unique)
$frontendBases = @{}
$frontendNamespaces = @{}
foreach ($row in $manifest.frontend) {
    $frontendBases[$row.image] = "$($row.base)".Trim()
    $frontendNamespaces[$row.image] = "$($row.namespace)".Trim()
}

# 矩阵由工作流按 diff 动态注入，且清单中的模块路径必须真实存在
Assert-Contract '工作流使用动态后端矩阵' ($workflow.Contains('fromJson(needs.changes.outputs.backend)'))
Assert-Contract '工作流使用动态前端矩阵' ($workflow.Contains('fromJson(needs.changes.outputs.frontend)'))
Assert-Contract '工作流调用 changed-images 过滤脚本' ($workflow.Contains('scripts/ci/changed-images.mjs'))
foreach ($entry in $manifest.backend) {
    $pom = Join-Path $root ('whale-backend/' + $entry.module + '/pom.xml')
    Assert-Contract "后端模块路径存在 $($entry.service)" (Test-Path -LiteralPath $pom) "path=$($entry.module)"
}

Assert-Contract '后端镜像 30 项' ($backendServices.Count -eq 30) "count=$($backendServices.Count)"
Assert-Contract '前端镜像 21 项' ($frontendImages.Count -eq 21) "count=$($frontendImages.Count)"
Assert-Contract '前端按冲突项使用 whale-frontend/ 命名空间' `
    ($workflow.Contains("matrix.namespace == 'frontend'") -and $workflow.Contains("'whale-frontend/'"))
Assert-Contract '后端 cache scope 使用 be- 前缀' `
    ($workflow.Contains('scope=be-' + $exprBeScope))
Assert-Contract '前端 cache scope 使用 fe- 前缀' `
    ($workflow.Contains('scope=fe-' + $exprFeScope))
Assert-Contract '旧前端 cache scope 已移除' `
    (-not $workflow.Contains($exprLegacyScope))

$expectedCollisions = @(
    'whale-agent'
    'whale-bi'
    'whale-contract'
    'whale-doc'
    'whale-erp'
    'whale-service-im'
    'whale-service-mail'
    'whale-mes'
    'whale-music'
    'whale-oa'
    'whale-pdm'
    'whale-pm'
    'whale-scene'
    'whale-video'
) | Sort-Object
$actualCollisions = @($frontendImages | Where-Object { $backendServices -contains $_ } | Sort-Object)
$collisionDiff = @(Compare-Object -ReferenceObject $actualCollisions -DifferenceObject $expectedCollisions)
Assert-Contract "前端/后端同名项为预期 $($expectedCollisions.Count) 项" `
    ($actualCollisions.Count -eq $expectedCollisions.Count -and $collisionDiff.Count -eq 0) `
    "actual=$($actualCollisions -join ',')"
foreach ($image in $frontendImages) {
    $namespace = if ($frontendNamespaces.ContainsKey($image)) { $frontendNamespaces[$image] } else { '<missing>' }
    $expectedNamespace = if ($backendServices -contains $image) { 'frontend' } else { 'root' }
    Assert-Contract "前端命名空间 $image" ($namespace -eq $expectedNamespace) `
        "actual=$namespace expected=$expectedNamespace"
}

$expectedBases = @{
    'whale-portal'   = '/portal'
    'whale-bi'       = '/bi'
    'whale-contract' = '/contract'
    'whale-erp'      = '/erp'
    'whale-oa'       = '/oa'
    'whale-mes'      = '/mes'
    'whale-pdm'      = '/pdm'
    'whale-pm'       = '/pm'
    'whale-service-im'       = '/im'
    'whale-doc'      = '/doc'
    'whale-music'    = '/music'
    'whale-scene'    = '/scene'
    'whale-video'    = '/video'
    'whale-world'    = '/world'
}
foreach ($app in $expectedBases.Keys | Sort-Object) {
    $actual = if ($frontendBases.ContainsKey($app)) { $frontendBases[$app] } else { '<missing>' }
    Assert-Contract "前端 base 映射 $app" ($actual -eq $expectedBases[$app]) "actual=$actual"
}

# ---- 2. Nginx 子应用前缀 ----
$feAppMatch = [regex]::Match($nginx, '\(\?<fe_app>([^)]+)\)')
$nginxApps = @()
if ($feAppMatch.Success) {
    $nginxApps = @($feAppMatch.Groups[1].Value -split '\|' | Sort-Object)
}
$expectedNginxApps = @($expectedBases.Values | ForEach-Object { $_.TrimStart('/') } | Sort-Object)
$nginxDiff = @(Compare-Object -ReferenceObject $nginxApps -DifferenceObject $expectedNginxApps)
Assert-Contract "Nginx 覆盖 $($expectedNginxApps.Count) 个前端子路径" `
    ($nginxApps.Count -eq $expectedNginxApps.Count -and $nginxDiff.Count -eq 0) `
    "actual=$($nginxApps -join ',')"
Assert-Contract 'Nginx 使用变量延迟解析前端上游' `
    ($nginx.Contains('proxy_pass $fe_upstream;') -and $nginx.Contains('whale-fe-$fe_app:80'))
Assert-Contract 'Nginx 使用 Docker 内置 DNS resolver' `
    ($nginx.Contains('resolver 127.0.0.11'))
Assert-Contract '旧 /sub-app 示例已移除' `
    (-not $nginx.Contains('/sub-app/'))

# ---- 3. 生产 compose 覆盖层 ----
Assert-Contract '生产 compose 挂载 Let''s Encrypt fullchain' `
    ($prodCompose.Contains('/etc/letsencrypt/live/${TLS_SERVER_NAME}/fullchain.pem:/etc/nginx/ssl/fullchain.pem:ro'))
Assert-Contract '生产 compose 挂载 Let''s Encrypt privkey' `
    ($prodCompose.Contains('/etc/letsencrypt/live/${TLS_SERVER_NAME}/privkey.pem:/etc/nginx/ssl/privkey.pem:ro'))
Assert-Contract 'Nginx 容器 read-only + tmpfs 加固' `
    ($prodCompose.Contains('read_only: true') -and $prodCompose.Contains('/var/cache/nginx'))

# ---- 4. 前端镜像运行时约定 ----
Assert-Contract '前端镜像暴露 80 端口' ($frontendDockerfile.Contains('EXPOSE 80'))
Assert-Contract '前端镜像接收 APP_BASE' ($frontendDockerfile.Contains('ARG APP_BASE=/'))

if ($script:failed) {
    Write-Host 'RESULT: FAILED'
    exit 1
}
Write-Host 'RESULT: PASSED'
exit 0
