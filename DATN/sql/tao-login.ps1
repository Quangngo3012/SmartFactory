<#
.SYNOPSIS
  Tạo (hoặc đặt lại mật khẩu) login SQL riêng cho backend đồ án — SRS Phần 0, D2.

.DESCRIPTION
  - Driver tedious của Sequelize không đăng nhập được bằng tài khoản Windows đang chạy → backend cần một login SQL.
  - Login chỉ có quyền đọc + ghi dữ liệu + gọi hàm / thủ tục trên SmartFactory và SmartFactory_Test (không DDL, không sysadmin).
  - Mật khẩu (và JWT_SECRET nếu chưa có) được SINH NGẪU NHIÊN và ghi thẳng vào backend/.env — không in ra màn hình.
  Chạy bằng tài khoản Windows có quyền sysadmin trên .\SQLEXPRESS:   npm run db:login   (trong thư mục backend)
#>
param([string]$May = '.\SQLEXPRESS')
. "$PSScriptRoot\_chung.ps1"

function New-ChuoiNgauNhien([int]$doDai, [string]$kyTu) {
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    $buf = New-Object byte[] $doDai
    $rng.GetBytes($buf)
    return -join ($buf | ForEach-Object { $kyTu[$_ % $kyTu.Length] })
}

# ---- 1. backend/.env: tạo từ .env.example nếu chưa có, bổ sung mật khẩu / JWT_SECRET còn trống ----
$fileMau = Join-Path $ThuMucGoc 'backend\.env.example'
if (-not (Test-Path $FileEnv)) { Copy-Item $fileMau $FileEnv; Write-Host '== Đã tạo backend/.env từ .env.example' }
$cauHinh = Read-EnvFile $FileEnv

$canGhi = @{}
if (-not $cauHinh['DB_PASSWORD']) {
    # Đủ 4 nhóm ký tự cho chính sách mật khẩu của SQL Server; tránh # " ' $ = và khoảng trắng (dễ vỡ khi đọc .env)
    $canGhi['DB_PASSWORD'] = (New-ChuoiNgauNhien 20 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789') + 'Aa9-'
}
if (-not $cauHinh['JWT_SECRET']) {
    $b = New-Object byte[] 48
    [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b)
    $canGhi['JWT_SECRET'] = [Convert]::ToBase64String($b)
}
if ($canGhi.Count -gt 0) {
    $dongs = [Collections.Generic.List[string]]([IO.File]::ReadAllLines($FileEnv))
    foreach ($k in $canGhi.Keys) {
        $viTri = -1
        for ($i = 0; $i -lt $dongs.Count; $i++) { if ($dongs[$i] -match "^\s*$k\s*=") { $viTri = $i } }
        if ($viTri -ge 0) { $dongs[$viTri] = "$k=$($canGhi[$k])" } else { $dongs.Add("$k=$($canGhi[$k])") }
        $cauHinh[$k] = $canGhi[$k]
    }
    [IO.File]::WriteAllLines($FileEnv, $dongs, (New-Object Text.UTF8Encoding $false))
    Write-Host ("== Đã sinh ngẫu nhiên và ghi vào backend/.env: " + (($canGhi.Keys | Sort-Object) -join ', '))
}

$login = if ($cauHinh['DB_USER']) { $cauHinh['DB_USER'] } else { 'smartfactory_app' }
$csdlChinh = if ($cauHinh['DB_NAME']) { $cauHinh['DB_NAME'] } else { 'SmartFactory' }
$csdlTest = if ($cauHinh['DB_NAME_TEST']) { $cauHinh['DB_NAME_TEST'] } else { 'SmartFactory_Test' }
Assert-TenHopLe $login 'login'; Assert-TenHopLe $csdlChinh 'CSDL'; Assert-TenHopLe $csdlTest 'CSDL'

# ---- 2. Tạo login / đồng bộ mật khẩu với .env ----
$cn = Open-KetNoi $May 'master'
Invoke-Lenh $cn @"
DECLARE @sql NVARCHAR(MAX);
IF SUSER_ID(@ten) IS NULL
    SET @sql = N'CREATE LOGIN ' + QUOTENAME(@ten) + N' WITH PASSWORD = ' + QUOTENAME(@mk, N'''')
             + N', CHECK_POLICY = ON, CHECK_EXPIRATION = OFF, DEFAULT_DATABASE = ' + QUOTENAME(@csdl);
ELSE
    SET @sql = N'ALTER LOGIN ' + QUOTENAME(@ten) + N' WITH PASSWORD = ' + QUOTENAME(@mk, N'''');
EXEC (@sql);
"@ @{ '@ten' = $login; '@mk' = $cauHinh['DB_PASSWORD']; '@csdl' = $csdlChinh }
Write-Host "== Login SQL '$login' đã sẵn sàng (mật khẩu lấy từ backend/.env)"

# ---- 3. Cấp quyền tối thiểu trên các CSDL đang có ----
foreach ($ten in @($csdlChinh, $csdlTest)) {
    $co = $cn.CreateCommand(); $co.CommandText = 'SELECT DB_ID(@n)'; [void]$co.Parameters.AddWithValue('@n', $ten)
    if ($co.ExecuteScalar() -is [DBNull]) { Write-Host "-- Chưa có CSDL $ten (bỏ qua; npm run db:test sẽ tạo và cấp quyền)"; continue }
    $cn.ChangeDatabase($ten)
    [void](Grant-QuyenUngDung $cn $login)
    Write-Host "== Cấp quyền đọc/ghi/EXECUTE trên $ten"
    $cn.ChangeDatabase('master')
}
$cn.Close()
Write-Host '== Xong. Kiểm tra: cd backend; npm test'
