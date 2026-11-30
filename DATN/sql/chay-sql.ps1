<#
.SYNOPSIS
  Chạy các file .sql của đồ án trên SQL Server bằng tài khoản Windows — thay cho sqlcmd.

.DESCRIPTION
  Tách file theo dòng GO (như sqlcmd), chạy lần lượt từng khối, in thông báo PRINT và bảng kết quả SELECT.
  Lỗi ở khối nào thì dừng ngay, báo tên file + số dòng, thoát mã 1 (giống sqlcmd -b).
  Bảng kết quả có cột tongCa / soDat (test_schema.sql) mà soDat < tongCa → cũng thoát mã 1.

.EXAMPLE
  # Tạo lại CSDL kiểm thử từ đầu (npm run db:test)
  powershell -File DATN/sql/chay-sql.ps1 -CSDL SmartFactory_Test -TaoLai schema.sql bom_mrp.sql sample_data.sql
.EXAMPLE
  # Chạy các ca kiểm thử ràng buộc (npm run db:kiemthu)
  powershell -File DATN/sql/chay-sql.ps1 -CSDL SmartFactory_Test test_schema.sql
.EXAMPLE
  # Như trên, ghi thêm mọi bảng kết quả ra JSON (dùng sinh bảng ca kiểm thử M8)
  powershell -File DATN/sql/chay-sql.ps1 -CSDL SmartFactory_Test -XuatJson DATN/kiem-thu/ket-qua-csdl.json test_schema.sql
#>
[CmdletBinding(PositionalBinding = $false)]   # chỉ danh sách file nhận tham số không tên (tránh "schema.sql" bị gán vào -May)
param(
    [Parameter(Mandatory = $true)][string]$CSDL,
    [string]$May = '.\SQLEXPRESS',
    [switch]$TaoLai,     # xoá rồi tạo mới CSDL trước khi chạy
    [switch]$ChacChan,   # bắt buộc kèm -TaoLai nếu CSDL KHÔNG phải *_Test
    [string]$XuatJson,   # ghi mọi bảng kết quả SELECT ra file JSON (UTF-8)
    [Parameter(Position = 0, ValueFromRemainingArguments = $true)][string[]]$Files
)
. "$PSScriptRoot\_chung.ps1"

Assert-TenHopLe $CSDL 'CSDL'
if (-not $Files -or $Files.Count -eq 0) { throw 'Chưa chỉ định file .sql nào' }

# ---- 1. Tạo lại CSDL (chỉ khi được yêu cầu) ----
if ($TaoLai) {
    if ($CSDL -notmatch '_Test$' -and -not $ChacChan) {
        throw "Từ chối xoá '$CSDL': chỉ CSDL *_Test được tạo lại tự động. Chắc chắn thì thêm -ChacChan."
    }
    $cn = Open-KetNoi $May 'master'
    Invoke-Lenh $cn @"
IF DB_ID(N'$CSDL') IS NOT NULL
BEGIN
    ALTER DATABASE [$CSDL] SET SINGLE_USER WITH ROLLBACK IMMEDIATE;
    DROP DATABASE [$CSDL];
END;
CREATE DATABASE [$CSDL] COLLATE Vietnamese_CI_AS;
-- SQL Express bật AUTO_CLOSE cho CSDL tạo mới → hết kết nối là CSDL tự đóng, lần kết nối sau phải chờ nó khởi động lại
-- (Event Log: hơn 100 lần "Starting up database" trong 30 phút chạy kiểm thử). Microsoft khuyên tắt — M8 mục 7.1
ALTER DATABASE [$CSDL] SET AUTO_CLOSE OFF;
"@
    $cn.Close()
    Write-Host "== Đã tạo mới CSDL $CSDL (Vietnamese_CI_AS, AUTO_CLOSE OFF)"
}

# ---- 2. Chạy từng file, từng khối GO ----
$cn = Open-KetNoi $May $CSDL
$cn.add_InfoMessage({ param($s, $e) foreach ($loi in $e.Errors) { Write-Host $loi.Message } })
$thatBai = $false
$cacBang = New-Object System.Collections.Generic.List[object]   # cho -XuatJson

foreach ($ten in $Files) {
    $duongDan = if ([IO.Path]::IsPathRooted($ten)) { $ten } else { Join-Path $PSScriptRoot $ten }
    if (-not (Test-Path $duongDan)) { throw "Không thấy file: $duongDan" }
    Write-Host "== $ten"

    $dongs = [IO.File]::ReadAllLines($duongDan, [Text.Encoding]::UTF8)
    $khoi = New-Object System.Collections.Generic.List[string]
    $dongBatDau = 1
    for ($i = 0; $i -le $dongs.Count; $i++) {
        $laGO = ($i -lt $dongs.Count) -and ($dongs[$i] -match '^\s*GO\s*(--.*)?$')
        if ($i -lt $dongs.Count -and -not $laGO) { $khoi.Add($dongs[$i]); continue }

        $sql = ($khoi -join "`n")
        if ($sql.Trim()) {
            $cmd = $cn.CreateCommand(); $cmd.CommandText = $sql; $cmd.CommandTimeout = 300
            try {
                $r = $cmd.ExecuteReader()
                while (-not $r.IsClosed) {
                    if ($r.FieldCount -eq 0) { if (-not $r.NextResult()) { $r.Close() }; continue }
                    $bang = New-Object System.Data.DataTable
                    $bang.Load($r)   # Load tự chuyển sang tập kết quả kế tiếp
                    $bang | Format-Table -AutoSize | Out-String -Width 220 | Write-Host
                    if ($XuatJson) {
                        $cot = @($bang.Columns | ForEach-Object { $_.ColumnName })
                        $dong = @($bang.Rows | ForEach-Object {
                            $hang = [ordered]@{}
                            foreach ($c in $cot) { $hang[$c] = if ($_[$c] -is [DBNull]) { $null } else { $_[$c] } }
                            [pscustomobject]$hang
                        })
                        $cacBang.Add([ordered]@{ file = $ten; cot = $cot; dong = $dong })
                    }
                    if ($bang.Columns.Contains('tongCa') -and $bang.Columns.Contains('soDat') -and $bang.Rows.Count -gt 0) {
                        $tong = [int]$bang.Rows[0]['tongCa']; $dat = [int]$bang.Rows[0]['soDat']
                        if ($dat -lt $tong) { Write-Host "!! ${ten}: chỉ đạt $dat/$tong ca"; $thatBai = $true }
                        else { Write-Host "== ${ten}: đạt $dat/$tong ca" }
                    }
                }
            } catch [System.Data.SqlClient.SqlException] {
                $ex = $_.Exception
                Write-Host ("!! LỖI {0}, dòng ~{1}: {2}" -f $ten, ($dongBatDau + $ex.LineNumber - 1), $ex.Message)
                $cn.Close()
                exit 1
            }
        }
        $khoi.Clear()
        $dongBatDau = $i + 2
    }
}

# ---- 3. CSDL vừa tạo lại thì cấp quyền lại cho login ứng dụng (nếu login đã có) ----
if ($TaoLai) {
    $cauHinh = Read-EnvFile $FileEnv
    $login = if ($cauHinh['DB_USER']) { $cauHinh['DB_USER'] } else { 'smartfactory_app' }
    if (Grant-QuyenUngDung $cn $login) { Write-Host "== Đã cấp quyền đọc/ghi/EXECUTE trên $CSDL cho login $login" }
    else { Write-Host "-- Login $login chưa có → chạy 'npm run db:login' (trong backend) để tạo" }
}
$cn.Close()
if ($XuatJson) {
    $json = ConvertTo-Json -InputObject @{ thoiDiem = (Get-Date).ToString('s'); csdl = $CSDL; bang = $cacBang.ToArray() } -Depth 6
    [IO.File]::WriteAllText($ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($XuatJson), $json, (New-Object Text.UTF8Encoding $false))
    Write-Host "== Đã ghi kết quả ra $XuatJson"
}
if ($thatBai) { exit 1 }
Write-Host '== Xong'
