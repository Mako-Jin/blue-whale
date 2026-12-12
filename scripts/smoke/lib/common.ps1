# 冒烟脚本公共工具（审计 P2）
#
# 背景：scripts/smoke 下 32 个脚本各自复制 Assert / Check / Show / Invoke-Api 等
# 辅助函数（Assert 多达 18 份、Invoke-Api 7 份），修一处要改十几份。
# 现统一收口到本文件，脚本用 `. "$PSScriptRoot/lib/common.ps1"` 引入。
#
# 失败语义兼容历史三派写法（不做行为变更）：
#   - throw 型：脚本原先 Assert 失败即抛 → 引入后设 $script:SmokeAssertThrow = $true
#   - 累积型：累加 $script:failures，脚本末尾按失败数退出 → 默认行为
#   - 标记型：只置 $script:failed = $true → 默认行为同时会置位

if (-not (Get-Variable -Name SmokeAssertThrow -Scope Script -ErrorAction SilentlyContinue)) {
    $script:SmokeAssertThrow = $false
}

# Windows PowerShell 5.1 的 Invoke-WebRequest 会往进度流刷「正在读取 Web 响应」，
# 与断言输出混在一起看不清结果；5.1 没有 -SkipHttpErrorCheck，只能关进度。
if ($PSVersionTable.PSVersion.Major -lt 6) {
    $ProgressPreference = 'SilentlyContinue'
}

<#
.SYNOPSIS
取内网共享令牌（X-Internal-Token），供直连服务容器的冒烟脚本使用。
.DESCRIPTION
2026-11-29 起 `WHALE_INTERNAL_TOKEN` 真正生效，`/internal/**` 一律校验令牌；
冒烟脚本直连容器端口（不经网关）时若不带头就是 403，很容易被误读成「服务坏了」。
取法：环境变量 WHALE_INTERNAL_TOKEN > 仓库 deploy/backend/.env（容器就是吃这个文件起的；
可用 WHALE_ENV_FILE 覆盖）> 空串。取不到不报错，由服务侧 403 暴露。
.PARAMETER EnvFile
显式指定 .env 路径（默认 deploy/backend/.env）。
.OUTPUTS
字符串：令牌；取不到为空串。
#>
function Get-WhaleInternalToken {
    param([string]$EnvFile)
    if ($null -ne $script:WhaleInternalToken) { return $script:WhaleInternalToken }
    $token = $env:WHALE_INTERNAL_TOKEN
    if (-not $token) {
        if (-not $EnvFile) {
            $EnvFile = if ($env:WHALE_ENV_FILE) {
                $env:WHALE_ENV_FILE
            } else {
                # 本文件在 scripts/smoke/lib 下：仓库根 = 上三级
                Join-Path (Split-Path -Parent (Split-Path -Parent (Split-Path -Parent $PSScriptRoot))) 'deploy/backend/.env'
            }
        }
        if (Test-Path -LiteralPath $EnvFile) {
            foreach ($line in (Get-Content -LiteralPath $EnvFile -Encoding UTF8)) {
                if ($line -match '^\s*WHALE_INTERNAL_TOKEN\s*=(.*)$') {
                    $token = $Matches[1].Trim().Trim('"').Trim("'")
                    break
                }
            }
        }
    }
    $script:WhaleInternalToken = $token
    return $token
}

<#
.SYNOPSIS
在给定请求头上补 `X-Internal-Token`（不改入参，返回新哈希表）。
.DESCRIPTION
仅用于**直连服务容器**的内网调用。经网关断言 403 的负向用例不要用本函数，
带了令牌就验不出「网关拦截」了。
.PARAMETER Headers
原有请求头。
.OUTPUTS
Hashtable：补齐令牌后的请求头。
#>
function New-InternalHeaders {
    param([hashtable]$Headers = @{})
    $merged = @{}
    foreach ($key in $Headers.Keys) { $merged[$key] = $Headers[$key] }
    $token = Get-WhaleInternalToken
    if ($token) {
        $merged['X-Internal-Token'] = $token
    } else {
        Write-Host '  WARN 未取到 WHALE_INTERNAL_TOKEN，直调 /internal/** 预期 403' -ForegroundColor Yellow
    }
    return $merged
}

<#
.SYNOPSIS
获取冒烟脚本的管理员登录凭据（T-03：仓库不再硬编码默认口令）。
.DESCRIPTION
用户名默认取 SMOKE_USERNAME（缺省 admin）；口令必须来自环境变量 SMOKE_PASSWORD，
缺失即抛出明确提示。口令来源：auth 服务启动日志的 admin 初始随机口令（轮换器
AdminPasswordInitializer 打印一次），或首启前设置 WHALE_AUTH_ADMIN_INIT_PASSWORD。
本机联调（纯 dev）可用 `qa_admin` + `deploy/backend/.env` 的 `QA_ADMIN_PASSWORD`；
库内还没有该账号时先跑 `python scripts/dev/provision-qa-account.py`（幂等，会按 .env 口令建号并验证登录）。
.OUTPUTS
Hashtable：@{ Username; Password; JsonBody }，JsonBody 为登录请求 JSON 体。
#>
function Get-SmokeAdminCredential {
    $username = if ($env:SMOKE_USERNAME) { $env:SMOKE_USERNAME } else { 'admin' }
    if (-not $env:SMOKE_PASSWORD) {
        throw '仓库不再硬编码默认口令：请设置 SMOKE_PASSWORD（admin 初始随机口令见 auth 服务启动日志，或首启前设 WHALE_AUTH_ADMIN_INIT_PASSWORD）'
    }
    # JSON 转义：口令由操作者提供，避免反斜杠与引号破坏请求体
    $escapedPassword = $env:SMOKE_PASSWORD.Replace('\', '\\').Replace('"', '\"')
    return @{
        Username = $username
        Password = $env:SMOKE_PASSWORD
        JsonBody = '{"username":"' + $username + '","password":"' + $escapedPassword + '"}'
    }
}

<#
.SYNOPSIS
断言：条件不成立时记录失败并输出 FAIL。
.DESCRIPTION
累积模式下不中断脚本（供末尾统一汇总）；$script:SmokeAssertThrow 为 $true 时立即抛出。
#>
function Assert($label, $cond, $detail = '') {
    if ($cond) {
        Write-Host "OK   $label $detail"
        return
    }
    $script:failures = 1 + [int]$script:failures
    $script:failed = $true
    Write-Host "FAIL $label $detail"
    if ($script:SmokeAssertThrow) {
        throw "ASSERT FAIL: $label $detail"
    }
}

<#
.SYNOPSIS
校验后端 Result 信封的业务码，不符即抛。
#>
function Check([string]$name, $result, [int]$expectCode = 0) {
    if ($result.code -ne $expectCode) {
        throw "$name 失败: code=$($result.code) message=$($result.message)"
    }
    Write-Host "OK   $name"
}

<#
.SYNOPSIS
打印对象 JSON 便于人工核对。
#>
function Show($label, $obj) {
    Write-Host "== $label =="
    Write-Host ($obj | ConvertTo-Json -Depth 8 -Compress)
    Write-Host ""
}

<#
.SYNOPSIS
调用网关 API，自动带上 Bearer 令牌与 UTF-8 JSON 体。
.PARAMETER BaseUri
网关地址；默认取脚本作用域的 $gateway（各脚本既有约定）。
.PARAMETER Token
令牌；默认取 $script:token。
#>
function Invoke-SmokeApi {
    param(
        [string]$Method = 'GET',
        [string]$Path,
        [object]$Body = $null,
        [string]$BaseUri = $script:gateway,
        [string]$Token = $script:token,
        [hashtable]$Headers = $null
    )

    if (-not $Headers) {
        $Headers = @{}
    }
    if ($Token) {
        $Headers['Authorization'] = "Bearer $Token"
    }

    $params = @{
        Method  = $Method
        Uri     = ($BaseUri.TrimEnd('/') + $Path)
        Headers = $Headers
    }
    if ($null -ne $Body) {
        $json = $Body | ConvertTo-Json -Depth 20 -Compress
        $params['ContentType'] = 'application/json;charset=utf-8'
        $params['Body'] = [System.Text.Encoding]::UTF8.GetBytes($json)
    }
    # Windows PowerShell 5.1 在响应头未带 charset 时按 ISO-8859-1 解码，中文会变乱码；
    # 统一取原始字节按 UTF-8 解码后再解析，保证断言里的中文操作名可比对。
    $response = Invoke-WebRequest @params -UseBasicParsing
    $raw = $response.RawContentStream.ToArray()
    $text = [System.Text.Encoding]::UTF8.GetString($raw)
    return $text | ConvertFrom-Json
}

<#
.SYNOPSIS
按累积失败数退出（0 通过 / 1 失败），供脚本末尾统一收口。
#>
function Exit-Smoke {
    param([int]$Failures = $script:failures)

    if ([int]$Failures -gt 0) {
        Write-Host "SMOKE FAILED: $Failures 项失败"
        exit 1
    }
    Write-Host "SMOKE PASSED"
    exit 0
}

<#
.SYNOPSIS
轮询直到断言成立或超时。
.DESCRIPTION
用于跨服务链路冒烟：下发 / 审批 / 发件箱投递均为异步，固定 sleep 既慢又不稳定。
Probe 返回 $true 或非空对象即视为就绪并返回该值；超时抛出明确错误（不静默通过）。
.PARAMETER Label
等待目标描述，超时信息与成功日志共用。
.PARAMETER TimeoutSeconds
最长等待秒数，默认 180。
.PARAMETER IntervalSeconds
轮询间隔秒数，默认 5。
#>
function Wait-SmokeUntil {
    param(
        [string]$Label,
        [scriptblock]$Probe,
        [int]$TimeoutSeconds = 180,
        [int]$IntervalSeconds = 5
    )

    $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
    while ((Get-Date) -lt $deadline) {
        $value = & $Probe
        if ($value) {
            Write-Host "OK   $Label"
            return $value
        }
        Start-Sleep -Seconds $IntervalSeconds
    }
    throw "等待超时（${TimeoutSeconds}s）：$Label"
}

<#
.SYNOPSIS
显式跳过：打印 SKIP 并写 GitHub Step Summary，默认以 2（未验证）退出。
.DESCRIPTION
仅用于「环境不具备」的场景（如未配置链路网关地址），必须给出原因，
禁止把断言失败伪装成跳过。

退出码约定（三态，不得合并成一态）：
  0  断言全部通过
  1  断言失败
  2  未验证（环境缺失，本条链路根本没有跑过）

**默认 2**：此前这里固定 exit 0，「没测」和「测过且通过」在 CI 与本地跑批里完全同形，
链路冒烟长期存在假绿（chain-1 在 whale-workflow 缺席时打印 SKIP 仍 EXIT=0）。
只有调用方显式声明「本次允许未验证」时才降级为 0，避免把环境缺失静默当成交付结论：
  $env:SMOKE_ALLOW_SKIP = '1'
#>
function Skip-Smoke {
    param([string]$Reason)

    $allow = ($env:SMOKE_ALLOW_SKIP -eq '1')
    if ($allow) {
        Write-Host "SKIP $Reason"
        Write-Host "SMOKE NOT VERIFIED（SMOKE_ALLOW_SKIP=1，按调用方要求降级为成功）"
    } else {
        Write-Warning "SKIP $Reason"
        Write-Host "SMOKE NOT VERIFIED：环境不具备，断言一条都没跑过；如需放行请显式设置 SMOKE_ALLOW_SKIP=1"
    }
    if ($env:GITHUB_STEP_SUMMARY) {
        $mark = if ($allow) { '⚠️ SKIP（已放行）' } else { '⚠️ NOT VERIFIED（未执行任何断言）' }
        Add-Content -Path $env:GITHUB_STEP_SUMMARY -Value "- ${mark}: $Reason"
    }
    if ($allow) { exit 0 }
    exit 2
}

<#
.SYNOPSIS
链路冒烟状态文件路径（跨脚本传递单号）。
.DESCRIPTION
优先级：显式 -StateFile > SMOKE_STATE_DIR > 仓库内 .workbuddy\tmp（本机运行）> RUNNER_TEMP / TEMP（CI）。
本机运行必须落仓库内：AGENTS.md 硬规则禁止把项目数据写进 C 盘临时目录，
而 $env:TEMP 在 Windows 上正是 C:\Users\<user>\AppData\Local\Temp。
#>
function Get-SmokeChainStatePath {
    param([string]$Override)

    if ($Override) {
        return $Override
    }
    if ($env:SMOKE_STATE_DIR) {
        return (Join-Path $env:SMOKE_STATE_DIR 'bw-chain-state.json')
    }
    if ($env:RUNNER_TEMP) {
        return (Join-Path $env:RUNNER_TEMP 'bw-chain-state.json')
    }
    # lib 位于 <repo>/scripts/smoke/lib，上溯三层即仓库根
    $repoRoot = Split-Path (Split-Path (Split-Path $PSScriptRoot -Parent) -Parent) -Parent
    if ($repoRoot -and (Test-Path (Join-Path $repoRoot '.workbuddy'))) {
        $dir = Join-Path $repoRoot '.workbuddy\tmp'
        if (-not (Test-Path $dir)) {
            New-Item -ItemType Directory -Path $dir -Force | Out-Null
        }
        return (Join-Path $dir 'bw-chain-state.json')
    }
    $dir = if ($env:TEMP) { $env:TEMP } else { '/tmp' }
    return Join-Path $dir 'bw-chain-state.json'
}

<#
.SYNOPSIS
合并写入链路冒烟状态文件。
#>
function Save-SmokeChainState {
    param(
        [string]$Path,
        [hashtable]$Values
    )

    $state = @{}
    if (Test-Path $Path) {
        $existing = Get-Content -Path $Path -Raw | ConvertFrom-Json
        $existing.PSObject.Properties | ForEach-Object { $state[$_.Name] = $_.Value }
    }
    foreach ($key in $Values.Keys) {
        $state[$key] = $Values[$key]
    }
    $state | ConvertTo-Json -Depth 6 | Set-Content -Path $Path -Encoding UTF8
}

<#
.SYNOPSIS
读取链路冒烟状态文件；不存在返回 $null。
#>
function Read-SmokeChainState {
    param([string]$Path)

    if (-not (Test-Path $Path)) {
        return $null
    }
    return Get-Content -Path $Path -Raw | ConvertFrom-Json
}

<#
.SYNOPSIS
调用网关 API（收口各脚本各自的本地 Invoke-Api 实现）。
.DESCRIPTION
- Headers 为空时用 $script:h（脚本登录后写入的 @{ Authorization = "Bearer <token>" }）。
- Body 非空时序列化为 JSON 作为请求体，ContentType 统一为 'application/json'。
- 序列化深度取 30：兼容 doc 页面 contentJson 等深层嵌套请求体（历史脚本用 20/30 两派，
  统一到较深的 30 不改变任何请求内容）。
.PARAMETER Method
HTTP 方法，默认 GET；与既有调用 `Invoke-Api Get/Put/Post/Delete <uri> <body>` 的位置参数一致。
.PARAMETER Headers
显式请求头（如 m2b/m5 以普通用户身份访问时传入的 $readerHeaders）；为空则回落到 $script:h。
#>
function Invoke-Api {
    param(
        [string]$Method = 'GET',
        [string]$Uri,
        [object]$Body = $null,
        [hashtable]$Headers = $null
    )

    if (-not $Headers) {
        $Headers = $script:h
    }
    $params = @{ Method = $Method; Uri = $Uri; UseBasicParsing = $true }
    if ($Headers) {
        $params.Headers = $Headers
    }
    if ($null -ne $Body) {
        $json = $Body | ConvertTo-Json -Depth 30 -Compress
        $params.ContentType = 'application/json;charset=utf-8'
        $params.Body = [System.Text.Encoding]::UTF8.GetBytes($json)
    }
    # Windows PowerShell 5.1 在响应头只有 `application/json`（无 charset）时按 ISO-8859-1 解码，
    # 中文全变「ä¸­æ」，凡是拿中文做等值断言的用例（反链 linkText、模板正文、通知标题）必然假红；
    # pwsh 7 默认 UTF-8 才没这毛病。服务端按 RFC 8259 不加 charset 是对的，
    # 所以这里拿原始字节自己按 UTF-8 解，再反序列化。
    $response = Invoke-WebRequest @params
    $text = [System.Text.Encoding]::UTF8.GetString($response.RawContentStream.ToArray())
    if (-not $text) {
        return $null
    }
    return ($text | ConvertFrom-Json)
}

<#
.SYNOPSIS
UTF-8 安全的 JSON 请求（参数与 Invoke-RestMethod 常用子集一致）。
.DESCRIPTION
Windows PowerShell 5.1 的 Invoke-RestMethod 在响应头只有 `application/json`（无 charset）时
按 ISO-8859-1 解码，中文变「ä¸­æ」，凡拿中文做等值断言必然假红。这里改为读原始字节按 UTF-8 解。
4xx/5xx 仍抛异常（与 Invoke-RestMethod 一致），脚本里的 try/catch 逻辑不用改。
#>
function Invoke-Json {
    param(
        [string]$Method = 'GET',
        [string]$Uri,
        [hashtable]$Headers = $null,
        [string]$ContentType = $null,
        [object]$Body = $null
    )

    $params = @{ Method = $Method; Uri = $Uri; UseBasicParsing = $true }
    if ($Headers) { $params.Headers = $Headers }
    if ($ContentType) { $params.ContentType = $ContentType }
    if ($null -ne $Body) { $params.Body = $Body }

    $response = Invoke-WebRequest @params
    $text = [System.Text.Encoding]::UTF8.GetString($response.RawContentStream.ToArray())
    if (-not $text) { return $null }
    return ($text | ConvertFrom-Json)
}

<#
.SYNOPSIS
multipart/form-data 上传（替代仅 pwsh 7 支持的 `Invoke-RestMethod -Form`）。
.DESCRIPTION
本机只有 Windows PowerShell 5.1，`-Form` 参数不存在，直接报 NamedParameterNotFound；
而附件/导入/内部上传这些用例都必须走 multipart。这里手工拼 body：
每个字段一段、文件一段，最后边界收尾，响应同样按 UTF-8 解字节。
.PARAMETER Uri
目标地址。
.PARAMETER FilePath
待上传文件路径。
.PARAMETER Fields
其余表单字段（字符串）。
.PARAMETER Headers
请求头；为空回落到 $script:h。
.PARAMETER FileField
文件字段名，默认 file。
.OUTPUTS
反序列化后的响应对象。
#>
function Invoke-Multipart {
    param(
        [string]$Uri,
        [string]$FilePath,
        [hashtable]$Fields = @{},
        [hashtable]$Headers = $null,
        [string]$FileField = 'file'
    )

    if (-not $Headers) { $Headers = $script:h }
    $boundary = [System.Guid]::NewGuid().ToString('N')
    $encoding = [System.Text.Encoding]::UTF8
    $stream = New-Object System.IO.MemoryStream
    try {
        foreach ($key in $Fields.Keys) {
            $part = "--$boundary`r`nContent-Disposition: form-data; name=`"$key`"`r`n`r`n$($Fields[$key])`r`n"
            $bytes = $encoding.GetBytes($part)
            $stream.Write($bytes, 0, $bytes.Length)
        }
        $fileName = [System.IO.Path]::GetFileName($FilePath)
        $head = "--$boundary`r`nContent-Disposition: form-data; name=`"$FileField`"; filename=`"$fileName`"`r`n" +
                "Content-Type: application/octet-stream`r`n`r`n"
        $headBytes = $encoding.GetBytes($head)
        $stream.Write($headBytes, 0, $headBytes.Length)
        $fileBytes = [System.IO.File]::ReadAllBytes($FilePath)
        $stream.Write($fileBytes, 0, $fileBytes.Length)
        $tail = $encoding.GetBytes("`r`n--$boundary--`r`n")
        $stream.Write($tail, 0, $tail.Length)

        $response = Invoke-WebRequest -Method Post -Uri $Uri -Headers $Headers `
            -ContentType "multipart/form-data; boundary=$boundary" -Body $stream.ToArray() -UseBasicParsing
        $text = [System.Text.Encoding]::UTF8.GetString($response.RawContentStream.ToArray())
        if (-not $text) { return $null }
        return ($text | ConvertFrom-Json)
    } finally {
        $stream.Dispose()
    }
}
