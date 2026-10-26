import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import NguoiDung from '../models/NguoiDung.js';

dotenv.config();

const ROOT_DIR = path.resolve(process.cwd(), '..');
const datePart = new Date().toISOString().slice(0, 10);
const timePart = new Date().toTimeString().slice(0, 8).replace(/:/g, '');
const REPORT_FILE = path.resolve(ROOT_DIR, `UAT_LOG_PHA5_E2E_${datePart}_${timePart}.md`);
const BASE_URL = process.env.UAT_BASE_URL || 'http://localhost:5001';
const TEST_PASSWORD = 'Uat@123456';

const ACCOUNTS = [
  { email: 'uat.admin@qlsx.local', hoTen: 'UAT Admin', vaiTro: 'ADMIN', maNhanVien: 'UAT001' },
  { email: 'uat.thukho@qlsx.local', hoTen: 'UAT Thủ Kho', vaiTro: 'THU_KHO', maNhanVien: 'UAT002' },
  { email: 'uat.quandoc@qlsx.local', hoTen: 'UAT Quản Đốc', vaiTro: 'QUAN_DOC', maNhanVien: 'UAT003' },
  { email: 'uat.qaqc@qlsx.local', hoTen: 'UAT QAQC', vaiTro: 'QA_QC', maNhanVien: 'UAT004' }
];

const ensureAccounts = async () => {
  await mongoose.connect(process.env.MONGODB_URI);
  for (const account of ACCOUNTS) {
    let user = await NguoiDung.findOne({ email: account.email });
    if (!user) {
      await NguoiDung.create({
        ...account,
        matKhau: TEST_PASSWORD,
        trangThai: 'HoatDong'
      });
    } else {
      user.hoTen = account.hoTen;
      user.vaiTro = account.vaiTro;
      user.maNhanVien = account.maNhanVien;
      user.trangThai = 'HoatDong';
      user.matKhau = TEST_PASSWORD;
      await user.save();
    }
  }
  await mongoose.disconnect();
};

const requestApi = async ({ method, pathName, token, body }) => {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(`${BASE_URL}${pathName}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });
  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }
  return { status: response.status, payload };
};

const expectStatus = (results, name, response, expectedStatuses, role = 'N/A', note = '') => {
  const passed = expectedStatuses.includes(response.status);
  results.push({
    name,
    role,
    expected: expectedStatuses.join('/'),
    actual: response.status,
    passed,
    note: note || response.payload?.message || ''
  });
  return passed;
};

const extractTonByHangHoaId = (tonKhoList, hangHoaId) => {
  const row = (tonKhoList || []).find((item) => String(item?.hangHoa?._id) === String(hangHoaId));
  return row ? Number(row.soLuong || 0) : 0;
};

const run = async () => {
  await ensureAccounts();

  const tokens = {};
  for (const account of ACCOUNTS) {
    const login = await requestApi({
      method: 'POST',
      pathName: '/api/auth/login',
      body: { email: account.email, matKhau: TEST_PASSWORD }
    });
    if (login.status !== 200 || !login.payload?.token) {
      throw new Error(`Đăng nhập thất bại cho ${account.vaiTro}: ${login.status} - ${login.payload?.message || 'N/A'}`);
    }
    tokens[account.vaiTro] = login.payload.token;
  }

  const results = [];
  const runId = `UAT2-${Date.now()}`;
  const vatTuCode = `UATVT-${runId}`;
  const thanhPhamCode = `UATTP-${runId}`;

  const createVatTu = await requestApi({
    method: 'POST',
    pathName: '/api/hanghoa',
    token: tokens.ADMIN,
    body: {
      maHangHoa: vatTuCode,
      tenHangHoa: `Vật tư test ${runId}`,
      loaiHangHoa: 'VAT_TU',
      donViTinh: 'kg',
      quyCach: 'UAT'
    }
  });
  expectStatus(results, 'ADMIN tạo Vật tư test', createVatTu, [201], 'ADMIN');
  const vatTuId = createVatTu.payload?._id;
  if (!vatTuId) throw new Error('Không lấy được vatTuId sau khi tạo hàng hóa test');

  const createThanhPham = await requestApi({
    method: 'POST',
    pathName: '/api/hanghoa',
    token: tokens.ADMIN,
    body: {
      maHangHoa: thanhPhamCode,
      tenHangHoa: `Thành phẩm test ${runId}`,
      loaiHangHoa: 'THANH_PHAM',
      donViTinh: 'cái',
      quyCach: 'UAT'
    }
  });
  expectStatus(results, 'ADMIN tạo Thành phẩm test', createThanhPham, [201], 'ADMIN');
  const thanhPhamId = createThanhPham.payload?._id;
  if (!thanhPhamId) throw new Error('Không lấy được thanhPhamId sau khi tạo hàng hóa test');

  const denyHangHoa = await requestApi({
    method: 'POST',
    pathName: '/api/hanghoa',
    token: tokens.THU_KHO,
    body: {
      maHangHoa: `DENY-${runId}`,
      tenHangHoa: 'Không được tạo',
      loaiHangHoa: 'VAT_TU',
      donViTinh: 'kg'
    }
  });
  expectStatus(results, 'THU_KHO không được tạo Hàng hóa', denyHangHoa, [403], 'THU_KHO');

  const updateThanhPham = await requestApi({
    method: 'PUT',
    pathName: `/api/hanghoa/${thanhPhamId}`,
    token: tokens.ADMIN,
    body: {
      tenHangHoa: `Thành phẩm test ${runId} (đã cập nhật)`,
      donViTinh: 'chiếc'
    }
  });
  expectStatus(results, 'ADMIN cập nhật Hàng hóa', updateThanhPham, [200], 'ADMIN');

  const createBomByQuanDoc = await requestApi({
    method: 'POST',
    pathName: '/api/bom',
    token: tokens.QUAN_DOC,
    body: {
      thanhPhamId,
      danhSachVatTu: [
        { vatTuId, soLuong: 2, haoHut_PhanTram: 0 }
      ]
    }
  });
  expectStatus(results, 'QUAN_DOC tạo BOM', createBomByQuanDoc, [200, 201], 'QUAN_DOC');

  const denyBomByThuKho = await requestApi({
    method: 'POST',
    pathName: '/api/bom',
    token: tokens.THU_KHO,
    body: {
      thanhPhamId,
      danhSachVatTu: [{ vatTuId, soLuong: 1 }]
    }
  });
  expectStatus(results, 'THU_KHO không được tạo BOM', denyBomByThuKho, [403], 'THU_KHO');

  const bocTach = await requestApi({
    method: 'POST',
    pathName: '/api/khsx/boc-tach',
    token: tokens.QUAN_DOC,
    body: {
      danhSachThanhPham: [{ thanhPhamId, soLuong: 3 }]
    }
  });
  expectStatus(results, 'QUAN_DOC bóc tách BOM', bocTach, [200], 'QUAN_DOC');
  const bangVatTuCanThiet = bocTach.payload?.bangVatTuCanThiet || [];
  if (!Array.isArray(bangVatTuCanThiet) || bangVatTuCanThiet.length === 0) {
    throw new Error('Bóc tách BOM không trả về bảng vật tư cần thiết');
  }

  const createKhsx = await requestApi({
    method: 'POST',
    pathName: '/api/khsx',
    token: tokens.QUAN_DOC,
    body: {
      danhSachThanhPham: [{ thanhPhamId, soLuong: 3 }],
      bangVatTuCanThiet,
      trangThai: 'DANG_LAP'
    }
  });
  expectStatus(results, 'QUAN_DOC tạo KHSX', createKhsx, [201], 'QUAN_DOC');

  const tonBefore = await requestApi({
    method: 'GET',
    pathName: '/api/tonkho',
    token: tokens.ADMIN
  });
  expectStatus(results, 'ADMIN lấy tồn kho trước nhập/xuất test', tonBefore, [200], 'ADMIN');
  const qtyBefore = extractTonByHangHoaId(tonBefore.payload, vatTuId);

  const createNhap = await requestApi({
    method: 'POST',
    pathName: '/api/phieunhapxuat',
    token: tokens.THU_KHO,
    body: {
      loaiPhieu: 'NHAP_MUA',
      phieuThamChieu: runId,
      ghiChu: 'UAT nhập thử',
      danhSachHang: [{ hangHoa: vatTuId, soLuong: 10, donGia: 0 }]
    }
  });
  expectStatus(results, 'THU_KHO tạo phiếu NHẬP', createNhap, [201], 'THU_KHO');

  const denyPhieuByQaqc = await requestApi({
    method: 'POST',
    pathName: '/api/phieunhapxuat',
    token: tokens.QA_QC,
    body: {
      loaiPhieu: 'NHAP_MUA',
      danhSachHang: [{ hangHoa: vatTuId, soLuong: 1 }]
    }
  });
  expectStatus(results, 'QA_QC không được tạo phiếu Nhập/Xuất', denyPhieuByQaqc, [403], 'QA_QC');

  const createXuat = await requestApi({
    method: 'POST',
    pathName: '/api/phieunhapxuat',
    token: tokens.THU_KHO,
    body: {
      loaiPhieu: 'XUAT_SAN_XUAT',
      phieuThamChieu: runId,
      ghiChu: 'UAT xuất thử (revert)',
      danhSachHang: [{ hangHoa: vatTuId, soLuong: 10, donGia: 0 }]
    }
  });
  expectStatus(results, 'THU_KHO tạo phiếu XUẤT', createXuat, [201], 'THU_KHO');

  const tonAfter = await requestApi({
    method: 'GET',
    pathName: '/api/tonkho',
    token: tokens.ADMIN
  });
  expectStatus(results, 'ADMIN lấy tồn kho sau nhập/xuất test', tonAfter, [200], 'ADMIN');
  const qtyAfter = extractTonByHangHoaId(tonAfter.payload, vatTuId);
  const stockRecovered = Math.abs(qtyAfter - qtyBefore) < 0.0001;
  results.push({
    name: 'Tồn kho vật tư test quay về mức ban đầu',
    role: 'SYSTEM',
    expected: `${qtyBefore}`,
    actual: `${qtyAfter}`,
    passed: stockRecovered,
    note: stockRecovered ? 'PASS' : 'Sai lệch tồn sau cặp phiếu nhập/xuất'
  });

  const createQaqc = await requestApi({
    method: 'POST',
    pathName: '/api/qaqc',
    token: tokens.QA_QC,
    body: {
      loaiKiemDinh: 'DAU_RA',
      phieuThamChieu: runId,
      ketQua: 'CHO_KIEM_TRA',
      ghiChu: 'UAT QAQC tạo phiếu',
      danhSachKiemTra: [{
        hangHoa: thanhPhamId,
        soLuongKiemTra: 3,
        soLuongDat: 3,
        soLuongLoi: 0,
        loaiLoi: ''
      }]
    }
  });
  expectStatus(results, 'QA_QC tạo phiếu kiểm định', createQaqc, [201], 'QA_QC');
  const qaqcId = createQaqc.payload?._id;
  if (!qaqcId) throw new Error('Không lấy được id phiếu QAQC vừa tạo');

  const updateQaqc = await requestApi({
    method: 'PUT',
    pathName: `/api/qaqc/${qaqcId}`,
    token: tokens.QA_QC,
    body: {
      ketQua: 'DAT',
      ghiChu: 'UAT QAQC cập nhật kết quả đạt'
    }
  });
  expectStatus(results, 'QA_QC cập nhật phiếu kiểm định', updateQaqc, [200], 'QA_QC');

  const dashboard = await requestApi({
    method: 'GET',
    pathName: '/api/dashboard',
    token: tokens.ADMIN
  });
  expectStatus(results, 'ADMIN tải dashboard', dashboard, [200], 'ADMIN');

  const passedCount = results.filter((item) => item.passed).length;
  const failed = results.filter((item) => !item.passed);
  const status = failed.length === 0 ? 'PASS' : 'FAIL';

  const lines = [
    '# UAT LOG – PHA 5 (VÒNG 2 E2E THAO TÁC THỰC TẾ)',
    '',
    `- Thời gian chạy: ${new Date().toISOString()}`,
    `- Endpoint base: ${BASE_URL}`,
    `- Mã phiên test: ${runId}`,
    `- Tổng case: ${results.length}`,
    `- Pass: ${passedCount}`,
    `- Fail: ${failed.length}`,
    `- Kết luận: **${status}**`,
    '',
    '## Chi tiết kết quả',
    '| Case | Vai trò | Kỳ vọng | Thực tế | Kết quả | Ghi chú |',
    '|------|---------|---------|---------|---------|---------|',
    ...results.map((item) =>
      `| ${item.name} | ${item.role} | ${item.expected} | ${item.actual} | ${item.passed ? 'PASS' : 'FAIL'} | ${item.note || ''} |`
    ),
    '',
    '## Lỗi cần xử lý',
    ...(failed.length === 0
      ? ['- Không có lỗi Blocker/Major ở vòng E2E API này.']
      : failed.map((item) => `- ${item.name}: expected ${item.expected}, actual ${item.actual}. ${item.note}`))
  ];

  fs.writeFileSync(REPORT_FILE, lines.join('\n'), 'utf8');
  console.log(`UAT_E2E_DONE status=${status} pass=${passedCount}/${results.length}`);
  console.log(`REPORT_FILE=${REPORT_FILE}`);
  if (failed.length > 0) process.exitCode = 1;
};

run().catch((error) => {
  console.error('UAT_E2E_FAILED', error.message);
  process.exit(1);
});
