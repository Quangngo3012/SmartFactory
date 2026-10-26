# Hàm dùng chung cho chay-sql.ps1 và tao-login.ps1 (dot-source: . "$PSScriptRoot\_chung.ps1").
# Dùng System.Data.SqlClient có sẵn trong Windows PowerShell 5.1 — KHÔNG cần sqlcmd / ODBC Driver 17
# (máy dev hiện thiếu ODBC Driver 17 nên sqlcmd 17 báo "Data source name not found").

$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$Script:ThuMucGoc = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$Script:FileEnv = Join-Path $ThuMucGoc 'backend\.env'

# Đọc backend/.env thành hashtable (bỏ dòng trống, dòng chú thích #)
function Read-EnvFile([string]$duongDan) {
    $kq = @{}
    if (Test-Path $duongDan) {
        foreach ($dong in [IO.File]::ReadAllLines($duongDan)) {
            if ($dong -match '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$') { $kq[$Matches[1]] = $Matches[2] }
        }
    }
    return $kq
}

# Tên CSDL / login chỉ cho chữ, số, gạch dưới → ghép vào câu lệnh DDL an toàn (cùng với QUOTENAME phía SQL)
function Assert-TenHopLe([string]$ten, [string]$loai) {
    if ($ten -notmatch '^[A-Za-z0-9_]{1,100}$') { throw "Tên $loai không hợp lệ: '$ten' (chỉ chữ, số, gạch dưới)" }
}

# Mở kết nối bằng tài khoản Windows đang đăng nhập (cần quyền sysadmin trên .\SQLEXPRESS)
function Open-KetNoi([string]$may, [string]$csdl) {
    $cn = New-Object System.Data.SqlClient.SqlConnection "Server=$may;Database=$csdl;Integrated Security=True;Connect Timeout=10"
    $cn.Open()
    return $cn
}

function Invoke-Lenh($cn, [string]$sql, [hashtable]$thamSo = @{}) {
    $cmd = $cn.CreateCommand()
    $cmd.CommandText = $sql
    $cmd.CommandTimeout = 300
    foreach ($k in $thamSo.Keys) { [void]$cmd.Parameters.AddWithValue($k, $thamSo[$k]) }
    [void]$cmd.ExecuteNonQuery()
}

# Cấp quyền tối thiểu cho login của ứng dụng trên một CSDL (SRS D2): đọc + ghi dữ liệu + gọi hàm / thủ tục.
# Không cấp db_owner / DDL → ứng dụng không tự sửa được cấu trúc bảng.
function Grant-QuyenUngDung($cn, [string]$login) {
    Assert-TenHopLe $login 'login'
    $sql = @"
IF SUSER_ID(N'$login') IS NULL BEGIN SELECT CAST(0 AS bit) AS daCap; RETURN; END;
IF DATABASE_PRINCIPAL_ID(N'$login') IS NULL CREATE USER [$login] FOR LOGIN [$login];
ALTER ROLE db_datareader ADD MEMBER [$login];
ALTER ROLE db_datawriter ADD MEMBER [$login];
GRANT EXECUTE TO [$login];
SELECT CAST(1 AS bit) AS daCap;
"@
    $cmd = $cn.CreateCommand(); $cmd.CommandText = $sql
    return [bool]$cmd.ExecuteScalar()
}
