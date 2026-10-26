import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import NguoiDung from '../models/NguoiDung.js';

dotenv.config();

const ROOT_DIR = path.resolve(process.cwd(), '..');
const REPORT_FILE = path.resolve(ROOT_DIR, `UAT_LOG_${new Date().toISOString().slice(0, 10)}.md`);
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
      user = await NguoiDung.create({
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
      throw new Error(`Đăng nhập thất bại cho ${account.vaiTro} (${account.email}) | status=${login.status} | message=${login.payload?.message || 'N/A'}`);
    }
    tokens[account.vaiTro] = login.payload.token;
  }

  const tests = [
    { name: 'Không token -> /api/tonkho', method: 'GET', pathName: '/api/tonkho', role: null, expected: [401] },
    { name: 'ADMIN -> /api/auth/users', method: 'GET', pathName: '/api/auth/users', role: 'ADMIN', expected: [200] },
    { name: 'THU_KHO -> /api/auth/users', method: 'GET', pathName: '/api/auth/users', role: 'THU_KHO', expected: [403] },
    { name: 'QUAN_DOC -> /api/auth/users', method: 'GET', pathName: '/api/auth/users', role: 'QUAN_DOC', expected: [403] },
    { name: 'QA_QC -> /api/auth/users', method: 'GET', pathName: '/api/auth/users', role: 'QA_QC', expected: [403] },
    { name: 'ADMIN -> /api/tonkho', method: 'GET', pathName: '/api/tonkho', role: 'ADMIN', expected: [200] },
    { name: 'THU_KHO -> /api/tonkho', method: 'GET', pathName: '/api/tonkho', role: 'THU_KHO', expected: [200] },
    { name: 'QUAN_DOC -> /api/tonkho', method: 'GET', pathName: '/api/tonkho', role: 'QUAN_DOC', expected: [200] },
    { name: 'QA_QC -> /api/tonkho', method: 'GET', pathName: '/api/tonkho', role: 'QA_QC', expected: [200] },
    { name: 'ADMIN -> /api/phieunhapxuat', method: 'GET', pathName: '/api/phieunhapxuat', role: 'ADMIN', expected: [200] },
    { name: 'THU_KHO -> /api/phieunhapxuat', method: 'GET', pathName: '/api/phieunhapxuat', role: 'THU_KHO', expected: [200] },
    { name: 'QUAN_DOC -> /api/phieunhapxuat', method: 'GET', pathName: '/api/phieunhapxuat', role: 'QUAN_DOC', expected: [200] },
    { name: 'QA_QC -> /api/phieunhapxuat', method: 'GET', pathName: '/api/phieunhapxuat', role: 'QA_QC', expected: [403] },
    { name: 'ADMIN -> /api/qaqc', method: 'GET', pathName: '/api/qaqc', role: 'ADMIN', expected: [200] },
    { name: 'QA_QC -> /api/qaqc', method: 'GET', pathName: '/api/qaqc', role: 'QA_QC', expected: [200] },
    { name: 'THU_KHO -> /api/qaqc', method: 'GET', pathName: '/api/qaqc', role: 'THU_KHO', expected: [403] },
    { name: 'QUAN_DOC -> /api/qaqc', method: 'GET', pathName: '/api/qaqc', role: 'QUAN_DOC', expected: [403] },
    { name: 'ADMIN -> /api/khsx', method: 'GET', pathName: '/api/khsx', role: 'ADMIN', expected: [200] },
    { name: 'THU_KHO -> /api/khsx', method: 'GET', pathName: '/api/khsx', role: 'THU_KHO', expected: [200] },
    { name: 'QUAN_DOC -> /api/khsx', method: 'GET', pathName: '/api/khsx', role: 'QUAN_DOC', expected: [200] },
    { name: 'QA_QC -> /api/khsx', method: 'GET', pathName: '/api/khsx', role: 'QA_QC', expected: [200] },
    { name: 'ADMIN -> /api/dashboard', method: 'GET', pathName: '/api/dashboard', role: 'ADMIN', expected: [200] },
    { name: 'THU_KHO -> /api/dashboard', method: 'GET', pathName: '/api/dashboard', role: 'THU_KHO', expected: [200] },
    { name: 'QUAN_DOC -> /api/dashboard', method: 'GET', pathName: '/api/dashboard', role: 'QUAN_DOC', expected: [200] },
    { name: 'QA_QC -> /api/dashboard', method: 'GET', pathName: '/api/dashboard', role: 'QA_QC', expected: [200] }
  ];

  const results = [];
  for (const test of tests) {
    const token = test.role ? tokens[test.role] : undefined;
    const response = await requestApi({
      method: test.method,
      pathName: test.pathName,
      token
    });
    const passed = test.expected.includes(response.status);
    results.push({
      ...test,
      actual: response.status,
      passed,
      message: response.payload?.message || ''
    });
  }

  const passedCount = results.filter((item) => item.passed).length;
  const failed = results.filter((item) => !item.passed);
  const status = failed.length === 0 ? 'PASS' : 'FAIL';

  const lines = [
    '# UAT LOG – PHA 5 (SMOKE API THEO VAI TRÒ)',
    '',
    `- Thời gian chạy: ${new Date().toISOString()}`,
    `- Endpoint base: ${BASE_URL}`,
    `- Tổng case: ${results.length}`,
    `- Pass: ${passedCount}`,
    `- Fail: ${failed.length}`,
    `- Kết luận: **${status}**`,
    '',
    '## Chi tiết kết quả',
    '| Case | Vai trò | Method | API | Kỳ vọng | Thực tế | Kết quả |',
    '|------|---------|--------|-----|---------|---------|---------|',
    ...results.map((item) =>
      `| ${item.name} | ${item.role || 'ANON'} | ${item.method} | ${item.pathName} | ${item.expected.join('/')} | ${item.actual} | ${item.passed ? 'PASS' : 'FAIL'} |`
    ),
    '',
    '## Lỗi cần xử lý',
    ...(failed.length === 0
      ? ['- Không có lỗi ở vòng smoke test này.']
      : failed.map((item) => `- ${item.name}: expected ${item.expected.join('/')} but got ${item.actual}. ${item.message}`))
  ];

  fs.writeFileSync(REPORT_FILE, lines.join('\n'), 'utf8');

  console.log(`UAT_SMOKE_DONE status=${status} pass=${passedCount}/${results.length}`);
  console.log(`REPORT_FILE=${REPORT_FILE}`);
  if (failed.length > 0) {
    process.exitCode = 1;
  }
};

run().catch((error) => {
  console.error('UAT_SMOKE_FAILED', error.message);
  process.exit(1);
});
