// MOD-4 · Phiếu kiểm tra chất lượng — SRS Bước 5 F4.4 (+ F4.5 khi gắn lệnh), story US-QC-01, QC-02, QC-03.
// Loại HANG_TRA_LAI (xử lý hàng trả lại, có ghi kho) là F4.6 — làm sau MOD-5 phiếu đề nghị.
import { Op } from 'sequelize';
import sequelize from '../config/db.js';
import NguoiDung from '../models/NguoiDung.js';
import HangHoa from '../models/HangHoa.js';
import { DoiTac } from '../models/DanhMuc.js';
import PhieuDeNghi from '../models/PhieuDeNghi.js';
import { LenhSanXuat, LenhSXSanPham, KiemTraChatLuong, QCChiTiet, LOAI_KIEM_DINH, KET_QUA_QC } from '../models/SanXuatQC.js';
import { khoaLenh, dongBoKetQuaQC } from '../services/dongBoQC.js';
import { LoiNghiepVu } from '../utils/loi.js';
import { sinhMa } from '../utils/sinhMa.js';

const HANG = ['id', 'maHangHoa', 'tenHangHoa', 'donViTinh', 'loaiHangHoa'];
const BAO_GOM = [
  { model: NguoiDung, as: 'nguoiKiem', attributes: ['id', 'hoTen'] },
  { model: LenhSanXuat, as: 'lenhSanXuat', attributes: ['id', 'maLenh', 'trangThai', 'toSanXuat'] },
  { model: PhieuDeNghi, as: 'phieuDeNghi', attributes: ['id', 'maPhieu', 'loaiPhieu', 'trangThai', 'boPhan'] },
  { model: DoiTac, as: 'nhaCungCap', attributes: ['id', 'maDoiTac', 'tenDoiTac'] },
  { model: QCChiTiet, as: 'danhSachKiemTra', include: [{ model: HangHoa, as: 'hangHoa', attributes: HANG }] },
];
const THU_TU_DONG = [{ model: QCChiTiet, as: 'danhSachKiemTra' }, 'id', 'ASC'];
const DA_KET_LUAN = (ketQua) => ketQua !== 'CHO_KIEM_TRA';

async function taiPhieu(id, transaction) {
  const phieu = await KiemTraChatLuong.findByPk(id, { include: BAO_GOM, order: [THU_TU_DONG], transaction });
  if (!phieu) throw new LoiNghiepVu(404, 'Không tìm thấy phiếu kiểm tra chất lượng');
  return phieu;
}

// Lệnh được gắn (chỉ ĐẦU RA): tồn tại, chưa huỷ, chưa hoàn thành. Lệnh hoàn thành thì KHOÁ — kế hoạch của nó đã Hoàn thành
// (trạng thái cuối), cho sửa kết quả QC sẽ mở lại lệnh mà kế hoạch không mở lại được → hai bên lệch nhau
async function kiemLenhGan(lenhId, transaction) {
  const lenh = await LenhSanXuat.findByPk(lenhId, {
    include: [{ model: LenhSXSanPham, as: 'danhSachSanPham' }], transaction,
  });
  if (!lenh) throw new LoiNghiepVu(400, 'Không tìm thấy lệnh sản xuất được tham chiếu');
  if (lenh.trangThai === 'DA_HUY') throw new LoiNghiepVu(400, `Lệnh ${lenh.maLenh} đã huỷ — không ghi kết quả QC được`);
  if (lenh.trangThai === 'HOAN_THANH') {
    throw new LoiNghiepVu(400, `Lệnh ${lenh.maLenh} đã hoàn thành — không thêm / sửa kết quả QC được nữa`);
  }
  return lenh;
}

// Kiểm toàn bộ phiếu trước khi ghi (F4.4 bước 1–5). Trả các dòng đã chuẩn hoá (cỡ lô, số lỗi do máy chủ tính)
async function kiemPhieu(body, transaction) {
  const { loaiKiemDinh, lenhSanXuatId, phieuDeNghiId, nhaCungCapId } = body;
  const hinhThucKiem = body.hinhThucKiem || 'TOAN_BO';
  const ketQua = body.ketQua || 'CHO_KIEM_TRA';

  if (lenhSanXuatId && loaiKiemDinh !== 'DAU_RA') {
    throw new LoiNghiepVu(400, 'Chỉ phiếu kiểm ĐẦU RA mới gắn được với lệnh sản xuất'); // US-QC-01 AC5 (CSDL: CK_QC_lenhChiDauRa)
  }
  if (phieuDeNghiId && loaiKiemDinh !== 'XUAT_KHO') {
    throw new LoiNghiepVu(400, 'Chỉ phiếu kiểm hàng xuất kho mới gắn được phiếu đề nghị');
  }
  if (nhaCungCapId) throw new LoiNghiepVu(400, 'Chỉ phiếu xử lý hàng trả lại mới chọn nhà cung cấp');

  if (loaiKiemDinh === 'XUAT_KHO') { // US-QC-02 AC2, AC3
    if (!phieuDeNghiId) throw new LoiNghiepVu(400, 'Phiếu kiểm hàng xuất kho phải chọn phiếu Xuất NVL');
    const pdn = await PhieuDeNghi.findByPk(phieuDeNghiId, { transaction });
    if (!pdn || pdn.loaiPhieu !== 'XUAT_NVL') throw new LoiNghiepVu(400, 'Phiếu được kiểm phải là phiếu Xuất NVL');
    if (!['DA_DUYET', 'HOAN_THANH'].includes(pdn.trangThai)) throw new LoiNghiepVu(400, `Phiếu ${pdn.maPhieu} chưa được duyệt xuất`);
  }
  const lenh = lenhSanXuatId ? await kiemLenhGan(lenhSanXuatId, transaction) : null;
  const sanPhamCuaLenh = new Set(lenh?.danhSachSanPham.map((d) => d.sanPhamId));

  const cacHang = await HangHoa.findAll({
    where: { id: [...new Set(body.danhSachKiemTra.map((d) => d.hangHoaId))] }, attributes: HANG, transaction,
  });
  const theoId = new Map(cacHang.map((h) => [h.id, h]));
  const cacDong = body.danhSachKiemTra.map((d, i) => {
    const n = i + 1;
    const hh = theoId.get(d.hangHoaId);
    if (!hh) throw new LoiNghiepVu(400, `Dòng ${n}: không tìm thấy hàng hoá ID ${d.hangHoaId}`);
    // Bản gốc âm thầm bỏ qua dòng lạ khi cộng vào lệnh → QC tưởng đã ghi mà lệnh không nhận
    if (lenh && !sanPhamCuaLenh.has(hh.id)) throw new LoiNghiepVu(400, `Dòng ${n}: [${hh.maHangHoa}] ${hh.tenHangHoa} không thuộc lệnh ${lenh.maLenh}`);
    if (d.soLuongTraNCC > 0) throw new LoiNghiepVu(400, `Dòng ${n}: chỉ phiếu xử lý hàng trả lại mới ghi được trả nhà cung cấp`);

    const kiem = d.soLuongKiemTra;
    const [dat, sua, huy] = [d.soLuongDat ?? 0, d.soLuongSuaLai ?? 0, d.soLuongHuy ?? 0];
    // Kiểm toàn bộ: cỡ lô CHÍNH LÀ số kiểm (máy chủ tự đặt) · kiểm xác suất: lô ≥ mẫu (US-QC-01 AC4)
    const lo = hinhThucKiem === 'TOAN_BO' ? kiem : (d.soLuongLo ?? 0);
    if (lo < kiem) throw new LoiNghiepVu(400, `Dòng ${n}: cỡ lô (${lo}) phải lớn hơn hoặc bằng số mẫu kiểm (${kiem})`);
    // Phiếu ĐÃ KẾT LUẬN: mỗi sản phẩm được kiểm phải có đúng một kết luận; phiếu nháp được để trống (US-QC-01 AC2, AC3)
    if (DA_KET_LUAN(ketQua) && dat + sua + huy !== kiem) {
      throw new LoiNghiepVu(400, `Dòng ${n}: đạt (${dat}) + sửa lại (${sua}) + huỷ (${huy}) phải bằng số kiểm tra (${kiem})`);
    }
    return {
      hangHoaId: hh.id, soLuongLo: lo, soLuongKiemTra: kiem, soLuongDat: dat, soLuongSuaLai: sua, soLuongHuy: huy,
      soLuongTraNCC: 0, soLuongLoi: sua + huy, // số lỗi tự tính, không nhận số trình duyệt gửi (CK_QCCT_soLuongLoi)
      loaiLoi: d.loaiLoi || null,
    };
  });

  return {
    dau: {
      loaiKiemDinh, hinhThucKiem, ketQua,
      lenhSanXuatId: lenh?.id ?? null,
      phieuDeNghiId: loaiKiemDinh === 'XUAT_KHO' ? phieuDeNghiId : null,
      phieuThamChieu: body.phieuThamChieu || null,
      ghiChu: body.ghiChu || null,
    },
    cacDong,
  };
}

// F4.4 · GET /api/qaqc — ADMIN, QA_QC. ?loaiKiemDinh= · ?ketQua= · ?lenhSanXuatId= · ?fromDate=&toDate= (ngày lập) · ?page=&limit=
export const getDanhSachKiemDinh = async (req, res) => {
  const { loaiKiemDinh, ketQua, lenhSanXuatId, fromDate, toDate } = req.query;
  const where = {};
  if (LOAI_KIEM_DINH.includes(loaiKiemDinh)) where.loaiKiemDinh = loaiKiemDinh;
  if (KET_QUA_QC.includes(ketQua)) where.ketQua = ketQua;
  if (lenhSanXuatId) where.lenhSanXuatId = parseInt(lenhSanXuatId, 10) || 0;
  if (fromDate && toDate && fromDate > toDate) throw new LoiNghiepVu(400, 'Khoảng thời gian không hợp lệ');
  if (fromDate || toDate) {
    where.createdAt = {};
    if (fromDate) where.createdAt[Op.gte] = new Date(`${String(fromDate).slice(0, 10)}T00:00:00`);
    if (toDate) {
      const sau = new Date(`${String(toDate).slice(0, 10)}T00:00:00`);
      sau.setDate(sau.getDate() + 1);
      where.createdAt[Op.lt] = sau;
    }
  }
  const order = [['createdAt', 'DESC'], ['id', 'DESC'], THU_TU_DONG];
  if (!req.query.page) return res.json(await KiemTraChatLuong.findAll({ where, include: BAO_GOM, order }));

  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 15));
  const { count, rows } = await KiemTraChatLuong.findAndCountAll({
    where, include: BAO_GOM, order, limit, offset: (page - 1) * limit, distinct: true,
  });
  res.json({ data: rows, total: count, page, pages: Math.ceil(count / limit) });
};

// F4.4 · POST /api/qaqc — ADMIN, QA_QC
export const taoPhieuKiemDinh = async (req, res) => {
  const id = await sequelize.transaction(async (t) => {
    // Khoá lệnh TRƯỚC khi ghi: hai phiếu QC cùng lúc cho một lệnh phải cộng lần lượt (services/dongBoQC.js)
    if (req.body.lenhSanXuatId) await khoaLenh(req.body.lenhSanXuatId, t);
    const { dau, cacDong } = await kiemPhieu(req.body, t);
    const phieu = await KiemTraChatLuong.create({ ...dau, maKiemTra: await sinhMa('QC', t), nguoiKiemId: req.user.id }, { transaction: t });
    await QCChiTiet.bulkCreate(cacDong.map((d) => ({ ...d, kiemTraId: phieu.id })), { transaction: t });
    if (dau.lenhSanXuatId) await dongBoKetQuaQC(dau.lenhSanXuatId, t); // F4.5 — cùng transaction
    return phieu.id;
  });
  res.status(201).json(await taiPhieu(id));
};

// F4.4 · PUT /api/qaqc/:id — ADMIN, QA_QC. Thay toàn bộ nội dung phiếu; người kiểm giữ nguyên người lập
export const suaPhieuKiemDinh = async (req, res) => {
  await sequelize.transaction(async (t) => {
    const cu = await KiemTraChatLuong.findByPk(req.params.id, { transaction: t });
    if (!cu) throw new LoiNghiepVu(404, 'Không tìm thấy phiếu kiểm tra chất lượng');
    if (cu.daGhiKho) { // F4.6 — phiếu đã sinh phiếu kho thì khoá
      throw new LoiNghiepVu(400, 'Phiếu đã ghi kho (đã sinh phiếu nhập/xuất) — chỉ sửa được ghi chú. Sai sót thì lập phiếu kho điều chỉnh.');
    }
    // Phiếu có thể chuyển sang lệnh khác → khoá CẢ lệnh cũ lẫn lệnh mới, theo thứ tự id để hai giao dịch không chờ vòng nhau
    const cacLenh = [...new Set([cu.lenhSanXuatId, req.body.lenhSanXuatId].filter(Boolean))].sort((a, b) => a - b);
    for (const lenhId of cacLenh) await khoaLenh(lenhId, t);
    if (cu.lenhSanXuatId) await kiemLenhGan(cu.lenhSanXuatId, t); // lệnh cũ đã hoàn thành → không sửa được phiếu của nó

    const { dau, cacDong } = await kiemPhieu(req.body, t);
    await cu.update(dau, { transaction: t });
    await QCChiTiet.destroy({ where: { kiemTraId: cu.id }, transaction: t });
    await QCChiTiet.bulkCreate(cacDong.map((d) => ({ ...d, kiemTraId: cu.id })), { transaction: t });
    for (const lenhId of cacLenh) await dongBoKetQuaQC(lenhId, t);
  });
  res.json(await taiPhieu(req.params.id));
};
