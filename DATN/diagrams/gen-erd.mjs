// Sinh ERD (Mermaid) + Từ điển dữ liệu (Markdown) từ CSDL SQL Server THẬT — không vẽ tay,
// nên sơ đồ luôn khớp với schema.sql đã chạy.
//
//   node DATN/diagrams/gen-erd.mjs
//
// Đọc catalog của database QLSX_XuongGT (.\SQLEXPRESS), ghi ra:
//   DATN/diagrams/erd-*.mmd           — 1 sơ đồ tổng quát (chỉ khoá) + 4 sơ đồ theo phân hệ (đủ cột)
//   DATN/M0-tu-dien-du-lieu.md        — bảng mô tả từng cột cho chương thiết kế CSDL
// Ý nghĩa cột lấy từ chú thích `--` trong schema.sql, thiếu thì tra bảng Y_NGHIA bên dưới.

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const DATN = path.join(DIR, '..');

// Máy dev thiếu ODBC Driver 17 → sqlcmd hỏng (DATABASE.md mục 0). Đọc catalog bằng System.Data.SqlClient có sẵn trong Windows
// (cùng cách sql/chay-sql.ps1, đăng nhập Windows). Câu truy vấn đi qua biến môi trường → không phải thoát dấu nháy cho PowerShell.
// Bọc FOR JSON trong SELECT (…) → trả MỘT ô NVARCHAR(MAX), không bị cắt thành nhiều dòng 2033 ký tự.
const PS_DOC_JSON = `
$cn = New-Object System.Data.SqlClient.SqlConnection 'Server=.\\SQLEXPRESS;Database=QLSX_XuongGT;Integrated Security=True'
$cn.Open(); $cmd = $cn.CreateCommand(); $cmd.CommandText = $env:GEN_ERD_SQL
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$kq = $cmd.ExecuteScalar(); $cn.Close()
if ($kq -is [DBNull]) { '[]' } else { $kq }`;
const sql = (q) => {
  const out = execFileSync('powershell', ['-NoProfile', '-NonInteractive', '-Command', PS_DOC_JSON], {
    encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, env: { ...process.env, GEN_ERD_SQL: `SET NOCOUNT ON; SELECT (${q}) AS j` },
  });
  return JSON.parse(out.trim() || '[]');
};

const cot = sql(`
SELECT t.name AS bang, c.name AS cot, c.column_id AS stt, ty.name AS kieu, c.max_length, c.precision, c.scale,
       c.is_nullable AS coNull, c.is_identity AS tuTang,
       CAST(CASE WHEN EXISTS (SELECT 1 FROM sys.index_columns ic JOIN sys.indexes i ON i.object_id = ic.object_id AND i.index_id = ic.index_id
             WHERE i.is_primary_key = 1 AND ic.object_id = c.object_id AND ic.column_id = c.column_id) THEN 1 ELSE 0 END AS bit) AS laPK,
       CAST(CASE WHEN EXISTS (SELECT 1 FROM sys.indexes i JOIN sys.index_columns ic ON i.object_id = ic.object_id AND i.index_id = ic.index_id
             WHERE i.is_unique = 1 AND i.is_primary_key = 0 AND i.has_filter = 0 AND ic.object_id = c.object_id AND ic.column_id = c.column_id
               AND (SELECT COUNT(*) FROM sys.index_columns x WHERE x.object_id = i.object_id AND x.index_id = i.index_id) = 1) THEN 1 ELSE 0 END AS bit) AS laUnique,
       dc.definition AS macDinh
FROM sys.tables t JOIN sys.columns c ON c.object_id = t.object_id
JOIN sys.types ty ON ty.user_type_id = c.user_type_id
LEFT JOIN sys.default_constraints dc ON dc.parent_object_id = c.object_id AND dc.parent_column_id = c.column_id
ORDER BY t.name, c.column_id FOR JSON PATH`);

const fk = sql(`
SELECT f.name AS ten, tp.name AS bang, cp.name AS cot, tr.name AS bangThamChieu, cr.name AS cotThamChieu,
       f.delete_referential_action_desc AS khiXoa, cp.is_nullable AS coNull
FROM sys.foreign_keys f
JOIN sys.foreign_key_columns fc ON fc.constraint_object_id = f.object_id
JOIN sys.tables tp ON tp.object_id = fc.parent_object_id
JOIN sys.columns cp ON cp.object_id = fc.parent_object_id AND cp.column_id = fc.parent_column_id
JOIN sys.tables tr ON tr.object_id = fc.referenced_object_id
JOIN sys.columns cr ON cr.object_id = fc.referenced_object_id AND cr.column_id = fc.referenced_column_id
ORDER BY tp.name, cp.column_id FOR JSON PATH`);

const ck = sql(`
SELECT t.name AS bang, k.name AS ten, k.definition AS dieuKien, c.name AS cot
FROM sys.check_constraints k JOIN sys.tables t ON t.object_id = k.parent_object_id
LEFT JOIN sys.columns c ON c.object_id = k.parent_object_id AND c.column_id = k.parent_column_id
ORDER BY t.name, k.name FOR JSON PATH`);

const ux = sql(`
SELECT t.name AS bang, i.name AS ten, i.filter_definition AS dieuKienLoc,
       STRING_AGG(c.name, ', ') WITHIN GROUP (ORDER BY ic.key_ordinal) AS cacCot
FROM sys.indexes i JOIN sys.tables t ON t.object_id = i.object_id
JOIN sys.index_columns ic ON ic.object_id = i.object_id AND ic.index_id = i.index_id
JOIN sys.columns c ON c.object_id = ic.object_id AND c.column_id = ic.column_id
WHERE i.is_unique = 1 AND i.is_primary_key = 0
GROUP BY t.name, i.name, i.filter_definition FOR JSON PATH`);

// ── Ý nghĩa cột: chú thích trong schema.sql ────────────────────────────────
const chuThich = {};
{
  let bang = null;
  for (const dong of fs.readFileSync(path.join(DATN, 'sql', 'schema.sql'), 'utf8').split(/\r?\n/)) {
    const m = dong.match(/^CREATE TABLE dbo\.(\w+)/);
    if (m) { bang = m[1]; continue; }
    if (/^\);/.test(dong)) { bang = null; continue; }
    const c = bang && dong.match(/^\s{4}(\w+)\s+(INT|NVARCHAR|DECIMAL|DATETIME2|DATE|BIT)\b.*?--\s*(.+)$/);
    if (c) chuThich[`${bang}.${c[1]}`] = c[3].trim();
  }
}
// Cột chung / cột không có chú thích
const Y_NGHIA = {
  Id: 'Khoá chính, tự tăng', createdAt: 'Thời điểm tạo bản ghi', updatedAt: 'Thời điểm cập nhật gần nhất',
  trangThai: 'Trạng thái', ghiChu: 'Ghi chú', moTa: 'Mô tả', diaChi: 'Địa chỉ', email: 'Email', soDienThoai: 'Số điện thoại',
  maNhanVien: 'Mã nhân viên (đăng nhập hiển thị)', hoTen: 'Họ và tên', matKhau: 'Mật khẩu', vaiTro: 'Vai trò phân quyền',
  maHangHoa: 'Mã hàng hoá', tenHangHoa: 'Tên hàng hoá', loaiHangHoa: 'Loại: vật tư / bán thành phẩm / thành phẩm',
  quyCach: 'Quy cách', toSanXuatId: 'Tổ sản xuất phụ trách', tonToiThieu: 'Mức tồn tối thiểu để cảnh báo',
  maKho: 'Mã kho', tenKho: 'Tên kho', maDoiTac: 'Mã đối tác', tenDoiTac: 'Tên đối tác', loaiDoiTac: 'Loại: nhà cung cấp / đại lý / khách lẻ',
  maTo: 'Mã tổ sản xuất', tenTo: 'Tên tổ sản xuất', tenCongTy: 'Tên công ty (in trên phiếu)', maSoThue: 'Mã số thuế',
  website: 'Website', nguoiCapNhat: 'Người cập nhật gần nhất', thanhPhamId: 'Thành phẩm / bán thành phẩm được định mức',
  ngayHieuLuc: 'Ngày BOM bắt đầu hiệu lực', bomId: 'BOM chứa dòng này', vatTuId: 'Vật tư', soLuong: 'Số lượng',
  haoHut_PhanTram: 'Tỷ lệ hao hụt (%)', maKeHoach: 'Mã kế hoạch', ngayLap: 'Ngày lập', nguoiLap: 'Người lập',
  nguoiDuyet: 'Người duyệt', ngayDuyet: 'Ngày duyệt', keHoachId: 'Kế hoạch sản xuất', soLuongSanXuat: 'Số lượng cần sản xuất',
  tongCanThiet: 'Tổng nhu cầu (đã làm tròn theo ĐVT)', tonKhoHienTai: 'Tồn vật lý lúc lập', daCamKet: 'Đã cam kết cho KH khác đang mở',
  tonKhaDung: 'Tồn khả dụng = tồn − đã cam kết', cap: 'Cấp bóc tách: CAP_1 / NVL_GOC', maLenh: 'Mã lệnh sản xuất',
  ngayPhatLenh: 'Ngày phát lệnh', ngayYeuCau: 'Ngày yêu cầu hoàn thành', nguoiPhatLenh: 'Người phát lệnh', lenhId: 'Lệnh sản xuất',
  sanPhamId: 'Sản phẩm cần làm', soLuongYeuCau: 'Số lượng yêu cầu', maPhieu: 'Mã phiếu (tự sinh)', loaiPhieu: 'Loại phiếu',
  nguoiThucHien: 'Người thực hiện', ngayThucHien: 'Ngày thực hiện', phieuId: 'Phiếu chứa dòng này', hangHoaId: 'Hàng hoá',
  viTri: 'Vị trí kho', phieuThamChieu: 'Tham chiếu tự do (mã chứng từ, link)', loaiGiaoDich: 'NHAP / XUAT',
  loaiTon: 'Ô tồn: THUONG / CACH_LY', soLuongGiaoDich: 'Số lượng giao dịch (luôn dương)', ngayGiaoDich: 'Ngày giao dịch',
  dienGiai: 'Diễn giải', ngay: 'Ngày lập phiếu', nguoiDeNghi: 'Người đề nghị', khoXuatId: 'Kho xuất',
  khoNhapId: 'Kho nhập (điều chuyển)', lyDo: 'Lý do', phuongTienVC: 'Phương tiện vận chuyển', benChiuPhiVC: 'Bên chịu phí vận chuyển',
  nguoiTao: 'Người tạo phiếu', maHang: 'Mã hàng (lưu lại lúc lập phiếu)', tenHang: 'Tên hàng (lưu lại lúc lập phiếu)',
  dvt: 'Đơn vị tính (lưu lại lúc lập phiếu)', slCan: 'Số lượng đề nghị', thucXuat: 'Số lượng thực xuất/nhập (0 = dùng slCan)',
  maKiemTra: 'Mã phiếu kiểm tra', loaiKiemDinh: 'Loại kiểm định', hinhThucKiem: 'Kiểm toàn bộ / xác suất', nguoiKiem: 'Người kiểm',
  lenhSanXuatId: 'Lệnh SX được nghiệm thu (chỉ ĐẦU RA)', phieuDeNghiId: 'Phiếu đề nghị được kiểm', nhaCungCapId: 'Nhà cung cấp (khi trả NCC)',
  ketQua: 'Kết luận kiểm tra', daGhiKho: 'Đã sinh phiếu kho → khoá phiếu', kiemTraId: 'Phiếu kiểm tra', soLuongKiemTra: 'Số lượng kiểm',
  soLuongDat: 'Số lượng đạt', soLuongSuaLai: 'Số lượng trả về sửa lại', soLuongHuy: 'Số lượng huỷ', soLuongTraNCC: 'Số lượng trả nhà cung cấp',
  soLuongLoi: 'Tổng lỗi = sửa lại + huỷ + trả NCC', loaiLoi: 'Mô tả loại lỗi', phieuNhapXuatId: 'Phiếu kho do QC sinh ra',
  logo: 'Logo (URL hoặc base64)', doiTac: 'Tên đối tác (chuỗi tự do)', donGia: 'Đơn giá theo đơn vị tồn',
  soLuongMua: 'Số lượng theo đơn vị mua', donViMua: 'Đơn vị mua', donGiaMua: 'Đơn giá theo đơn vị mua', quyCachLo: 'Quy cách lô / NCC',
  donViTinh: 'Đơn vị tính tồn kho', giaVon: 'Giá vốn định mức', kieuQuyDoi: 'Kiểu quy đổi đơn vị mua', heSoQuyDoi: 'Hệ số quy đổi (CO_DINH)',
  soLuongLo: 'Cỡ lô (khi kiểm xác suất)',
  loai: 'Loại mã = tiền tố (KHSX, LS, PDNX…)', tenSequence: 'Tên SEQUENCE cấp số cho loại mã này',
  doDai: 'Số chữ số phần số (đệm 0 bên trái)', bang: 'Bảng chứa mã (để đồng bộ khi chuyển dữ liệu)', cot: 'Cột chứa mã',
};
// Mô tả chuẩn trước, chú thích trong schema.sql (thường là lưu ý nghiệp vụ) bổ sung trong ngoặc
const yNghia = (b, c) => {
  const ct = chuThich[`${b}.${c}`], chuan = Y_NGHIA[c];
  return chuan && ct ? `${chuan} (${ct})` : chuan || ct || '';
};

// ── Gom theo bảng ─────────────────────────────────────────────────────────
const bangs = {};
for (const c of cot) (bangs[c.bang] ||= { cot: [], fk: [], ck: [], ux: [] }).cot.push(c);
for (const f of fk) bangs[f.bang].fk.push(f);
for (const k of ck) bangs[k.bang].ck.push(k);
for (const u of ux) bangs[u.bang].ux.push(u);
const laFK = (b, c) => bangs[b].fk.some((f) => f.cot === c);

const kieuDayDu = (c) => {
  const t = c.kieu.toUpperCase();
  if (t === 'NVARCHAR') return c.max_length === -1 ? 'NVARCHAR(MAX)' : `NVARCHAR(${c.max_length / 2})`;
  if (t === 'DECIMAL') return `DECIMAL(${c.precision},${c.scale})`;
  return t;
};
// Mermaid không cho dấu phẩy trong kiểu → DECIMAL(18,4) viết DECIMAL
const kieuMermaid = (c) => kieuDayDu(c).replace(/\(\d+,\d+\)/, '');
const khoa = (b, c) => [c.laPK && 'PK', laFK(b, c.cot) && 'FK', c.laUnique && !c.laPK && 'UK'].filter(Boolean).join(', ');
const catNgan = (s, n = 38) => (s.length > n ? s.slice(0, n - 1) + '…' : s).replace(/"/g, "'");

// ── ERD Mermaid ───────────────────────────────────────────────────────────
const quanHe = (f) => {
  const duyNhat = bangs[f.bang].cot.find((c) => c.cot === f.cot)?.laUnique;
  const motPhia = f.coNull ? '|o' : '||';
  const nhieuPhia = duyNhat ? 'o|' : 'o{';
  return `  ${f.bangThamChieu} ${motPhia}--${nhieuPhia} ${f.bang} : "${f.cot}"`;
};

const veERD = (tieuDe, dsBang, { chiKhoa = false, phu = [] } = {}) => {
  const dong = ['---', `title: ${tieuDe}`, '---', 'erDiagram'];
  const tatCa = [...dsBang, ...phu.filter((p) => !dsBang.includes(p))];
  for (const b of tatCa) {
    const laPhu = !dsBang.includes(b);
    dong.push(`  ${b} {`);
    for (const c of bangs[b].cot) {
      const k = khoa(b, c);
      // Bảng phụ (thuộc phân hệ khác): chỉ hiện khoá + cột tên để nhận diện
      if ((chiKhoa || laPhu) && !k && !/^(ma|ten)[A-Z]|^hoTen$/.test(c.cot)) continue;
      if (laPhu && k === 'FK') continue;
      const yn = chiKhoa || laPhu ? '' : yNghia(b, c.cot);
      dong.push(`    ${kieuMermaid(c)} ${c.cot}${k ? ' ' + k : ''}${yn ? ` "${catNgan(yn)}"` : ''}`);
    }
    dong.push('  }');
  }
  for (const f of fk) {
    const trong = tatCa.includes(f.bang) && tatCa.includes(f.bangThamChieu);
    const coBangChinh = dsBang.includes(f.bang) || dsBang.includes(f.bangThamChieu);
    if (trong && coBangChinh) dong.push(quanHe(f));
  }
  return dong.join('\n') + '\n';
};

const PHAN_HE = [
  ['erd-1-danh-muc', 'ERD phân hệ Danh mục & Người dùng',
    ['NguoiDung', 'HangHoa', 'Kho', 'DoiTac', 'ToSanXuat', 'CauHinhHeThong'], []],
  ['erd-2-bom-ke-hoach', 'ERD phân hệ Định mức BOM & Kế hoạch sản xuất',
    ['DinhMucBOM', 'DinhMucBOM_ChiTiet', 'KeHoachSanXuat', 'KHSX_ThanhPham', 'KHSX_VatTu', 'KHSX_NhuCau'], ['HangHoa', 'NguoiDung']],
  ['erd-3-lenh-sx-qc', 'ERD phân hệ Lệnh sản xuất & Kiểm tra chất lượng',
    ['LenhSanXuat', 'LenhSX_SanPham', 'KiemTraChatLuong', 'QC_ChiTiet', 'QC_PhieuKhoSinhRa'],
    ['KeHoachSanXuat', 'HangHoa', 'NguoiDung', 'PhieuDeNghi', 'DoiTac', 'PhieuNhapXuat']],
  ['erd-4-kho', 'ERD phân hệ Kho, Nhập – Xuất & Phiếu đề nghị',
    ['PhieuNhapXuat', 'PhieuNhapXuat_ChiTiet', 'TonKho', 'TheKho', 'PhieuDeNghi', 'PhieuDeNghi_ChiTiet'], ['HangHoa', 'NguoiDung']],
];

const tatCaBang = Object.keys(bangs).sort();
// ERD tổng quát: chỉ tên bảng + quan hệ, mỗi cặp bảng 1 đường; bỏ các FK tới NguoiDung
// (bảng chứng từ nào cũng có người tạo/duyệt/thực hiện → vẽ ra rối mà không thêm thông tin)
{
  // direction LR: HangHoa có rất nhiều bảng con → xếp dọc cho vừa trang A4 đứng
  const dong = ['---', `title: Sơ đồ quan hệ tổng quát — ${tatCaBang.length} bảng (cột chi tiết xem ERD từng phân hệ)`,
    '---', 'erDiagram', '  direction LR'];
  const daVe = new Set();
  for (const f of fk) {
    if (f.bangThamChieu === 'NguoiDung') continue;
    const cap = `${f.bangThamChieu}>${f.bang}`;
    if (daVe.has(cap)) continue;
    daVe.add(cap);
    const duyNhat = bangs[f.bang].cot.find((c) => c.cot === f.cot)?.laUnique;
    dong.push(`  ${f.bangThamChieu} ${f.coNull ? '|o' : '||'}--${duyNhat ? 'o|' : 'o{'} ${f.bang} : "${f.cot}"`);
  }
  for (const b of tatCaBang) if (![...daVe].some((c) => c.split('>').includes(b))) dong.push(`  ${b}`);
  fs.writeFileSync(path.join(DIR, 'erd-0-tong-quat.mmd'), dong.join('\n') + '\n');
}
for (const [ten, tieuDe, ds, phu] of PHAN_HE) fs.writeFileSync(path.join(DIR, `${ten}.mmd`), veERD(tieuDe, ds, { phu }));

// ── Từ điển dữ liệu ───────────────────────────────────────────────────────
const md = [];
md.push('# Từ điển dữ liệu — CSDL `QLSX_XuongGT` (SQL Server)', '');
md.push(`> **Sinh tự động** từ catalog SQL Server bằng \`DATN/diagrams/gen-erd.mjs\` — không sửa tay; sửa \`sql/schema.sql\` rồi chạy lại.`);
md.push(`> ${tatCaBang.length} bảng · ${fk.length} khoá ngoại · ${ck.length} ràng buộc CHECK · ${ux.length} ràng buộc UNIQUE.`, '');
md.push('Ký hiệu cột **Khoá**: PK = khoá chính · FK = khoá ngoại · UK = duy nhất.', '');
let soBang = 0;
for (const [, , ds] of [['', '', tatCaBang.filter((b) => !PHAN_HE.some((p) => p[2].includes(b)))], ...PHAN_HE.map((p) => [p[0], p[1], p[2]])]) {
  for (const b of ds) {
    const t = bangs[b];
    soBang++;
    md.push(`## ${soBang}. Bảng \`${b}\``, '');
    md.push('| # | Cột | Kiểu dữ liệu | NULL | Khoá | Mặc định | Ý nghĩa |', '|---|---|---|:-:|:-:|---|---|');
    for (const c of t.cot) {
      const fkCot = t.fk.find((f) => f.cot === c.cot);
      const yn = [yNghia(b, c.cot), fkCot && `→ \`${fkCot.bangThamChieu}.${fkCot.cotThamChieu}\`${fkCot.khiXoa === 'CASCADE' ? ' (xoá theo)' : ''}`]
        .filter(Boolean).join(' ');
      let md0 = c.macDinh || '';
      while (/^\(.*\)$/.test(md0)) md0 = md0.slice(1, -1); // bỏ ngoặc bao ngoài: ((0)) → 0
      md0 = md0.replace(/^N'/, "'");
      md.push(`| ${c.stt} | \`${c.cot}\` | ${kieuDayDu(c)}${c.tuTang ? ' IDENTITY' : ''} | ${c.coNull ? '✓' : ''} | ${khoa(b, c)} | ${md0 ? '`' + md0 + '`' : ''} | ${yn.replace(/\|/g, '\\|')} |`);
    }
    const rb = [
      ...t.ck.map((k) => `- \`${k.ten}\`: \`${k.dieuKien.replace(/\[|\]/g, '')}\``),
      ...t.ux.map((u) => `- \`${u.ten}\`: UNIQUE (${u.cacCot})${u.dieuKienLoc ? ` khi \`${u.dieuKienLoc.replace(/\[|\]/g, '')}\`` : ''}`),
    ];
    if (rb.length) md.push('', '**Ràng buộc:**', ...rb);
    md.push('');
  }
}
fs.writeFileSync(path.join(DATN, 'M0-tu-dien-du-lieu.md'), md.join('\n'));
console.log(`Bảng ${tatCaBang.length}, FK ${fk.length}, CHECK ${ck.length}, UNIQUE ${ux.length}, chú thích từ schema.sql: ${Object.keys(chuThich).length}`);
console.log('Đã ghi erd-0..4 *.mmd + M0-tu-dien-du-lieu.md');
