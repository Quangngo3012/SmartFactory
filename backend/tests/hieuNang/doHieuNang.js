// K6 — Đo hiệu năng trên dữ liệu cỡ thật của xưởng (B1: 830 mã hàng, ~1.000 phiếu nhập – xuất, 379 phiếu nhập mua / 1.180 dòng).
//   cd backend && npm run test:hieunang
// (pretest:hieunang tạo mới CSDL SmartFactory_HieuNang_Test từ schema.sql + dữ liệu mẫu.)
//
// 1. Sinh dữ liệu qua CHÍNH API (không chèn thẳng SQL) → tồn kho, thẻ kho, giá vốn, nhu cầu kế hoạch nhất quán như dùng thật.
//    Số ngẫu nhiên có hạt giống cố định → chạy lại ra đúng bộ dữ liệu đó.
// 2. Đo từng thao tác: 1 lần khởi động + 20 lần đo, lấy trung vị / p95 / lớn nhất. Đo trọn một request HTTP thật
//    (fetch → backend `node server.js` chạy TIẾN TRÌNH RIÊNG như khi triển khai → SQL Server, cùng máy),
//    chưa tính thời gian trình duyệt vẽ bảng.
// 3. Ghi DATN/kiem-thu/ket-qua-hieu-nang.json + DATN/M8-do-hieu-nang.md.
//
// Vì sao không dùng supertest như các file *.test.js: khách và máy chủ chung MỘT tiến trình, supertest mặc định mở – đóng
// một kết nối TCP mỗi request → node trên Windows sập ở tầng native (mã 0xC0000409, không kịp in lỗi). Nguyên nhân + cách
// sửa cho bộ kiểm thử: M8 mục 7.1 (tests/helpers/api.js giữ 1 kết nối). Ở đây vẫn để backend chạy riêng vì đúng với cách
// hệ thống chạy thật khi triển khai.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';
import { QueryTypes } from 'sequelize';
import sequelize, { tenCSDL } from '../../config/db.js';
import { TK, MAT_KHAU_DEMO } from '../helpers/api.js';

const BACKEND = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const DATN = path.resolve(BACKEND, '../DATN');
const CONG = 5099;   // 5002 có thể đang chạy bản demo
const GOC = `http://localhost:${CONG}`;
const SO_LAN_DO = 20;

// Quy mô cần dựng (B1 mục chỉ số K6)
const QUY_MO = { hangHoa: 830, thanhPham: 80, btpCap1: 75, btpCap2: 75, maConTon: 480,
  phieuNhapMua: 400, dongMoiPhieuNhap: 3, phieuXuat: 600, phieuDeNghi: 1000, keHoachMo: 20 };

// Số giả ngẫu nhiên có hạt giống (mulberry32)
let hat = 20261103;
const ngauNhien = () => {
  hat = (hat + 0x6d2b79f5) | 0;
  let t = Math.imul(hat ^ (hat >>> 15), 1 | hat);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const soNguyen = (a, b) => a + Math.floor(ngauNhien() * (b - a + 1));
const chon = (ds) => ds[Math.floor(ngauNhien() * ds.length)];
const chonNhieu = (ds, n) => [...ds].sort(() => ngauNhien() - 0.5).slice(0, n);
const ngayThu = (i, tong) => new Date(Date.now() - (365 - Math.floor((i * 364) / tong)) * 86400000).toLocaleDateString('en-CA');

async function goi(phuongThuc, url, token, than) {
  const res = await fetch(GOC + url, {
    method: phuongThuc.toUpperCase(),
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(than ? { 'Content-Type': 'application/json' } : {}) },
    body: than ? JSON.stringify(than) : undefined,
  });
  const text = await res.text();
  const body = text ? JSON.parse(text) : null;
  if (res.status >= 300) throw new Error(`${phuongThuc.toUpperCase()} ${url} → ${res.status}: ${body?.message}`);
  return { status: res.status, body, text };
}

// Backend riêng: kế thừa NODE_ENV=test + DB_NAME_TEST (moiTruong.js) → trỏ đúng CSDL hiệu năng
let dangDong = false;
const mayChu = spawn(process.execPath, ['server.js'], { cwd: BACKEND, env: { ...process.env, PORT: String(CONG) }, stdio: ['ignore', 'ignore', 'inherit'] });
mayChu.on('exit', (ma) => {
  if (dangDong) return;
  console.error(`!! Backend thoát giữa chừng (mã ${ma}) — kết quả đo bỏ đi`);
  process.exit(1);
});
for (let i = 0; ; i++) {
  try { if ((await fetch(`${GOC}/api/health`)).ok) break; } catch { /* chưa mở cổng */ }
  if (i > 60) throw new Error(`Backend không lên ở cổng ${CONG}`);
  await new Promise((r) => setTimeout(r, 250));
}

const tk = {};
for (const [vaiTro, email] of Object.entries(TK)) tk[vaiTro] = (await goi('post', '/api/auth/login', null, { email, matKhau: MAT_KHAU_DEMO })).body.token;
const dem = async (sql) => (await sequelize.query(sql, { type: QueryTypes.SELECT }))[0];
// Id danh mục mẫu (tổ, kho) — chứng từ nhận khoá ngoại
const dm = await dem(`SELECT (SELECT Id FROM dbo.ToSanXuat WHERE maTo = 'TO-MAY') AS toMay,
  (SELECT Id FROM dbo.ToSanXuat WHERE maTo = 'TO-COMP') AS toComp, (SELECT Id FROM dbo.Kho WHERE maKho = 'KHO-DA') AS kho`);

// ---------------------------------------------------------------- 1. Sinh dữ liệu
async function sinhDuLieu() {
  const tg = {};
  let t0 = performance.now();
  const coSan = (await dem('SELECT COUNT(*) AS n FROM dbo.HangHoa')).n;
  const soVatTu = QUY_MO.hangHoa - coSan - QUY_MO.thanhPham - QUY_MO.btpCap1 - QUY_MO.btpCap2;
  const taoHang = async (ma, ten, loaiHangHoa, donViTinh) =>
    (await goi('post', '/api/hanghoa', tk.ADMIN, { maHangHoa: ma, tenHangHoa: ten, loaiHangHoa, donViTinh })).body.id;
  const vatTu = [];
  for (let i = 1; i <= soVatTu; i++) {
    vatTu.push(await taoHang(`HN-VT-${String(i).padStart(4, '0')}`, `Vật tư hiệu năng ${i}`, 'VAT_TU', i % 4 === 0 ? 'Met' : 'Cái'));
  }
  const b2 = [], b1 = [], tp = [];
  for (let i = 1; i <= QUY_MO.btpCap2; i++) b2.push(await taoHang(`HN-B2-${String(i).padStart(3, '0')}`, `Phôi hiệu năng ${i}`, 'BAN_THANH_PHAM', 'Cái'));
  for (let i = 1; i <= QUY_MO.btpCap1; i++) b1.push(await taoHang(`HN-B1-${String(i).padStart(3, '0')}`, `Cụm hiệu năng ${i}`, 'BAN_THANH_PHAM', 'Cái'));
  for (let i = 1; i <= QUY_MO.thanhPham; i++) tp.push(await taoHang(`HN-TP-${String(i).padStart(3, '0')}`, `Thành phẩm hiệu năng ${i}`, 'THANH_PHAM', 'Cái'));
  tg.hangHoa = performance.now() - t0;

  // BOM 3 cấp: thành phẩm → cụm (cấp 1) → phôi (cấp 2) → vật tư
  t0 = performance.now();
  const dongVT = (n) => chonNhieu(vatTu, n).map((vatTuId) => ({ vatTuId, soLuong: soNguyen(1, 40) / 4, haoHut_PhanTram: chon([0, 0, 2, 5]) }));
  const luuBOM = (thanhPhamId, danhSachVatTu) => goi('post', '/api/bom', tk.QUAN_DOC, { thanhPhamId, danhSachVatTu });
  for (const id of b2) await luuBOM(id, dongVT(4));
  for (const id of b1) await luuBOM(id, [...chonNhieu(b2, 2).map((vatTuId) => ({ vatTuId, soLuong: soNguyen(1, 3) })), ...dongVT(3)]);
  for (const id of tp) {
    await luuBOM(id, [...chonNhieu(b1, 2).map((vatTuId) => ({ vatTuId, soLuong: soNguyen(1, 2) })),
      { vatTuId: chon(b2), soLuong: soNguyen(1, 4) }, ...dongVT(4)]);
  }
  tg.bom = performance.now() - t0;

  // ~1.000 phiếu nhập – xuất trải đều 12 tháng: 100 phiếu đầu toàn nhập, sau đó cứ 3 phiếu có 1 nhập
  t0 = performance.now();
  const conTon = [...vatTu.slice(0, QUY_MO.maConTon - b2.length), ...b2];
  const ton = new Map();
  let luot = 0;   // dòng nhập phủ lần lượt đủ 480 mã còn tồn (B1), không bốc ngẫu nhiên
  const tongPhieuKho = QUY_MO.phieuNhapMua + QUY_MO.phieuXuat;
  for (let i = 0; i < tongPhieuKho; i++) {
    const laNhap = i < 100 || i % 3 === 0;
    const ngayThucHien = ngayThu(i, tongPhieuKho);
    if (laNhap) {
      const dong = Array.from({ length: QUY_MO.dongMoiPhieuNhap }, () => conTon[luot++ % conTon.length]).map((hangHoaId) => ({ hangHoaId, soLuong: soNguyen(50, 500), donGia: soNguyen(10, 2000) * 100 }));
      await goi('post', '/api/phieunhapxuat', tk.THU_KHO, { loaiPhieu: 'NHAP_MUA', ngayThucHien, doiTac: `NCC ${soNguyen(1, 40)}`, danhSachHang: dong });
      for (const d of dong) ton.set(d.hangHoaId, (ton.get(d.hangHoaId) ?? 0) + d.soLuong);
    } else {
      const coHang = [...ton].filter(([, sl]) => sl >= 20).map(([id]) => id);
      const dong = chonNhieu(coHang, 2).map((hangHoaId) => ({ hangHoaId, soLuong: soNguyen(1, 20) }));
      await goi('post', '/api/phieunhapxuat', tk.THU_KHO, {
        loaiPhieu: 'XUAT_SAN_XUAT', ngayThucHien, toSanXuatId: chon([dm.toMay, dm.toComp]), danhSachHang: dong,
      });
      for (const d of dong) ton.set(d.hangHoaId, ton.get(d.hangHoaId) - d.soLuong);
    }
  }
  tg.phieuKho = performance.now() - t0;

  // 1.000 phiếu đề nghị xuất NVL (chờ duyệt) — cỡ PDXB-0957 của bản đang chạy
  t0 = performance.now();
  for (let i = 0; i < QUY_MO.phieuDeNghi; i++) {
    await goi('post', '/api/phieudenghi', tk.QUAN_DOC, {
      loaiPhieu: 'XUAT_NVL', ngay: ngayThu(i, QUY_MO.phieuDeNghi), nguoiDeNghi: `Người đề nghị ${soNguyen(1, 25)}`,
      toSanXuatId: chon([dm.toMay, dm.toComp]), khoXuatId: dm.kho, lyDo: 'Dữ liệu đo hiệu năng',
      danhSachHang: chonNhieu(conTon, 2).map((hangHoaId) => ({ hangHoaId, slCan: soNguyen(1, 30) })),
    });
  }
  tg.phieuDeNghi = performance.now() - t0;

  // 20 kế hoạch đang mở (10 chờ duyệt + 10 đã duyệt) → bóc tách phải trừ phần đã cam kết của chúng
  t0 = performance.now();
  for (let i = 0; i < QUY_MO.keHoachMo; i++) {
    const kh = await goi('post', '/api/khsx', tk.QUAN_DOC, {
      toSanXuatId: chon([dm.toMay, dm.toComp]), trangThai: 'CHO_DUYET',
      danhSachThanhPham: chonNhieu(tp, 5).map((thanhPhamId) => ({ thanhPhamId, soLuong: soNguyen(20, 100) })),
    });
    if (i % 2) await goi('patch', `/api/khsx/${kh.body.id}/status`, tk.ADMIN, { trangThai: 'DA_DUYET' });
  }
  tg.keHoach = performance.now() - t0;
  return { tg, tp, vatTu };
}

// ---------------------------------------------------------------- 2. Đo
function thongKe(ms) {
  const s = [...ms].sort((a, b) => a - b);
  const p = (q) => s[Math.min(s.length - 1, Math.ceil(q * s.length) - 1)];
  return { lan: s.length, nhoNhat: s[0], trungVi: p(0.5), p95: p(0.95), lonNhat: s[s.length - 1] };
}

async function doThaoTac(ten, nguong, ham, { lan = SO_LAN_DO, ghiChu = '' } = {}) {
  const res = await ham();   // khởi động: nạp model, kế hoạch thực thi của SQL Server
  const ms = [];
  for (let i = 0; i < lan; i++) {
    const t = performance.now();
    await ham();
    ms.push(performance.now() - t);
  }
  const kq = { ten, nguongMs: nguong, ghiChu, kichThuocKB: Math.round(Buffer.byteLength(res.text ?? '') / 1024), ...thongKe(ms) };
  kq.dat = nguong ? kq.p95 < nguong : null;
  console.log(`${kq.dat === false ? '!!' : '=='} ${ten}: trung vị ${kq.trungVi.toFixed(0)} ms · p95 ${kq.p95.toFixed(0)} ms`);
  return kq;
}

console.log(`== CSDL ${tenCSDL}, backend riêng ở cổng ${CONG}: sinh dữ liệu cỡ thật qua API...`);
const t0 = performance.now();
const { tg, tp, vatTu } = await sinhDuLieu();
const tongSinh = performance.now() - t0;

const quyMo = await dem(`SELECT
  (SELECT COUNT(*) FROM dbo.HangHoa) AS hangHoa,
  (SELECT COUNT(*) FROM dbo.TonKho WHERE soLuong > 0) AS maConTon,
  (SELECT COUNT(*) FROM dbo.DinhMucBOM) AS bom,
  (SELECT COUNT(*) FROM dbo.DinhMucBOM_ChiTiet) AS dongBom,
  (SELECT COUNT(*) FROM dbo.PhieuNhapXuat) AS phieuKho,
  (SELECT COUNT(*) FROM dbo.PhieuNhapXuat WHERE loaiPhieu = 'NHAP_MUA') AS phieuNhapMua,
  (SELECT COUNT(*) FROM dbo.PhieuNhapXuat_ChiTiet ct JOIN dbo.PhieuNhapXuat p ON p.Id = ct.phieuId WHERE p.loaiPhieu = 'NHAP_MUA') AS dongNhapMua,
  (SELECT COUNT(*) FROM dbo.TheKho) AS theKho,
  (SELECT COUNT(*) FROM dbo.PhieuDeNghi) AS phieuDeNghi,
  (SELECT COUNT(*) FROM dbo.KeHoachSanXuat WHERE trangThai IN ('CHO_DUYET', 'DA_DUYET')) AS keHoachMo`);
const may = await dem(`SELECT CAST(SERVERPROPERTY('ProductVersion') AS NVARCHAR(30)) AS phienBan,
  CAST(SERVERPROPERTY('Edition') AS NVARCHAR(60)) AS banSQL`);
console.log('== Quy mô:', quyMo);

const hom = new Date().toLocaleDateString('en-CA');
const dauThang = `${hom.slice(0, 8)}01`;
const namTruoc = new Date(Date.now() - 365 * 86400000).toLocaleDateString('en-CA');
const ke5 = tp.slice(0, 5).map((thanhPhamId) => ({ thanhPhamId, soLuong: 100 }));
const ke20 = tp.slice(0, 20).map((thanhPhamId) => ({ thanhPhamId, soLuong: 100 }));
const ke80 = tp.map((thanhPhamId) => ({ thanhPhamId, soLuong: 100 }));
const G = (url, token = tk.ADMIN) => () => goi('get', url, token);
const bocTach = (ds, chiCapMot) => () => goi('post', '/api/khsx/boc-tach', tk.QUAN_DOC, { danhSachThanhPham: ds, chiCapMot });

const ketQua = [
  // K6 — hai mục tiêu chính
  await doThaoTac('Bóc tách 1 kế hoạch 5 thành phẩm — nổ tới NVL gốc (BOM 3 cấp, trừ cam kết 20 KH đang mở)', 3000, bocTach(ke5, false)),
  await doThaoTac('Bóc tách 1 kế hoạch 5 thành phẩm — chỉ cấp 1', 3000, bocTach(ke5, true)),
  await doThaoTac('Bóc tách kế hoạch lớn 20 thành phẩm — nổ tới NVL gốc', 3000, bocTach(ke20, false)),
  await doThaoTac('Bóc tách toàn bộ 80 thành phẩm cùng lúc — nổ tới NVL gốc', 3000, bocTach(ke80, false), { lan: 5, ghiChu: 'trường hợp cực đoan' }),
  await doThaoTac('Mở danh sách phiếu nhập – xuất (trang 1 / ~1.000 phiếu)', 2000, G('/api/phieunhapxuat?page=1&limit=20')),
  await doThaoTac('Danh sách phiếu nhập – xuất: tìm từ khoá + lọc 3 tháng', 2000, G(`/api/phieunhapxuat?page=1&limit=20&keyword=NCC%201&fromDate=${new Date(Date.now() - 90 * 86400000).toLocaleDateString('en-CA')}&toDate=${hom}`)),
  await doThaoTac('Danh sách phiếu nhập – xuất: trang cuối', 2000, G('/api/phieunhapxuat?page=50&limit=20')),
  await doThaoTac('Toàn bộ phiếu nhập – xuất KHÔNG phân trang (~1.000 phiếu kèm dòng hàng)', 2000, G('/api/phieunhapxuat'), { lan: 5, ghiChu: 'giao diện không gọi kiểu này' }),
  await doThaoTac('Mở danh sách phiếu đề nghị (trang 1 / 1.000 phiếu)', 2000, G('/api/phieudenghi?page=1&limit=20')),
  await doThaoTac('Danh sách phiếu đề nghị: tìm theo tên tổ + lọc chờ duyệt', 2000, G(`/api/phieudenghi?page=1&limit=20&trangThai=CHO_DUYET&keyword=${encodeURIComponent('May')}`)),
  await doThaoTac('Danh sách phiếu đề nghị của tổ trưởng (lọc tổ mình)', 2000, G('/api/phieudenghi?page=1&limit=20', tk.TO_TRUONG)),
  // Các màn hình còn lại
  await doThaoTac('Báo cáo nhập – xuất – tồn 1 tháng', 2000, G(`/api/tonkho/baocao?fromDate=${dauThang}&toDate=${hom}`)),
  await doThaoTac('Báo cáo nhập – xuất – tồn 12 tháng', 2000, G(`/api/tonkho/baocao?fromDate=${namTruoc}&toDate=${hom}`)),
  await doThaoTac('Tồn kho toàn bộ mặt hàng', 2000, G('/api/tonkho')),
  await doThaoTac('Thẻ kho 1 mặt hàng (cả năm)', 2000, G(`/api/tonkho/lichsu?maHangHoa=HN-VT-0001&fromDate=${namTruoc}&toDate=${hom}`)),
  await doThaoTac('Danh sách hàng hoá đầy đủ (830 mã, ô chọn)', 2000, G('/api/hanghoa')),
  await doThaoTac('Danh sách hàng hoá có tìm kiếm + phân trang', 2000, G(`/api/hanghoa?page=1&keyword=${encodeURIComponent('hiệu năng 1')}`)),
  await doThaoTac('Trang chủ (dashboard)', 2000, G('/api/dashboard')),
  await doThaoTac('Tiến độ tổ (tổ trưởng)', 2000, G('/api/dashboard/tien-do-to', tk.TO_TRUONG)),
  await doThaoTac('Danh sách kế hoạch sản xuất', 2000, G('/api/khsx')),
  // Ghi: mỗi lần đo tạo thêm 1 phiếu / 1 kế hoạch thật
  await doThaoTac('Lưu phiếu nhập mua 3 dòng (tính lại giá vốn bình quân, ghi thẻ kho)', 2000,
    () => goi('post', '/api/phieunhapxuat', tk.THU_KHO, { loaiPhieu: 'NHAP_MUA', danhSachHang: vatTu.slice(0, 3).map((hangHoaId) => ({ hangHoaId, soLuong: 10, donGia: 5000 })) })),
  await doThaoTac('Lưu kế hoạch 5 thành phẩm (bóc tách cả hai cấp + lưu nhu cầu)', 3000,
    () => goi('post', '/api/khsx', tk.QUAN_DOC, { toSanXuatId: dm.toMay, danhSachThanhPham: ke5 }), { lan: 10 }),
];

// K4 trên chính bộ dữ liệu vừa dựng: tồn kho = tồn sau ở dòng thẻ kho cuối; không mã nào âm (cùng câu SQL với mod5.phieuNhapXuat)
const k4 = await dem(`SELECT
  (SELECT COUNT(*) FROM dbo.TonKho) AS soMa,
  (SELECT COUNT(*) FROM dbo.TonKho tk CROSS APPLY (SELECT TOP 1 tonSau FROM dbo.TheKho
     WHERE hangHoaId = tk.hangHoaId AND loaiTon = 'THUONG' ORDER BY Id DESC) cuoi WHERE cuoi.tonSau <> tk.soLuong) AS lech,
  (SELECT COUNT(*) FROM dbo.TonKho WHERE soLuong < 0 OR soLuongCachLy < 0) AS am`);
console.log('== K4:', k4);
dangDong = true;
mayChu.kill();
await sequelize.close();

// ---------------------------------------------------------------- 3. Ghi kết quả
const moiTruong = {
  thoiDiem: new Date().toISOString(), cpu: os.cpus()[0]?.model.trim(), soLoi: os.cpus().length,
  ramGB: Math.round(os.totalmem() / 1073741824), heDieuHanh: `${os.type()} ${os.release()}`, node: process.version,
  sqlServer: `${may.banSQL} ${may.phienBan}`, csdl: tenCSDL,
};
fs.writeFileSync(path.join(DATN, 'kiem-thu', 'ket-qua-hieu-nang.json'), JSON.stringify({ moiTruong, quyMo, sinhDuLieuMs: tg, ketQua, k4 }, null, 1));

const giay = (ms) => (ms / 1000).toFixed(1);
const so = (n) => Number(n).toLocaleString('vi-VN');
const r = [];
r.push('# M8 — Đo hiệu năng (sinh tự động, chỉ số K6)');
r.push('');
r.push(`> Sinh bởi \`backend/tests/hieuNang/doHieuNang.js\` lúc **${moiTruong.thoiDiem.slice(0, 19).replace('T', ' ')} (UTC)**. **Không sửa tay** — chạy lại:`);
r.push('> `cd backend && npm run test:hieunang` (tạo mới CSDL `SmartFactory_HieuNang_Test`, khoảng vài phút).');
r.push('');
r.push('## 1. Môi trường đo');
r.push('');
r.push('| Hạng mục | Giá trị |');
r.push('|---|---|');
r.push(`| Máy | ${moiTruong.cpu} · ${moiTruong.soLoi} luồng · RAM ${moiTruong.ramGB} GB · ${moiTruong.heDieuHanh} |`);
r.push(`| CSDL | ${moiTruong.sqlServer} — cùng máy với backend |`);
r.push(`| Backend | Node ${moiTruong.node}, Express 5 + Sequelize, chạy tiến trình riêng (\`node server.js\`, cổng ${CONG}); đo bằng \`fetch\` qua HTTP thật |`);
r.push(`| Cách đo | Mỗi thao tác: 1 lần khởi động + ${SO_LAN_DO} lần đo liên tiếp (ít hơn ở thao tác nặng, ghi ở cột *Lần*). Ngưỡng **so với p95** — 95% số lần đo phải nhanh hơn ngưỡng. |`);
r.push('');
r.push('## 2. Quy mô dữ liệu đã dựng');
r.push('');
r.push('Toàn bộ sinh qua **chính API** của hệ thống (không chèn thẳng SQL) — tồn kho, thẻ kho, giá vốn bình quân, nhu cầu kế hoạch nhất quán như dùng thật.');
r.push('');
r.push('| Đối tượng | Xưởng thật (B1, khảo sát 2026-08-24) | CSDL đo |');
r.push('|---|---:|---:|');
r.push(`| Mã hàng hoá | 830 | ${so(quyMo.hangHoa)} |`);
r.push(`| Mã còn tồn *(gồm cả mã của dữ liệu mẫu)* | 480 | ${so(quyMo.maConTon)} |`);
r.push(`| Định mức BOM (3 cấp: thành phẩm → cụm → phôi → vật tư) | — | ${so(quyMo.bom)} BOM / ${so(quyMo.dongBom)} dòng |`);
r.push(`| Phiếu nhập – xuất kho | ~1.000 | ${so(quyMo.phieuKho)} |`);
r.push(`| Phiếu nhập mua / dòng hàng | 379 / 1.180 | ${so(quyMo.phieuNhapMua)} / ${so(quyMo.dongNhapMua)} |`);
r.push(`| Dòng thẻ kho | — | ${so(quyMo.theKho)} |`);
r.push(`| Phiếu đề nghị | ~1.000 (đã tới PDXB-0957) | ${so(quyMo.phieuDeNghi)} |`);
r.push(`| Kế hoạch đang mở (chờ duyệt + đã duyệt) | 4 | ${so(quyMo.keHoachMo)} |`);
r.push('');
r.push(`Thời gian sinh dữ liệu: ${giay(tongSinh)} giây (hàng hoá ${giay(tg.hangHoa)} · BOM ${giay(tg.bom)} · phiếu kho ${giay(tg.phieuKho)} · phiếu đề nghị ${giay(tg.phieuDeNghi)} · kế hoạch ${giay(tg.keHoach)}).`);
r.push(`→ Lưu một phiếu nhập – xuất trung bình **${(tg.phieuKho / (QUY_MO.phieuNhapMua + QUY_MO.phieuXuat)).toFixed(0)} ms** (gồm kiểm tồn, giá vốn, thẻ kho trong transaction).`);
r.push('');
r.push('## 3. Kết quả');
r.push('');
r.push('| # | Thao tác | Lần | Trung vị (ms) | p95 (ms) | Lớn nhất (ms) | Dữ liệu trả về (KB) | Ngưỡng | Kết quả |');
r.push('|---:|---|---:|---:|---:|---:|---:|---:|---|');
ketQua.forEach((k, i) => {
  r.push(`| ${i + 1} | ${k.ten}${k.ghiChu ? ` *(${k.ghiChu})*` : ''} | ${k.lan} | ${k.trungVi.toFixed(0)} | ${k.p95.toFixed(0)} | ${k.lonNhat.toFixed(0)} | ${k.kichThuocKB} | < ${giay(k.nguongMs)} s | ${k.dat ? '✅ Đạt' : '❌ Vượt'} |`);
});
r.push('');
const k6 = [ketQua[0], ketQua[4]];
r.push(`**K6:** bóc tách 1 kế hoạch p95 = **${k6[0].p95.toFixed(0)} ms** (ngưỡng 3.000 ms) · mở danh sách khi có ~1.000 phiếu p95 = **${k6[1].p95.toFixed(0)} ms** (ngưỡng 2.000 ms) → ${k6.every((k) => k.dat) ? '**đạt**' : '**chưa đạt**'}.`);
r.push(`Toàn bộ: ${ketQua.filter((k) => k.dat).length}/${ketQua.length} thao tác dưới ngưỡng.`);
r.push('');
r.push(`**K4 trên CSDL này** (sau khi sinh dữ liệu và đo): ${so(k4.soMa)} mã có dòng tồn kho — **${k4.lech} mã** lệch giữa tồn kho và dòng thẻ kho cuối, **${k4.am} mã** tồn âm.`);
r.push('');
fs.writeFileSync(path.join(DATN, 'M8-do-hieu-nang.md'), r.join('\n'));
console.log(`== M8-do-hieu-nang.md: ${ketQua.filter((k) => k.dat).length}/${ketQua.length} thao tác dưới ngưỡng`);
process.exit(ketQua.every((k) => k.dat) && !k4.lech && !k4.am ? 0 : 1);
