/* ============================================================
   Chứng từ DEMO trên nền dữ liệu thật — để mọi trang có dữ liệu khi trình bày
   ------------------------------------------------------------
   Chạy sau npm run db:demo:that (tự chạy qua hook postdb:demo:that). CSDL: theo backend/.env (SmartFactory).

   Danh mục, BOM, tồn kho lấy từ bản MongoDB; chứng từ dưới đây là kịch bản dựng thêm (đơn giá nhập mua là giá minh hoạ).
   Ghi chú chứng từ KHÔNG đánh dấu "(demo)" — SV chốt 16/11: dữ liệu bên bản MongoDB cũng là SV nhập để chạy thử.
   Đi qua chính API của ứng dụng — không chèn thẳng bảng — nên tồn kho, thẻ kho, giá vốn, mã chứng từ, trạng thái lệnh /
   kế hoạch đều do nghiệp vụ thật tính ra, như người dùng thao tác trên giao diện.

   Kịch bản (đủ trạng thái cho từng trang):
     Kế hoạch  KH1 Tay ghế 135 (Tổ Bọc Ghế)   → duyệt → lệnh → làm đủ → QC đầu ra → lệnh + kế hoạch HOÀN THÀNH
               KH2 Đôn nhỏ 135 đen             → duyệt → lệnh ĐANG THỰC HIỆN (12/20) → xuất NVL → trả lại hàng lỗi → QC → xuất bù chờ duyệt
               KH3 Lõi gối cổ F4 (Tổ PU)       → duyệt → lệnh CHƯA THỰC HIỆN
               KH4 Lưng ghế 90 dày vàng (Tổ May) → CHỜ DUYỆT (bóc tách báo thiếu — đã nhập mua một phần)
               KH5 Phôi ghế 135 (Tổ Composite) → duyệt → lệnh ĐANG THỰC HIỆN (6/15) + phiếu xin NVL chờ duyệt
               KH6 Lõi gối lưng F4 (Tổ PU)     → ĐANG LẬP
     Lệnh độc lập Tay ghế 135 xanh (Tổ May)    → làm đủ → CHỜ QC; tổ trưởng Tổ May lập phiếu xin NVL
     Kho       nhập mua (+ QC đầu vào) · xuất bán · nhập kiểm kê thừa
     Đề nghị   đủ loại: xuất NVL, trả lại, xuất bù, xuất bán, điều chuyển, nhập NVL bị từ chối
   ============================================================ */
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const BACKEND = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../backend');
process.chdir(BACKEND);   // config/db.js đọc .env theo thư mục chạy
const nap = (f) => import(pathToFileURL(path.join(BACKEND, f)));
const app = (await nap('app.js')).default;
const sequelize = (await nap('config/db.js')).default;

const MAT_KHAU = 'Demo@2026';   // tài khoản demo — giống sample_data.sql / tao-sql.mjs
const TK = { ADMIN: 'admin@demo.local', THU_KHO: 'thukho@demo.local', QUAN_DOC: 'quandoc@demo.local', QA_QC: 'qc@demo.local', TO_TRUONG: 'totruong@demo.local' };

// Server chạy trong tiến trình, khách là fetch (giữ kết nối) — xem M8 mục 7.1 về lỗi mở / đóng kết nối liên tục
const server = app.listen(0, '127.0.0.1');
await new Promise((ok) => server.once('listening', ok));
const GOC = `http://127.0.0.1:${server.address().port}`;

const tk = {};
let soLan = 0;
const goi = async (vaiTro, method, url, body) => {
  const r = await fetch(GOC + url, {
    method,
    headers: { 'Content-Type': 'application/json', ...(tk[vaiTro] && { Authorization: `Bearer ${tk[vaiTro]}` }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const b = await r.json().catch(() => null);
  soLan++;
  if (!r.ok) throw new Error(`${vaiTro} ${method} ${url} → ${r.status}: ${b?.message}`);
  return b;
};
const ds = (b) => (Array.isArray(b) ? b : b.data);
const ngaySau = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const ghi = (s) => console.log(`   ${s}`);

try {
  for (const [vaiTro, email] of Object.entries(TK)) tk[vaiTro] = (await goi(null, 'POST', '/api/auth/login', { email, matKhau: MAT_KHAU })).token;

  /* ---------- Tra Id theo mã thật ---------- */
  const hang = new Map(ds(await goi('ADMIN', 'GET', '/api/hanghoa')).map((h) => [h.maHangHoa, h]));
  const id = (ma) => { const h = hang.get(ma); if (!h) throw new Error(`Không có mã ${ma} trong danh mục`); return h.id; };
  const to = new Map(ds(await goi('ADMIN', 'GET', '/api/tosanxuat')).map((x) => [x.maTo, x.id]));
  const kho = new Map(ds(await goi('ADMIN', 'GET', '/api/kho')).map((x) => [x.maKho, x.id]));
  const doiTac = new Map(ds(await goi('ADMIN', 'GET', '/api/doitac')).map((x) => [x.maDoiTac, x]));
  const KHO_CHINH = kho.get('KHO_HANOI');
  const tonKho = async () => new Map(ds(await goi('ADMIN', 'GET', '/api/tonkho')).map((t) => [t.hangHoaId, Number(t.soLuong)]));

  // Vật tư cấp 1 của danh sách sản phẩm — chỉ lấy dòng tồn đủ (phiếu xuất phải hoàn tất được)
  const vatTuCap1 = async (danhSach, toiDa = 5) => {
    const bt = await goi('QUAN_DOC', 'POST', '/api/khsx/boc-tach', { danhSachThanhPham: danhSach, chiCapMot: true });
    const du = bt.bangVatTuCanThiet.filter((v) => Number(v.tonKhoHienTai) >= Number(v.tongCanThiet)).slice(0, toiDa);
    if (!du.length) throw new Error(`Không vật tư cấp 1 nào đủ tồn cho ${JSON.stringify(danhSach)}`);
    return du.map((v) => ({ hangHoaId: v.vatTuId, slCan: Number(v.tongCanThiet), ma: v.vatTu.maHangHoa }));
  };
  const soNguyen = (n) => Math.max(1, Math.floor(n));   // phiếu QC chỉ nhận số nguyên (M8: ĐVT Met có số lẻ)

  /* ---------- 1. Kho: nhập mua, xuất bán, kiểm kê ---------- */
  console.log('== Kho');
  // Kế hoạch 4 thiếu vật tư → đã đặt mua MỘT PHẦN (kế hoạch vẫn báo thiếu phần còn lại)
  const ke4 = [{ thanhPhamId: id('GT01-10004'), soLuong: 50 }];
  const thieu = (await goi('QUAN_DOC', 'POST', '/api/khsx/boc-tach', { danhSachThanhPham: ke4, chiCapMot: false }))
    .bangVatTuCanThiet.filter((v) => Number(v.canMuaThem) > 0).slice(0, 4);
  const GIA_MINH_HOA = { met: 18000, kg: 65000, 'cái': 1500, cuộn: 120000 };
  const pn = await goi('THU_KHO', 'POST', '/api/phieunhapxuat', {
    loaiPhieu: 'NHAP_MUA', doiTac: doiTac.get('NCC001').tenDoiTac,
    ghiChu: `Đặt mua một phần vật tư thiếu cho lưng ghế 90 vàng`,
    danhSachHang: thieu.map((v) => ({
      hangHoaId: v.vatTuId,
      soLuong: Math.ceil(Number(v.canMuaThem) / 2),
      donGia: GIA_MINH_HOA[String(v.vatTu.donViTinh).toLowerCase()] ?? 10000,
    })),
  });
  ghi(`${pn.maPhieu} nhập mua ${thieu.length} vật tư từ ${doiTac.get('NCC001').tenDoiTac}`);

  const xb = await goi('THU_KHO', 'POST', '/api/phieunhapxuat', {
    loaiPhieu: 'XUAT_BAN', doiTac: doiTac.get('HÀ NỘI').tenDoiTac, ghiChu: `Giao đại lý Hà Nội đợt 1`,
    danhSachHang: [{ hangHoaId: id('NP07SEFY'), soLuong: 20 }, { hangHoaId: id('BP04OEFY'), soLuong: 10 }],
  });
  ghi(`${xb.maPhieu} xuất bán cho ${doiTac.get('HÀ NỘI').tenDoiTac}`);

  const kk = await goi('THU_KHO', 'POST', '/api/phieunhapxuat', {
    loaiPhieu: 'NHAP_KHAC', ghiChu: `Kiểm kê cuối tháng thừa so với sổ`,
    danhSachHang: [{ hangHoaId: id('GT05-10023'), soLuong: 5 }],
  });
  ghi(`${kk.maPhieu} nhập kiểm kê thừa`);

  /* ---------- 2. Kế hoạch + lệnh sản xuất ---------- */
  console.log('== Kế hoạch & lệnh sản xuất');
  const lapKH = async (maTo, danhSach, trangThai) => goi('QUAN_DOC', 'POST', '/api/khsx', { toSanXuatId: to.get(maTo), trangThai, danhSachThanhPham: danhSach });
  const duyetKH = (kh) => goi('ADMIN', 'PATCH', `/api/khsx/${kh.id}/status`, { trangThai: 'DA_DUYET' });
  const phatLenh = (than) => goi('QUAN_DOC', 'POST', '/api/lenhsx', than);
  const tienDo = (lenh, capNhat) => goi('QUAN_DOC', 'PATCH', `/api/lenhsx/${lenh.id}/tiendo`, { capNhat });

  const ke1 = [{ thanhPhamId: id('GT01-40003'), soLuong: 10 }, { thanhPhamId: id('GT01-40002'), soLuong: 10 }];
  const kh1 = await lapKH('BOC', ke1, 'CHO_DUYET');
  await duyetKH(kh1);
  const l1 = await phatLenh({ keHoachId: kh1.id, ngayYeuCau: ngaySau(3), ghiChu: `Tay ghế cho đơn đại lý` });
  await tienDo(l1, ke1.map((x) => ({ sanPhamId: x.thanhPhamId, soLuongDaLam: x.soLuong })));

  const ke2 = [{ thanhPhamId: id('GT01-50005'), soLuong: 20 }];
  const kh2 = await lapKH('BOC', ke2, 'CHO_DUYET');
  await duyetKH(kh2);
  const l2 = await phatLenh({ keHoachId: kh2.id, ngayYeuCau: ngaySau(7), ghiChu: `Đôn nhỏ 135 đen` });
  await tienDo(l2, [{ sanPhamId: ke2[0].thanhPhamId, soLuongDaLam: 12 }]);

  const kh3 = await lapKH('PU', [{ thanhPhamId: id('GT05-10023'), soLuong: 30 }], 'CHO_DUYET');
  await duyetKH(kh3);
  const l3 = await phatLenh({ keHoachId: kh3.id, ngayYeuCau: ngaySau(10), ghiChu: `Lõi gối cổ F4` });

  const kh4 = await lapKH('MAY', ke4, 'CHO_DUYET');
  // Tổ Composite cũng phải có lệnh đang làm — trang Tiến độ tổ của Quản trị mở tổ đầu tiên (Composite) mặc định
  const ke5 = [{ thanhPhamId: id('GT03-50004'), soLuong: 15 }];
  const kh5 = await lapKH('CPS', ke5, 'CHO_DUYET');
  await duyetKH(kh5);
  const l5 = await phatLenh({ keHoachId: kh5.id, ngayYeuCau: ngaySau(5), ghiChu: 'Phôi ghế 135 cho đợt lắp tháng sau' });
  await tienDo(l5, [{ sanPhamId: ke5[0].thanhPhamId, soLuongDaLam: 6 }]);
  const kh6 = await lapKH('PU', [{ thanhPhamId: id('GT05-10042'), soLuong: 20 }], 'DANG_LAP');

  const sp4 = id('GT01-40004');
  const l4 = await phatLenh({ toSanXuatId: to.get('MAY'), ngayYeuCau: ngaySau(2), ghiChu: `Lệnh gấp, không qua kế hoạch`, danhSachSanPham: [{ sanPhamId: sp4, soLuongYeuCau: 15 }] });
  ghi(`Kế hoạch ${[kh1, kh2, kh3, kh4, kh5, kh6].map((k) => k.maKeHoach).join(', ')} · lệnh ${[l1, l2, l3, l4, l5].map((l) => l.maLenh).join(', ')}`);

  /* ---------- 3. Phiếu đề nghị ---------- */
  console.log('== Phiếu đề nghị');
  const lapPDN = (vaiTro, than) => goi(vaiTro, 'POST', '/api/phieudenghi', than);
  const duyet = (p, than = {}) => goi('THU_KHO', 'PUT', `/api/phieudenghi/${p.id}/duyet`, than);
  const hoanTat = (p) => goi('THU_KHO', 'PUT', `/api/phieudenghi/${p.id}/hoantat`);

  // Xuất NVL cho lệnh 2 → duyệt → hoàn tất (trừ kho)
  const nvl2 = await vatTuCap1(ke2);
  const d1 = await lapPDN('QUAN_DOC', {
    loaiPhieu: 'XUAT_NVL', toSanXuatId: to.get('BOC'), khoXuatId: KHO_CHINH, nguoiDeNghi: 'Quản đốc xưởng',
    lyDo: `Xuất NVL cho lệnh ${l2.maLenh}`, danhSachHang: nvl2.map(({ hangHoaId, slCan }) => ({ hangHoaId, slCan })),
  });
  await duyet(d1);
  await hoanTat(d1);

  // Tổ phát hiện lỗi → trả lại 2 đơn vị của dòng đầu (vào tồn cách ly) → xuất bù chờ duyệt
  const loi = nvl2.find((v) => v.slCan >= 2) ?? nvl2[0];
  ghi(`${d1.maPhieu} xuất ${nvl2.length} vật tư cấp 1: ${nvl2.map((v) => `${v.ma} ${v.slCan}`).join(', ')}`);
  const d2 = await lapPDN('QUAN_DOC', {
    loaiPhieu: 'TRA_LAI_SX', phieuXuatGocId: d1.id, toSanXuatId: to.get('BOC'), khoXuatId: KHO_CHINH,
    lyDo: `Hàng lỗi phát hiện khi may — rách mép`, danhSachHang: [{ hangHoaId: loi.hangHoaId, slCan: 2 }],
  });
  await duyet(d2);
  await hoanTat(d2);
  const d3 = await lapPDN('QUAN_DOC', {
    loaiPhieu: 'XUAT_NVL', phieuTraLaiId: d2.id, toSanXuatId: to.get('BOC'), khoXuatId: KHO_CHINH,
    lyDo: `Xuất bù hàng lỗi theo ${d2.maPhieu}`, danhSachHang: [{ hangHoaId: loi.hangHoaId, slCan: 2 }],
  });

  // Tổ trưởng Tổ May xin NVL cho lệnh độc lập → thủ kho duyệt + hoàn tất
  const nvl4 = await vatTuCap1([{ thanhPhamId: sp4, soLuong: 15 }]);
  const d4 = await lapPDN('TO_TRUONG', {
    loaiPhieu: 'XUAT_NVL', khoXuatId: KHO_CHINH, lyDo: `Xin NVL cho lệnh ${l4.maLenh}`,
    danhSachHang: nvl4.map(({ hangHoaId, slCan }) => ({ hangHoaId, slCan })),
  });
  await duyet(d4);
  await hoanTat(d4);
  await tienDo(l4, [{ sanPhamId: sp4, soLuongDaLam: 15 }]);   // làm đủ → Chờ QC

  // Xuất bán qua phiếu đề nghị (đã duyệt, chờ giao) · điều chuyển (chờ duyệt) · nhập NVL bị từ chối
  const d5 = await lapPDN('THU_KHO', {
    loaiPhieu: 'XUAT_BAN', khoXuatId: KHO_CHINH, nguoiDeNghi: 'Phòng kinh doanh', lyDo: `Đơn hàng đại lý Hà Nội`,
    soDienThoai: '', danhSachHang: [{ hangHoaId: id('NP00OEFY'), slCan: 12 }],
  });
  await duyet(d5);
  const d6 = await lapPDN('THU_KHO', {
    loaiPhieu: 'XUAT_DIEU_CHUYEN', khoXuatId: KHO_CHINH, khoNhapId: kho.get('KHO_PK'), nguoiDeNghi: 'Thủ kho',
    lyDo: `Bổ sung hàng trưng bày phòng khám`, phuongTienVC: 'Xe tải nhỏ', benChiuPhiVC: 'Công ty',
    danhSachHang: [{ hangHoaId: id('BP01LEFY'), slCan: 5 }],
  });
  const d7 = await lapPDN('THU_KHO', {
    loaiPhieu: 'NHAP_NVL', khoXuatId: KHO_CHINH, nguoiDeNghi: 'Thủ kho', lyDo: `Nhập keo theo hoá đơn`,
    danhSachHang: [{ hangHoaId: id('GT05-50001'), slCan: 50, donGia: 65000 }],
  });
  await goi('THU_KHO', 'PUT', `/api/phieudenghi/${d7.id}/tuchoi`, { lyDo: `Trùng với phiếu nhập mua ${pn.maPhieu}` });
  // Tổ Composite xin NVL cho lệnh phôi ghế — còn chờ duyệt (hiện ở thẻ "Phiếu chờ duyệt" của Tiến độ tổ)
  const nvl5 = await vatTuCap1(ke5, 4);
  const d8 = await lapPDN('QUAN_DOC', {
    loaiPhieu: 'XUAT_NVL', toSanXuatId: to.get('CPS'), khoXuatId: KHO_CHINH, nguoiDeNghi: 'Quản đốc xưởng',
    lyDo: `Xuất NVL cho lệnh ${l5.maLenh}`, danhSachHang: nvl5.map(({ hangHoaId, slCan }) => ({ hangHoaId, slCan })),
  });
  ghi(`${[d1, d2, d3, d4, d5, d6, d7, d8].map((d) => d.maPhieu).join(', ')}`);

  /* ---------- 4. Kiểm định chất lượng ---------- */
  console.log('== Kiểm định QC');
  const qc = (than) => goi('QA_QC', 'POST', '/api/qaqc', than);
  const ctPN = (await goi('ADMIN', 'GET', `/api/phieunhapxuat/${pn.id}`)).danhSachHang ?? [];
  const q1 = await qc({
    loaiKiemDinh: 'DAU_VAO', hinhThucKiem: 'XAC_SUAT', ketQua: 'DAT', phieuThamChieu: pn.maPhieu, ghiChu: `Kiểm hàng nhập mua`,
    danhSachKiemTra: ctPN.slice(0, 2).map((d) => ({ hangHoaId: d.hangHoaId ?? d.hangHoa?.id, soLuongLo: Math.ceil(Number(d.soLuong)), soLuongKiemTra: 5, soLuongDat: 5 })),
  });
  const q2 = await qc({
    loaiKiemDinh: 'DAU_RA', lenhSanXuatId: l1.id, ketQua: 'DUYET_MOT_PHAN', ghiChu: `Nghiệm thu ${l1.maLenh}`,
    danhSachKiemTra: [
      { hangHoaId: ke1[0].thanhPhamId, soLuongKiemTra: 10, soLuongDat: 9, soLuongHuy: 1, loaiLoi: 'Bong keo mép simili' },
      { hangHoaId: ke1[1].thanhPhamId, soLuongKiemTra: 10, soLuongDat: 10 },
    ],
  });
  const q3 = await qc({
    loaiKiemDinh: 'XUAT_KHO', hinhThucKiem: 'XAC_SUAT', ketQua: 'DAT', phieuDeNghiId: d1.id, ghiChu: `Kiểm xác suất hàng xuất ${d1.maPhieu}`,
    danhSachKiemTra: [{ hangHoaId: nvl2[0].hangHoaId, soLuongLo: soNguyen(nvl2[0].slCan), soLuongKiemTra: Math.min(soNguyen(nvl2[0].slCan), 5), soLuongDat: Math.min(soNguyen(nvl2[0].slCan), 5) }],
  });
  const q4 = await qc({
    loaiKiemDinh: 'HANG_TRA_LAI', ketQua: 'DUYET_MOT_PHAN', phieuDeNghiId: d2.id, ghiChu: `Xử lý hàng trả lại ${d2.maPhieu}`,
    danhSachKiemTra: [{ hangHoaId: loi.hangHoaId, soLuongKiemTra: 2, soLuongDat: 1, soLuongHuy: 1, loaiLoi: 'Rách mép, không sửa được' }],
  });
  const q5 = await qc({
    loaiKiemDinh: 'DAU_RA', lenhSanXuatId: l2.id, ketQua: 'DUYET_MOT_PHAN', ghiChu: `Nghiệm thu đợt 1 ${l2.maLenh}`,
    danhSachKiemTra: [{ hangHoaId: ke2[0].thanhPhamId, soLuongKiemTra: 12, soLuongDat: 10, soLuongSuaLai: 2, loaiLoi: 'Đường may lệch — trả tổ sửa' }],
  });
  const q6 = await qc({   // phiếu nháp — chưa kết luận
    loaiKiemDinh: 'DAU_RA', lenhSanXuatId: l4.id, ghiChu: `Đang kiểm ${l4.maLenh}`,
    danhSachKiemTra: [{ hangHoaId: sp4, soLuongKiemTra: 15 }],
  });
  ghi(`${[q1, q2, q3, q4, q5, q6].map((q) => q.maKiemTra).join(', ')}`);

  /* ---------- Kiểm lại trạng thái cuối ---------- */
  const lenh = new Map(ds(await goi('ADMIN', 'GET', '/api/lenhsx')).map((l) => [l.maLenh, l.trangThai]));
  const keHoach = new Map(ds(await goi('ADMIN', 'GET', '/api/khsx')).map((k) => [k.maKeHoach, k.trangThai]));
  console.log('== Trạng thái cuối');
  ghi(`Lệnh: ${[...lenh].map(([m, t]) => `${m} ${t}`).join(' · ')}`);
  ghi(`Kế hoạch: ${[...keHoach].map(([m, t]) => `${m} ${t}`).join(' · ')}`);
  const tonSau = await tonKho();
  ghi(`Tồn cách ly sau QC hàng trả lại: ${(await goi('ADMIN', 'GET', '/api/tonkho')).filter?.((t) => Number(t.soLuongCachLy) > 0).length ?? '?'} mã · tồn ${loi.ma} = ${tonSau.get(loi.hangHoaId)}`);
  console.log(`== Xong: ${soLan} lệnh gọi API`);
} finally {
  server.close();
  await sequelize.close();
}
