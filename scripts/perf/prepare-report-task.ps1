# ============================================================
# M1 perf baseline helper: prepare a dispatched MES task for report-concurrent.ps1
#
# Why: bw-chain-2 completes the whole chain (task ends COMPLETED), so it cannot
#      leave a reportable task for the concurrency benchmark. This script runs
#      only the first half: ERP items/stock/production order -> release -> issue
#      -> MES work order -> split -> dispatch -> start (IN_PROGRESS).
#
# Usage:
#   pwsh -File scripts/perf/prepare-report-task.ps1 [-Planned 700] [-BaseUri http://127.0.0.1:8080]
#   then: pwsh -File scripts/perf/report-concurrent.ps1 -TaskId <TASK_ID> -QuantityPerReport 1
#
# Preconditions: gateway(8080)/auth(8081)/ERP(9001)/MES(9002) ready;
#   SMOKE_USERNAME / SMOKE_PASSWORD set (same as other smoke scripts).
# Capacity: report-concurrent.ps1 default runs (1+5+20)*20 = 520 reports of 1 unit,
#   so -Planned must be >= 520 (default 700 leaves margin).
# ============================================================

param(
    [int]$Planned = 700,
    [string]$BaseUri = ''
)

$ErrorActionPreference = 'Stop'
if (-not $BaseUri) {
    $BaseUri = if ($env:CHAIN_SMOKE_BASE) { $env:CHAIN_SMOKE_BASE } else { 'http://127.0.0.1:8080' }
}
$script:gateway = $BaseUri.TrimEnd('/')
. "$PSScriptRoot/../smoke/lib/common.ps1"

$cred = Get-SmokeAdminCredential
$login = Invoke-SmokeApi -Method Post -Path '/auth/v1/login' -Body @{
    username = $cred.Username
    password = $cred.Password
}
if ($login.code -ne 0) { throw "login failed code=$($login.code)" }
$script:token = $login.data.accessToken

$stamp = Get-Date -Format 'yyyyMMddHHmmss'
$productCode = "PERF-PROD-$stamp"
$materialCode = "PERF-MAT-$stamp"

$warehouses = Invoke-SmokeApi -Method Get -Path '/erp/v1/master-data/warehouse/page?current=1&size=50'
$warehouse = $warehouses.data.records | Where-Object { $_.status -eq 'ENABLED' } | Select-Object -First 1
if (-not $warehouse) { throw 'no enabled warehouse' }

$product = Invoke-SmokeApi -Method Post -Path '/erp/v1/item' -Body @{
    code = $productCode; name = 'Perf Product'; status = 'ENABLED'; remark = 'perf prepare'
}
if ($product.code -ne 0) { throw "createProduct failed: $($product.message)" }
$material = Invoke-SmokeApi -Method Post -Path '/erp/v1/item' -Body @{
    code = $materialCode; name = 'Perf Material'; status = 'ENABLED'; remark = 'perf prepare'
}
if ($material.code -ne 0) { throw "createMaterial failed: $($material.message)" }
$stock = Invoke-SmokeApi -Method Post -Path '/erp/v1/scm/stock/adjust' -Body @{
    itemCode = $materialCode; warehouseId = $warehouse.id; quantity = $Planned; remark = 'perf prepare stock'
}
if ($stock.code -ne 0) { throw "stockAdjust failed: $($stock.message)" }

$today = (Get-Date).ToString('yyyy-MM-dd')
$production = Invoke-SmokeApi -Method Post -Path '/erp/v1/mfg/production' -Body @{
    itemCode = $productCode
    plannedQuantity = $Planned
    issueWarehouseId = $warehouse.id
    targetWarehouseId = $warehouse.id
    planStartDate = $today
    planEndDate = $today
    remark = 'perf prepare'
    materials = @(
        @{ itemCode = $materialCode; requiredQuantity = $Planned; uom = 'PCS'; backflush = $false }
    )
}
if ($production.code -ne 0) { throw "createProduction failed: $($production.message)" }
$productionId = $production.data.id
$productionNo = $production.data.orderNo

$released = Invoke-SmokeApi -Method Post -Path "/erp/v1/mfg/production/$productionId/release"
if ($released.code -ne 0) { throw "release failed: $($released.message)" }
$issued = Invoke-SmokeApi -Method Post -Path "/erp/v1/mfg/production/$productionId/issue" -Body @{
    lines = @(@{ lineNo = 1; quantity = $Planned })
}
if ($issued.code -ne 0) { throw "issue failed: $($issued.message)" }

$mesOrder = Wait-SmokeUntil -Label 'mesWorkOrder' -TimeoutSeconds 120 -IntervalSeconds 3 -Probe {
    $page = Invoke-SmokeApi -Method Get -Path "/mes/v1/work-order/page?erpOrderNo=$productionNo&current=1&size=10"
    if ($page.code -ne 0) { return $null }
    return $page.data.records | Select-Object -First 1
}
$mesOrderId = $mesOrder.id

$split = Invoke-SmokeApi -Method Post -Path "/mes/v1/dispatch/work-order/$mesOrderId/split" -Body @{
    items = @(
        @{ seqNo = 1; operationCode = 'OP-PERF'; operationName = 'Perf Op'; plannedQuantity = $Planned }
    )
}
if ($split.code -ne 0) { throw "split failed: $($split.message)" }
$taskId = $split.data[0].id

$lines = Invoke-SmokeApi -Method Get -Path '/mes/v1/master-data/line/options'
$line = @($lines.data) | Select-Object -First 1
if (-not $line) { throw 'no mes line' }
$dispatch = Invoke-SmokeApi -Method Post -Path '/mes/v1/dispatch/dispatch' -Body @{
    taskIds = @($taskId); lineId = $line.id; remark = 'perf prepare dispatch'
}
if ($dispatch.code -ne 0) { throw "dispatch failed: $($dispatch.message)" }
$started = Invoke-SmokeApi -Method Post -Path "/mes/v1/execution/task/$taskId/start" -Body @{}
if ($started.code -ne 0) { throw "start failed: $($started.message)" }

Write-Host "TASK_ID=$taskId"
Write-Host "PRODUCTION_NO=$productionNo"
Write-Host "PLANNED=$Planned"
