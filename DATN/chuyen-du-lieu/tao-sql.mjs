/* ============================================================
   Chuyển dữ liệu thật: snapshot/mongo.json → snapshot/du-lieu-that.sql
   (Bước trích MongoDB → snapshot/mongo.json đã làm xong và gỡ script khỏi repo 16/11 — M8 mục 8)
   ------------------------------------------------------------
   Chạy:  node DATN/chuyen-du-lieu/tao-sql.mjs        (chỉ sinh file + in báo cáo, KHÔNG đụng CSDL)
   Nạp:   cd backend && npm run db:demo:that          (sinh lại file rồi tạo lại CSDL SmartFactory từ đầu)

   Phạm vi (SV chốt 04/11 + 09/11/2026): danh mục + BOM + tồn kho hiện tại. KHÔNG chuyển người dùng
   (giữ 5 tài khoản demo), chứng từ, thẻ kho cũ.

   Tồn kho: ghi thành MỘT phiếu NHAP_KHAC "tồn đầu kỳ" — TonKho, phiếu và TheKho khớp nhau, nên thẻ kho và
   báo cáo Nhập–Xuất–Tồn có điểm xuất phát, mã phiếu sau đó nối tiếp (sp_DongBoSequence). Quy tắc riêng:
   - Dòng tồn = 0 vẫn giữ trong TonKho (khớp danh sách app thật) nhưng không sinh phiếu / thẻ kho (CHECK > 0).
   - Bản trùng mã đã bỏ mà có tồn: bằng đúng tồn của bản giữ lại → coi là nhập trùng, KHÔNG cộng dồn;
       khác nhau → lỗi nặng (không đoán được số đúng).
   - Có tồn CÁCH LY → lỗi nặng: ô này phải đi cùng phiếu trả lại + QC, chưa chuyển được.

   Quy tắc chuyển (lỗi nặng → dừng, thoát mã 1, không sinh file):
   - Bỏ rác kiểm thử: mã bắt đầu "UAT" (script UAT của app thật tạo trên CSDL thật, không dọn) + BOM của chúng.
       Vật tư UAT nằm trong BOM thật → báo lỗi nặng (mồ côi) chứ không lặng lẽ bỏ dòng.
   - Mã hàng trùng khi KHÔNG phân biệt hoa thường (SQL Server dùng Vietnamese_CI_AS, Mongo phân biệt):
       giữ bản đang dùng trong BOM, không có thì bản tạo sớm nhất; bỏ các bản còn lại (in ra). Nhiều bản
       cùng nằm trong BOM → lỗi nặng, phải gộp tay ở app thật.
   - HangHoa.toSanXuat là chuỗi tự do → tra tổ theo mã hoặc tên (không phân biệt hoa thường, bỏ khoảng trắng thừa);
       không khớp → tạo tổ mới ở trạng thái NGỪNG dùng để không mất dữ liệu (M3 mục 7).
   - BOM có dòng trùng vật tư: cùng hao hụt → gộp cộng dồn (bóc tách ra cùng kết quả); khác hao hụt → giữ nguyên, cảnh báo.
   - Số lượng làm tròn 4 số lẻ (DECIMAL(18,4)); làm tròn ra 0 → lỗi nặng.
   - Mồ côi (BOM trỏ tới mã không có), quá độ dài cột, giá trị ngoài CHECK, vòng lặp BOM,
     > 1 BOM đang dùng cho một thành phẩm (UX_BOM_MotBanHieuLuc) → lỗi nặng.
   ============================================================ */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const THU_MUC = path.join(path.dirname(fileURLToPath(import.meta.url)), 'snapshot');
const VAO = path.join(THU_MUC, 'mongo.json');
const RA = path.join(THU_MUC, 'du-lieu-that.sql');
const MAT_KHAU_DEMO = '$2b$10$WtMe65F2NMTShEQfxIoJQ.UPmH/ccvErFr2.5BHy2lQcldBJuW9DS';   // Demo@2026 — giống sample_data.sql

if (!fs.existsSync(VAO)) {
  console.error(`!! Chưa có ${path.relative(process.cwd(), VAO)} — bản trích dữ liệu thật chỉ có trên máy SV (M8 mục 8). Dùng dữ liệu mẫu: npm run db:demo`);
  process.exit(1);
}
const goc = JSON.parse(fs.readFileSync(VAO, 'utf8'));
const loiNang = [];
const canhBao = [];

/* ---------- Tiện ích ---------- */
const chuan = (s) => String(s ?? '').normalize('NFC').trim().replace(/\s+/g, ' ');
const khoaSoSanh = (s) => chuan(s).toLocaleLowerCase('vi');
const r4 = (n) => Math.round(Number(n || 0) * 10000) / 10000;
const sqlChuoi = (s, toiDa, ten) => {
  const v = chuan(s);
  if (toiDa && v.length > toiDa) loiNang.push(`${ten} dài ${v.length} > ${toiDa} ký tự: "${v}"`);
  return `N'${v.replace(/'/g, "''")}'`;
};
const sqlChuoiHoacNull = (s, toiDa, ten) => (chuan(s) ? sqlChuoi(s, toiDa, ten) : 'NULL');
const sqlSo = (n) => String(r4(n));
const sqlBit = (b) => (b === false ? '0' : '1');
// Mongo lưu UTC; CSDL đồ án lưu giờ địa phương +07:00 (config/db.js, useUTC false)
const sqlNgay = (d) => {
  if (!d) return 'SYSDATETIME()';
  const t = new Date(new Date(d).getTime() + 7 * 3600 * 1000);
  return `'${t.toISOString().slice(0, 23)}'`;
};
const chiaLo = (dong, co = 500) => Array.from({ length: Math.ceil(dong.length / co) }, (_, i) => dong.slice(i * co, (i + 1) * co));
const insert = (dauLenh, dong) => chiaLo(dong).map((lo) => `${dauLenh} VALUES\n ${lo.join(',\n ')};`).join('\n');
const kiemEnum = (v, cho, ten) => { if (!cho.includes(v)) loiNang.push(`${ten} = "${v}" không thuộc ${cho.join('/')}`); return v; };

/* ---------- Tổ sản xuất ---------- */
const to = goc.toSanXuat.map((t) => ({ maTo: chuan(t.maTo), tenTo: chuan(t.tenTo), moTa: t.moTa, trangThai: t.trangThai, tao: t.createdAt, sua: t.updatedAt }));
const timTo = (s) => {
  const k = khoaSoSanh(s);
  if (!k) return null;
  let t = to.find((x) => khoaSoSanh(x.maTo) === k || khoaSoSanh(x.tenTo) === k);
  if (!t) {   // tên tổ cũ không khớp danh mục → tạo tổ ngừng dùng, Quản trị gộp tay sau
    t = { maTo: `TO-CU-${String(to.filter((x) => x.taoMoi).length + 1).padStart(2, '0')}`, tenTo: chuan(s), moTa: 'Tạo khi chuyển dữ liệu — tên tổ cũ không khớp danh mục', trangThai: false, taoMoi: true };
    to.push(t);
    canhBao.push(`Tổ "${chuan(s)}" không có trong danh mục → tạo ${t.maTo} (ngừng dùng)`);
  }
  return t;
};

/* ---------- Hàng hoá: bỏ rác kiểm thử UAT, bỏ bản trùng mã (không phân biệt hoa thường) ---------- */
// Script UAT của app thật (13/05/2026) tạo mã UATVT-… / UATTP-… + 1 BOM ngay trên CSDL thật rồi không dọn
const laRacUAT = (h) => /^UAT/i.test(chuan(h.maHangHoa));
const racUAT = goc.hangHoa.filter(laRacUAT);
const idRacUAT = new Set(racUAT.map((h) => h._id));
const bomRacUAT = goc.bom.filter((b) => idRacUAT.has(b.thanhPhamId));
const dungTrongBOM = new Set(goc.bom.flatMap((b) => [b.thanhPhamId, ...(b.danhSachVatTu || []).map((v) => v.vatTuId)]));
const nhomMa = new Map();
for (const h of goc.hangHoa.filter((x) => !laRacUAT(x))) {
  const k = khoaSoSanh(h.maHangHoa);
  nhomMa.set(k, [...(nhomMa.get(k) || []), h]);
}
const boQua = [];
const hangGiu = [];
for (const nhom of nhomMa.values()) {
  if (nhom.length === 1) { hangGiu.push(nhom[0]); continue; }
  const trongBOM = nhom.filter((h) => dungTrongBOM.has(h._id));
  if (trongBOM.length > 1) {
    loiNang.push(`Mã ${nhom.map((h) => h.maHangHoa).join(' / ')} trùng nhau và ${trongBOM.length} bản cùng nằm trong BOM → gộp tay ở app thật trước`);
    continue;
  }
  const giu = trongBOM[0] || [...nhom].sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)))[0];
  hangGiu.push(giu);
  for (const h of nhom.filter((x) => x !== giu)) boQua.push({ bo: h, giu });
}
hangGiu.sort((a, b) => chuan(a.maHangHoa).localeCompare(chuan(b.maHangHoa), 'vi'));
const idHang = new Map(hangGiu.map((h, i) => [h._id, i + 1]));
const hangTheoMongo = new Map(goc.hangHoa.map((h) => [h._id, h]));
const maCua = (id) => hangTheoMongo.get(id)?.maHangHoa ?? id;

/* ---------- BOM ---------- */
const bomGiu = [];
for (const b of goc.bom.filter((x) => !bomRacUAT.includes(x))) {
  const tp = idHang.get(b.thanhPhamId);
  if (!tp) { loiNang.push(`BOM ${b._id}: thành phẩm ${maCua(b.thanhPhamId)} không có trong danh mục (hoặc là bản trùng đã bỏ)`); continue; }
  const dong = [];
  for (const v of b.danhSachVatTu || []) {
    const vt = idHang.get(v.vatTuId);
    if (!vt) { loiNang.push(`BOM ${maCua(b.thanhPhamId)}: vật tư ${maCua(v.vatTuId)} không có trong danh mục`); continue; }
    if (vt === tp) { loiNang.push(`BOM ${maCua(b.thanhPhamId)} tự chứa chính nó`); continue; }
    const soLuong = r4(v.soLuong);
    const haoHut = Math.round(Number(v.haoHut_PhanTram || 0) * 100) / 100;
    if (!(soLuong > 0)) loiNang.push(`BOM ${maCua(b.thanhPhamId)}: vật tư ${maCua(v.vatTuId)} số lượng ${v.soLuong} → ${soLuong} sau làm tròn 4 số lẻ`);
    else if (soLuong !== Number(v.soLuong)) canhBao.push(`BOM ${maCua(b.thanhPhamId)}: ${maCua(v.vatTuId)} làm tròn ${v.soLuong} → ${soLuong}`);
    if (haoHut < 0 || haoHut > 100) loiNang.push(`BOM ${maCua(b.thanhPhamId)}: hao hụt ${haoHut}% ngoài 0–100`);
    const trung = dong.find((x) => x.vt === vt);
    if (trung && trung.haoHut === haoHut) {
      canhBao.push(`BOM ${maCua(b.thanhPhamId)}: gộp 2 dòng ${maCua(v.vatTuId)} (${trung.soLuong} + ${soLuong})`);
      trung.soLuong = r4(trung.soLuong + soLuong);
    } else {
      if (trung) canhBao.push(`BOM ${maCua(b.thanhPhamId)}: 2 dòng ${maCua(v.vatTuId)} khác hao hụt → giữ cả hai`);
      dong.push({ vt, soLuong, haoHut });
    }
  }
  bomGiu.push({ b, tp, trangThai: kiemEnum(b.trangThai || 'DANG_SU_DUNG', ['DANG_SU_DUNG', 'NGUNG_SU_DUNG'], 'BOM.trangThai'), dong });
}
bomGiu.sort((a, c) => chuan(hangGiu[a.tp - 1].maHangHoa).localeCompare(chuan(hangGiu[c.tp - 1].maHangHoa), 'vi'));

// Một thành phẩm chỉ một BOM đang dùng (UX_BOM_MotBanHieuLuc)
const demDangDung = new Map();
for (const x of bomGiu.filter((x) => x.trangThai === 'DANG_SU_DUNG')) demDangDung.set(x.tp, (demDangDung.get(x.tp) || 0) + 1);
for (const [tp, n] of demDangDung) if (n > 1) loiNang.push(`Thành phẩm ${hangGiu[tp - 1].maHangHoa} có ${n} BOM đang dùng`);

// Vòng lặp BOM (bóc tách có chống lặp, nhưng dữ liệu vòng là sai nghiệp vụ → báo để sửa ở app thật)
const con = new Map(bomGiu.filter((x) => x.trangThai === 'DANG_SU_DUNG').map((x) => [x.tp, x.dong.map((d) => d.vt)]));
const mau = new Map();
const duyet = (u, duong) => {
  mau.set(u, 1);
  for (const w of con.get(u) || []) {
    if (mau.get(w) === 1) loiNang.push(`Vòng lặp BOM: ${[...duong, u, w].map((i) => hangGiu[i - 1].maHangHoa).join(' → ')}`);
    else if (!mau.get(w)) duyet(w, [...duong, u]);
  }
  mau.set(u, 2);
};
for (const u of con.keys()) if (!mau.get(u)) duyet(u, []);

/* ---------- Tồn kho hiện tại ---------- */
if (!goc.tonKho) {
  console.error('!! Snapshot chưa có tồn kho (bản trích trước 09/11) — cần bản trích mới (M8 mục 8)');
  process.exit(1);
}
const r2 = (n) => Math.round(Number(n || 0) * 100) / 100;
const tonTheoHang = new Map(goc.tonKho.map((t) => [t.hangHoa, t]));
const tonGiu = [];
const tonBoQua = [];
for (const t of goc.tonKho) {
  const h = hangTheoMongo.get(t.hangHoa);
  if (!h) { loiNang.push(`Tồn kho ${t._id}: hàng hoá ${t.hangHoa} không có trong danh mục`); continue; }
  if (Number(t.soLuongCachLy || 0) > 0) loiNang.push(`${h.maHangHoa} có tồn cách ly ${t.soLuongCachLy} — chưa chuyển được (cần phiếu trả lại + QC)`);
  if (laRacUAT(h)) { tonBoQua.push({ h, t, lyDo: 'rác UAT' }); continue; }
  const id = idHang.get(t.hangHoa);
  if (!id) {   // bản trùng mã đã bỏ ở trên
    const giu = boQua.find((x) => x.bo._id === t.hangHoa).giu;
    const tonBanGiu = Number(tonTheoHang.get(giu._id)?.soLuong || 0);
    if (Number(t.soLuong || 0) > 0 && Number(t.soLuong) !== tonBanGiu) {
      loiNang.push(`"${h.maHangHoa}" tồn ${t.soLuong} khác "${giu.maHangHoa}" tồn ${tonBanGiu} — không đoán được số đúng, gộp tay ở app thật`);
    }
    tonBoQua.push({ h, t, lyDo: `trùng mã, tồn bằng "${giu.maHangHoa}" — không cộng dồn` });
    continue;
  }
  const soLuong = r4(t.soLuong);
  if (soLuong < 0) loiNang.push(`${h.maHangHoa} tồn âm (${t.soLuong})`);
  else if (soLuong !== Number(t.soLuong || 0)) canhBao.push(`${h.maHangHoa}: tồn làm tròn ${t.soLuong} → ${soLuong}`);
  if (Number(t.donGiaBinhQuan || 0) < 0 || Number(t.giaTriTon || 0) < 0) loiNang.push(`${h.maHangHoa} đơn giá / giá trị tồn âm`);
  tonGiu.push({ id, soLuong, donGia: r4(t.donGiaBinhQuan), giaTri: r2(t.giaTriTon), viTri: t.viTri || 'Kho Tổng', tao: t.createdAt, sua: t.updatedAt });
}
tonGiu.sort((a, b) => a.id - b.id);
const tonDuong = tonGiu.filter((t) => t.soLuong > 0);
const tongTon = tonGiu.reduce((s, t) => s + Math.round(t.soLuong * 10000), 0) / 10000;
const capNhatTonCuoi = goc.tonKho.map((t) => String(t.updatedAt)).sort().at(-1);
const NGUOI_THU_KHO = 2;   // tài khoản demo Thủ kho
const MA_PHIEU_TON_DAU = 'PN-0001';
const DIEN_GIAI_TON_DAU = `Tồn đầu kỳ chuyển từ hệ thống cũ (trích ${goc.thoiDiem.slice(0, 10)})`;

/* ---------- Dòng INSERT ---------- */
const dongHang = hangGiu.map((h, i) => {
  const t = timTo(h.toSanXuat);
  return `(${i + 1}, ${sqlChuoi(h.maHangHoa, 50, 'maHangHoa')}, ${sqlChuoi(h.tenHangHoa, 300, 'tenHangHoa')}, '${kiemEnum(h.loaiHangHoa, ['VAT_TU', 'BAN_THANH_PHAM', 'THANH_PHAM'], `${h.maHangHoa}.loaiHangHoa`)}', `
    + `${sqlChuoi(h.donViTinh, 30, 'donViTinh')}, ${sqlChuoi(h.quyCach, 300, 'quyCach')}, ${t ? `@to_${to.indexOf(t)}` : 'NULL'}, `
    + `${sqlSo(h.tonToiThieu)}, ${sqlSo(h.giaVon)}, ${sqlChuoi(h.donViMua, 30, 'donViMua')}, '${kiemEnum(h.kieuQuyDoi || 'KHONG', ['KHONG', 'CO_DINH', 'BIEN_THIEN'], `${h.maHangHoa}.kieuQuyDoi`)}', `
    + `${sqlSo(h.heSoQuyDoi)}, ${sqlNgay(h.createdAt)}, ${sqlNgay(h.updatedAt)})`;
});
for (const h of hangGiu) for (const [ten, gt] of [['tonToiThieu', h.tonToiThieu], ['giaVon', h.giaVon], ['heSoQuyDoi', h.heSoQuyDoi]]) {
  if (Number(gt || 0) < 0) loiNang.push(`${h.maHangHoa}.${ten} âm (${gt})`);
}
const dongTo = to.map((t, i) => `(${sqlChuoi(t.maTo, 20, 'maTo')}, ${sqlChuoi(t.tenTo, 150, 'tenTo')}, ${sqlChuoiHoacNull(t.moTa, 255, 'moTa')}, ${sqlBit(t.trangThai)}, ${sqlNgay(t.tao)}, ${sqlNgay(t.sua)})`);
const dongKho = goc.kho.map((k) => `(${sqlChuoi(String(k.maKho).toUpperCase(), 20, 'maKho')}, ${sqlChuoi(k.tenKho, 150, 'tenKho')}, ${sqlChuoi(k.diaChi, 255, 'diaChi')}, ${sqlChuoi(k.moTa, 255, 'moTa')}, ${sqlBit(k.trangThai)}, ${sqlNgay(k.createdAt)}, ${sqlNgay(k.updatedAt)})`);
const dongDoiTac = goc.doiTac.map((d) => `(${sqlChuoi(d.maDoiTac, 50, 'maDoiTac')}, ${sqlChuoi(d.tenDoiTac, 200, 'tenDoiTac')}, '${kiemEnum(d.loaiDoiTac, ['NCC', 'DAI_LY', 'KHACH_LE'], `${d.maDoiTac}.loaiDoiTac`)}', `
  + `${sqlChuoiHoacNull(d.soDienThoai, 30, 'soDienThoai')}, ${sqlChuoiHoacNull(d.diaChi, 255, 'diaChi')}, ${sqlChuoiHoacNull(d.email, 100, 'email')}, ${sqlChuoiHoacNull(d.ghiChu, 500, 'ghiChu')}, ${sqlBit(d.trangThai)}, ${sqlNgay(d.createdAt)}, ${sqlNgay(d.updatedAt)})`);
const dongBom = bomGiu.map((x, i) => `(${i + 1}, ${x.tp}, ${sqlNgay(x.b.ngayHieuLuc)}, '${x.trangThai}', ${sqlNgay(x.b.createdAt)}, ${sqlNgay(x.b.updatedAt)})`);
const dongBomCT = bomGiu.flatMap((x, i) => x.dong.map((d) => `(${i + 1}, ${d.vt}, ${d.soLuong}, ${d.haoHut})`));
const ch = goc.cauHinh[0] || {};
const dongTon = tonGiu.map((t) => `(${t.id}, ${t.soLuong}, ${t.donGia}, ${t.giaTri}, ${sqlChuoi(t.viTri, 100, 'viTri')}, ${sqlNgay(t.tao)}, ${sqlNgay(t.sua)})`);
const dongPhieuCT = tonDuong.map((t) => `(1, ${t.id}, ${t.soLuong}, ${t.donGia})`);
const dongTheKho = tonDuong.map((t) => `(${t.id}, 1, 'NHAP', ${t.soLuong}, 0, ${t.soLuong}, ${t.donGia}, ${r2(t.soLuong * t.donGia)}, ${sqlChuoi(DIEN_GIAI_TON_DAU)}, ${NGUOI_THU_KHO}, ${sqlNgay(goc.thoiDiem)})`);

// Tổ của tài khoản tổ trưởng demo: tổ May (đúng vai trò mẫu cũ "Tổ trưởng May bọc"), không có thì tổ đang dùng đầu tiên
const toTruong = to.find((t) => khoaSoSanh(t.maTo) === 'may') || to.find((t) => t.trangThai !== false);
if (!toTruong) loiNang.push('Không có tổ đang dùng nào để gắn tài khoản tổ trưởng demo');

/* ---------- Báo cáo ---------- */
const soDongGoc = goc.bom.reduce((s, b) => s + (b.danhSachVatTu || []).length, 0);
console.log(`Nguồn: ${path.relative(process.cwd(), VAO)} — trích lúc ${goc.thoiDiem}`);
console.log(`Hàng hoá : ${goc.hangHoa.length} → ${hangGiu.length}  (bỏ ${racUAT.length} mã rác UAT, ${boQua.length} bản trùng mã)`);
for (const h of racUAT) console.log(`   bỏ "${h.maHangHoa}" ${h.tenHangHoa}  — rác kiểm thử UAT`);
for (const { bo, giu } of boQua) console.log(`   bỏ "${bo.maHangHoa}" ${bo.tenHangHoa}  — giữ "${giu.maHangHoa}" ${giu.tenHangHoa}`);
console.log(`BOM      : ${goc.bom.length} → ${bomGiu.length}  (bỏ ${bomRacUAT.length} BOM rác UAT)   dòng vật tư ${soDongGoc} → ${dongBomCT.length}`);
console.log(`Tổ ${to.length} · Kho ${goc.kho.length} · Đối tác ${goc.doiTac.length} · tổ trưởng demo gắn "${toTruong?.tenTo}"`);
console.log(`Tồn kho  : ${goc.tonKho.length} → ${tonGiu.length} dòng, ${tonDuong.length} mã còn tồn, tổng ${tongTon} · có giá ${tonGiu.filter((t) => t.donGia > 0).length} mã · lần cập nhật cuối ${capNhatTonCuoi.slice(0, 10)}`);
for (const { h, t, lyDo } of tonBoQua) console.log(`   bỏ tồn "${h.maHangHoa}" = ${t.soLuong}  — ${lyDo}`);
for (const c of canhBao) console.log(`-- ${c}`);
if (loiNang.length) {
  for (const l of loiNang) console.error(`!! ${l}`);
  console.error(`!! ${loiNang.length} lỗi nặng → KHÔNG sinh file SQL`);
  process.exit(1);
}

/* ---------- File SQL ---------- */
const sql = `/* ============================================================
   DỮ LIỆU THẬT của xưởng (danh mục + BOM) — SINH TỰ ĐỘNG bởi DATN/chuyen-du-lieu/tao-sql.mjs
   Nguồn: MongoDB "${goc.csdl}", trích lúc ${goc.thoiDiem}. KHÔNG sửa tay, KHÔNG đưa lên git.
   Chạy SAU schema.sql + bom_mrp.sql (npm run db:demo:that).
   Người dùng KHÔNG chuyển: giữ 5 tài khoản demo *@demo.local (mật khẩu như sample_data.sql).
   ============================================================ */
SET NOCOUNT ON;
SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;
SET XACT_ABORT ON;
BEGIN TRAN;

/* Xoá dữ liệu cũ (ngược chiều khoá ngoại) — giống sample_data.sql */
DELETE dbo.QC_PhieuKhoSinhRa;   DELETE dbo.QC_ChiTiet;        DELETE dbo.KiemTraChatLuong;
DELETE dbo.PhieuDeNghi_ChiTiet;
UPDATE dbo.PhieuDeNghi SET phieuTraLaiId = NULL WHERE phieuTraLaiId IS NOT NULL;
DELETE dbo.PhieuDeNghi WHERE phieuXuatGocId IS NOT NULL;
DELETE dbo.PhieuDeNghi;
DELETE dbo.TheKho;              DELETE dbo.TonKho;
DELETE dbo.PhieuNhapXuat_ChiTiet; DELETE dbo.PhieuNhapXuat;   -- 1 lệnh xoá hết → khoá ngoại tự trỏ phieuGocId (v7) không vướng
DELETE dbo.LenhSX_SanPham;      DELETE dbo.LenhSanXuat;
DELETE dbo.KHSX_NhuCau;         DELETE dbo.KHSX_VatTu;          DELETE dbo.KHSX_ThanhPham;    DELETE dbo.KeHoachSanXuat;
DELETE dbo.DinhMucBOM_ChiTiet;  DELETE dbo.DinhMucBOM;
DELETE dbo.CauHinhHeThong;      DELETE dbo.HangHoa;           DELETE dbo.NguoiDung;
DELETE dbo.ToSanXuat;           DELETE dbo.DoiTac;            DELETE dbo.Kho;

/* Tài khoản demo (tổ trưởng chèn sau khi có tổ) */
SET IDENTITY_INSERT dbo.NguoiDung ON;
INSERT dbo.NguoiDung (Id, maNhanVien, hoTen, email, matKhau, vaiTro) VALUES
 (1, 'NV001', N'Quản trị hệ thống', 'admin@demo.local',   '${MAT_KHAU_DEMO}', 'ADMIN'),
 (2, 'NV002', N'Thủ kho',           'thukho@demo.local',  '${MAT_KHAU_DEMO}', 'THU_KHO'),
 (3, 'NV003', N'Quản đốc xưởng',    'quandoc@demo.local', '${MAT_KHAU_DEMO}', 'QUAN_DOC'),
 (4, 'NV004', N'Nhân viên QC',      'qc@demo.local',      '${MAT_KHAU_DEMO}', 'QA_QC');
SET IDENTITY_INSERT dbo.NguoiDung OFF;

/* Thông tin công ty (header phiếu in) */
INSERT dbo.CauHinhHeThong (tenCongTy, maSoThue, diaChi, soDienThoai, email, website, logo, nguoiCapNhat) VALUES
 (${sqlChuoi(ch.tenCongTy || 'CÔNG TY TNHH GIA THÁI', 200, 'tenCongTy')}, ${sqlChuoi(ch.maSoThue, 30, 'maSoThue')}, ${sqlChuoi(ch.diaChi, 255, 'diaChi')}, ${sqlChuoi(ch.soDienThoai, 30, 'soDienThoai')}, ${sqlChuoi(ch.email, 100, 'email')}, ${sqlChuoi(ch.website, 150, 'website')}, ${sqlChuoi(ch.logo)}, 1);

/* Danh mục */
${insert('INSERT dbo.Kho (maKho, tenKho, diaChi, moTa, trangThai, createdAt, updatedAt)', dongKho)}
${insert('INSERT dbo.ToSanXuat (maTo, tenTo, moTa, trangThai, createdAt, updatedAt)', dongTo)}
${insert('INSERT dbo.DoiTac (maDoiTac, tenDoiTac, loaiDoiTac, soDienThoai, diaChi, email, ghiChu, trangThai, createdAt, updatedAt)', dongDoiTac)}
DECLARE ${to.map((t, i) => `@to_${i} INT = (SELECT Id FROM dbo.ToSanXuat WHERE maTo = ${sqlChuoi(t.maTo)})`).join(',\n        ')};

SET IDENTITY_INSERT dbo.NguoiDung ON;
INSERT dbo.NguoiDung (Id, maNhanVien, hoTen, email, matKhau, vaiTro, toSanXuatId) VALUES
 (5, 'NV005', ${sqlChuoi(`Tổ trưởng ${toTruong.tenTo.replace(/^Tổ\s+/i, '')}`)}, 'totruong@demo.local', '${MAT_KHAU_DEMO}', 'TO_TRUONG', @to_${to.indexOf(toTruong)});
SET IDENTITY_INSERT dbo.NguoiDung OFF;

/* Hàng hoá — ${dongHang.length} mã */
SET IDENTITY_INSERT dbo.HangHoa ON;
${insert('INSERT dbo.HangHoa (Id, maHangHoa, tenHangHoa, loaiHangHoa, donViTinh, quyCach, toSanXuatId, tonToiThieu, giaVon, donViMua, kieuQuyDoi, heSoQuyDoi, createdAt, updatedAt)', dongHang)}
SET IDENTITY_INSERT dbo.HangHoa OFF;

/* Định mức BOM — ${dongBom.length} BOM / ${dongBomCT.length} dòng */
SET IDENTITY_INSERT dbo.DinhMucBOM ON;
${insert('INSERT dbo.DinhMucBOM (Id, thanhPhamId, ngayHieuLuc, trangThai, createdAt, updatedAt)', dongBom)}
SET IDENTITY_INSERT dbo.DinhMucBOM OFF;
${insert('INSERT dbo.DinhMucBOM_ChiTiet (bomId, vatTuId, soLuong, haoHut_PhanTram)', dongBomCT)}

/* Tồn kho hiện tại — ${dongTon.length} dòng; một phiếu tồn đầu kỳ cho ${dongPhieuCT.length} mã còn tồn */
SET IDENTITY_INSERT dbo.PhieuNhapXuat ON;
INSERT dbo.PhieuNhapXuat (Id, maPhieu, loaiPhieu, nguoiThucHien, ngayThucHien, ghiChu) VALUES
 (1, '${MA_PHIEU_TON_DAU}', 'NHAP_KHAC', ${NGUOI_THU_KHO}, ${sqlNgay(goc.thoiDiem)}, ${sqlChuoi(DIEN_GIAI_TON_DAU)});
SET IDENTITY_INSERT dbo.PhieuNhapXuat OFF;
${insert('INSERT dbo.PhieuNhapXuat_ChiTiet (phieuId, hangHoaId, soLuong, donGia)', dongPhieuCT)}
${insert('INSERT dbo.TonKho (hangHoaId, soLuong, donGiaBinhQuan, giaTriTon, viTri, createdAt, updatedAt)', dongTon)}
${insert('INSERT dbo.TheKho (hangHoaId, phieuId, loaiGiaoDich, soLuongGiaoDich, tonTruoc, tonSau, donGiaVon, thanhTienVon, dienGiai, nguoiThucHien, ngayGiaoDich)', dongTheKho)}

COMMIT;
GO

EXEC dbo.sp_DongBoSequence;   -- phiếu nhập tiếp theo là PN-0002, không đụng ${MA_PHIEU_TON_DAU}
GO

/* Đối chiếu sau khi nạp — chay-sql.ps1 thoát mã 1 nếu soDat < tongCa */
DECLARE @tatCa dbo.DanhSachSanXuat;
INSERT @tatCa SELECT DISTINCT thanhPhamId, 1 FROM dbo.DinhMucBOM WHERE trangThai = 'DANG_SU_DUNG';
DECLARE @la INT = (SELECT COUNT(*) FROM dbo.fn_BocTachBOM(@tatCa, 0));
SELECT COUNT(*) AS tongCa, SUM(dat) AS soDat FROM (VALUES
  (CASE WHEN (SELECT COUNT(*) FROM dbo.HangHoa)            = ${dongHang.length}  THEN 1 ELSE 0 END),
  (CASE WHEN (SELECT COUNT(*) FROM dbo.DinhMucBOM)         = ${dongBom.length}   THEN 1 ELSE 0 END),
  (CASE WHEN (SELECT COUNT(*) FROM dbo.DinhMucBOM_ChiTiet) = ${dongBomCT.length} THEN 1 ELSE 0 END),
  (CASE WHEN (SELECT COUNT(*) FROM dbo.ToSanXuat)          = ${to.length}        THEN 1 ELSE 0 END),
  (CASE WHEN @la > 0 THEN 1 ELSE 0 END),  -- bóc tách được mọi thành phẩm có BOM, không lỗi
  (CASE WHEN (SELECT COUNT(*) FROM dbo.TonKho) = ${dongTon.length} THEN 1 ELSE 0 END),
  (CASE WHEN (SELECT SUM(soLuong) FROM dbo.TonKho) = ${tongTon} THEN 1 ELSE 0 END),
  (CASE WHEN (SELECT COUNT(*) FROM dbo.PhieuNhapXuat_ChiTiet) = ${dongPhieuCT.length} THEN 1 ELSE 0 END),
  (CASE WHEN (SELECT COUNT(*) FROM dbo.TheKho) = ${dongTheKho.length} THEN 1 ELSE 0 END),
  -- mọi mã còn tồn đều có dòng thẻ kho đúng số, không có thẻ kho nào lệch tồn
  (CASE WHEN NOT EXISTS (SELECT 1 FROM dbo.TonKho t LEFT JOIN dbo.TheKho k ON k.hangHoaId = t.hangHoaId
                         WHERE (t.soLuong > 0 AND k.Id IS NULL) OR k.tonSau <> t.soLuong) THEN 1 ELSE 0 END)
) k(dat);
PRINT N'Đã nạp dữ liệu thật: ${dongHang.length} hàng hoá, ${dongBom.length} BOM, ${dongBomCT.length} dòng vật tư, ${dongTon.length} dòng tồn (${dongPhieuCT.length} mã còn tồn).';
GO
`;
fs.writeFileSync(RA, '﻿' + sql, 'utf8');   // BOM UTF-8: chay-sql.ps1 đọc UTF-8
console.log(`== Đã ghi ${path.relative(process.cwd(), RA)} (${(fs.statSync(RA).size / 1024).toFixed(0)} KB)`);
