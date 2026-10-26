import fs from 'fs';

const apply = (file, patches) => {
  let s = fs.readFileSync(file, 'utf8');
  const thieu = patches.filter(([a]) => !s.includes(a)).map(([, , n]) => n);
  if (thieu.length) { console.error(`[${file}] KHONG TIM THAY: ${thieu.join(', ')}`); process.exit(1); }
  patches.forEach(([a, b, n]) => { s = s.replace(a, b); console.log(`  OK: ${n}`); });
  fs.writeFileSync(file, s, 'utf8');
  console.log(`  → da ghi ${file}\n`);
};

// ── lenhSanXuatController: làm đủ số → CHO_QC, không tự HOÀN THÀNH ────────
console.log('controllers/lenhSanXuatController.js');
apply('controllers/lenhSanXuatController.js', [
  [
    `    // Tự động chuyển trạng thái
    const allDone = lenh.danhSachSanPham.every(i => i.soLuongDaLam >= i.soLuongYeuCau);
    const anyProgress = lenh.danhSachSanPham.some(i => i.soLuongDaLam > 0);

    if (allDone) lenh.trangThai = 'HOAN_THANH';
    else if (anyProgress) lenh.trangThai = 'DANG_THUC_HIEN';`,
    `    // Tự động chuyển trạng thái.
    // ⚠️ Làm đủ số KHÔNG có nghĩa là xong: phải qua QC mới đóng được lệnh.
    // Tổ SX báo đủ → CHO_QC. Chỉ dongBoKetQuaQC() mới đặt được HOAN_THANH.
    const allDone = lenh.danhSachSanPham.every(i => i.soLuongDaLam >= i.soLuongYeuCau);
    const anyProgress = lenh.danhSachSanPham.some(i => i.soLuongDaLam > 0);

    if (allDone) lenh.trangThai = 'CHO_QC';
    else if (anyProgress) lenh.trangThai = 'DANG_THUC_HIEN';`,
    'capNhatTienDo -> CHO_QC',
  ],
  [
    `    const { trangThai } = req.body;
    const allowed = ['CHUA_THUC_HIEN', 'DANG_THUC_HIEN', 'HOAN_THANH', 'DA_HUY'];
    if (!allowed.includes(trangThai)) {`,
    `    const { trangThai } = req.body;
    const allowed = ['CHUA_THUC_HIEN', 'DANG_THUC_HIEN', 'CHO_QC', 'HOAN_THANH', 'DA_HUY'];

    // Không cho đặt tay HOAN_THANH khi QC chưa kết luận hết — nếu không thì
    // vòng kiểm soát chất lượng bị vô hiệu bằng đúng một cú bấm nút.
    if (trangThai === 'HOAN_THANH') {
      const lenhHienTai = await LenhSanXuat.findById(req.params.id);
      if (lenhHienTai && lenhHienTai.trangThai !== 'DA_HUY') {
        const chuaChot = lenhHienTai.danhSachSanPham.filter(
          (sp) => (sp.soLuongDat || 0) + (sp.soLuongHuy || 0) < sp.soLuongDaLam
        );
        if (chuaChot.length > 0) {
          return res.status(400).json({
            message: 'Chưa thể hoàn thành: còn hàng chưa có kết luận QC. Hãy nhập phiếu kiểm định đầu ra cho lệnh này.',
          });
        }
      }
    }

    if (!allowed.includes(trangThai)) {`,
    'chan dat tay HOAN_THANH',
  ],
]);

// ── qaqcController: nhận lenhSanXuat, kiểm tính hợp lệ, đồng bộ về lệnh ───
console.log('controllers/qaqcController.js');
apply('controllers/qaqcController.js', [
  [
    `import KiemTraChatLuong from '../models/KiemTraChatLuong.js';
import HangHoa from '../models/HangHoa.js';
import logger from '../utils/logger.js';`,
    `import KiemTraChatLuong from '../models/KiemTraChatLuong.js';
import HangHoa from '../models/HangHoa.js';
import LenhSanXuat from '../models/LenhSanXuat.js';
import logger from '../utils/logger.js';
import { dongBoKetQuaQC } from '../utils/dongBoQC.js';

// Chuẩn hoá & kiểm tra từng dòng kiểm tra.
// Hàng lỗi chỉ có 2 đường: sửa lại hoặc huỷ — tổng phải khớp số kiểm tra.
const chuanHoaDongKiemTra = (danhSach) =>
  (danhSach || []).map((dong, i) => {
    const kiemTra = Number(dong.soLuongKiemTra) || 0;
    const dat = Number(dong.soLuongDat) || 0;
    const suaLai = Number(dong.soLuongSuaLai) || 0;
    // Tương thích ngược: phiếu cũ chỉ có soLuongLoi, chưa tách sửa lại / huỷ
    const huy = dong.soLuongHuy !== undefined
      ? Number(dong.soLuongHuy) || 0
      : Math.max(0, (Number(dong.soLuongLoi) || 0) - suaLai);

    if (dat + suaLai + huy !== kiemTra) {
      const e = new Error(
        \`Dòng \${i + 1}: đạt (\${dat}) + sửa lại (\${suaLai}) + huỷ (\${huy}) phải bằng số kiểm tra (\${kiemTra})\`
      );
      e.loiNghiepVu = true;
      throw e;
    }

    return { ...dong, soLuongKiemTra: kiemTra, soLuongDat: dat, soLuongSuaLai: suaLai, soLuongHuy: huy, soLuongLoi: suaLai + huy };
  });`,
    'helper chuan hoa',
  ],
  [
    `    const { loaiKiemDinh, phieuThamChieu, danhSachKiemTra, ketQua, ghiChu } = req.body;

    if (!danhSachKiemTra || danhSachKiemTra.length === 0) {
      return res.status(400).json({ message: 'Danh sách hàng hóa kiểm tra không được để trống' });
    }`,
    `    const { loaiKiemDinh, phieuThamChieu, danhSachKiemTra, ketQua, ghiChu, lenhSanXuat } = req.body;

    if (!danhSachKiemTra || danhSachKiemTra.length === 0) {
      return res.status(400).json({ message: 'Danh sách hàng hóa kiểm tra không được để trống' });
    }

    if (lenhSanXuat) {
      const lenh = await LenhSanXuat.findById(lenhSanXuat);
      if (!lenh) return res.status(400).json({ message: 'Không tìm thấy lệnh sản xuất được tham chiếu' });
      if (loaiKiemDinh !== 'DAU_RA') {
        return res.status(400).json({ message: 'Chỉ phiếu kiểm ĐẦU RA mới gắn được với lệnh sản xuất' });
      }
    }

    const dongDaChuanHoa = chuanHoaDongKiemTra(danhSachKiemTra);`,
    'createPhieu - nhan lenhSanXuat',
  ],
  [
    `      phieuThamChieu,
      danhSachKiemTra,
      ketQua,
      ghiChu
    });

    res.status(201).json(phieu);`,
    `      phieuThamChieu,
      lenhSanXuat: lenhSanXuat || null,
      danhSachKiemTra: dongDaChuanHoa,
      ketQua,
      ghiChu
    });

    // Kết quả QC quyết định lệnh sản xuất có được đóng hay không
    if (phieu.lenhSanXuat) await dongBoKetQuaQC(phieu.lenhSanXuat);

    res.status(201).json(phieu);`,
    'createPhieu - dong bo',
  ],
  [
    `    phieu.danhSachKiemTra = danhSachKiemTra || phieu.danhSachKiemTra;
    phieu.ketQua = ketQua || phieu.ketQua;
    phieu.ghiChu = ghiChu || phieu.ghiChu;

    const updatedPhieu = await phieu.save();
    res.json(updatedPhieu);`,
    `    if (danhSachKiemTra) phieu.danhSachKiemTra = chuanHoaDongKiemTra(danhSachKiemTra);
    phieu.ketQua = ketQua || phieu.ketQua;
    phieu.ghiChu = ghiChu || phieu.ghiChu;

    const updatedPhieu = await phieu.save();

    if (phieu.lenhSanXuat) await dongBoKetQuaQC(phieu.lenhSanXuat);

    res.json(updatedPhieu);`,
    'updatePhieu - dong bo',
  ],
  [
    `    logger.error('createPhieuKiemDinh failed', { message: error.message, stack: error.stack });`,
    `    if (error.loiNghiepVu) return res.status(400).json({ message: error.message });
    logger.error('createPhieuKiemDinh failed', { message: error.message, stack: error.stack });`,
    'tra loi nghiep vu - create',
  ],
  [
    `    logger.error('updatePhieuKiemDinh failed', { message: error.message, stack: error.stack });`,
    `    if (error.loiNghiepVu) return res.status(400).json({ message: error.message });
    logger.error('updatePhieuKiemDinh failed', { message: error.message, stack: error.stack });`,
    'tra loi nghiep vu - update',
  ],
  [
    `const POPULATE_QAQC = [
  { path: 'nguoiKiem', select: 'hoTen' },`,
    `const POPULATE_QAQC = [
  { path: 'nguoiKiem', select: 'hoTen' },
  { path: 'lenhSanXuat', select: 'maLenh toSanXuat trangThai' },`,
    'populate lenhSanXuat',
  ],
]);

// ── validators ───────────────────────────────────────────────────────────
console.log('validators/qaqcValidators.js');
apply('validators/qaqcValidators.js', [
  [
    `  body('danhSachKiemTra.*.soLuongLoi').isInt({ min: 0 }),
  body('danhSachKiemTra.*.loaiLoi').optional().isString().trim().isLength({ max: 200 })`,
    `  body('danhSachKiemTra.*.soLuongLoi').optional().isInt({ min: 0 }),
  body('danhSachKiemTra.*.soLuongSuaLai').optional().isInt({ min: 0 }),
  body('danhSachKiemTra.*.soLuongHuy').optional().isInt({ min: 0 }),
  body('lenhSanXuat').optional({ nullable: true }).isMongoId(),
  body('danhSachKiemTra.*.loaiLoi').optional().isString().trim().isLength({ max: 200 })`,
    'create validator',
  ],
  [
    `  body('danhSachKiemTra.*.soLuongLoi').optional().isInt({ min: 0 }),
  body('danhSachKiemTra.*.loaiLoi').optional().isString().trim().isLength({ max: 200 })
];`,
    `  body('danhSachKiemTra.*.soLuongLoi').optional().isInt({ min: 0 }),
  body('danhSachKiemTra.*.soLuongSuaLai').optional().isInt({ min: 0 }),
  body('danhSachKiemTra.*.soLuongHuy').optional().isInt({ min: 0 }),
  body('danhSachKiemTra.*.loaiLoi').optional().isString().trim().isLength({ max: 200 })
];`,
    'update validator',
  ],
]);

console.log('XONG');
