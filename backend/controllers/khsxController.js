// MOD-3 · Kế hoạch sản xuất + bóc tách nhu cầu vật tư — SRS Bước 5 F3.2–F3.5, story US-QD-02, QD-03, AD-03.
import sequelize from '../config/db.js';
import NguoiDung from '../models/NguoiDung.js';
import HangHoa from '../models/HangHoa.js';
import { KeHoachSanXuat, KHSXThanhPham, KHSXVatTu, TRANG_THAI_KH } from '../models/BomKeHoach.js';
import { LenhSanXuat } from '../models/SanXuatQC.js';
import { ToSanXuat } from '../models/DanhMuc.js';
import { bocTach, timVongLap, luuNhuCauKeHoach, damBaoNhuCau } from '../services/mrpService.js';
import { LoiNghiepVu } from '../utils/loi.js';
import { layToSanXuat } from '../utils/danhMucHopLe.js';
import { sinhMa } from '../utils/sinhMa.js';
import logger from '../utils/logger.js';

const TEN_TRANG_THAI = { DANG_LAP: 'Đang lập', CHO_DUYET: 'Chờ duyệt', DA_DUYET: 'Đã duyệt', HOAN_THANH: 'Hoàn thành', DA_HUY: 'Đã huỷ' };
// Người lập (Quản đốc) chỉ được lưu nháp hoặc gửi duyệt — DUYỆT chỉ qua PATCH /:id/status của Quản trị (US-QD-03 AC5 🔧)
const TRANG_THAI_NGUOI_LAP = ['DANG_LAP', 'CHO_DUYET'];
// F3.4 — sơ đồ trạng thái. DA_DUYET → HOAN_THANH do HỆ THỐNG đặt khi lệnh sản xuất của kế hoạch hoàn thành (Q1, MOD-4)
const CHUYEN_DUOC = {
  DANG_LAP: ['CHO_DUYET', 'DA_HUY'],
  CHO_DUYET: ['DA_DUYET', 'DANG_LAP', 'DA_HUY'],
  DA_DUYET: ['DA_HUY'],
  HOAN_THANH: [],
  DA_HUY: [],
};

const HANG = ['id', 'maHangHoa', 'tenHangHoa', 'donViTinh', 'loaiHangHoa'];
const BAO_GOM = [
  { model: ToSanXuat, as: 'toSanXuat', attributes: ['id', 'maTo', 'tenTo'] },
  { model: NguoiDung, as: 'nguoiLap', attributes: ['id', 'hoTen'] },
  { model: NguoiDung, as: 'nguoiDuyet', attributes: ['id', 'hoTen'] },
  { model: KHSXThanhPham, as: 'danhSachThanhPham', include: [{ model: HangHoa, as: 'thanhPham', attributes: HANG }] },
  { model: KHSXVatTu, as: 'bangVatTuCanThiet', include: [{ model: HangHoa, as: 'vatTu', attributes: HANG }] },
];
const THU_TU_CON = [
  [{ model: KHSXThanhPham, as: 'danhSachThanhPham' }, 'id', 'ASC'],
  [{ model: KHSXVatTu, as: 'bangVatTuCanThiet' }, 'canMuaThem', 'DESC'],
];

async function taiKeHoach(id, transaction) {
  const kh = await KeHoachSanXuat.findByPk(id, { include: BAO_GOM, order: THU_TU_CON, transaction });
  if (!kh) throw new LoiNghiepVu(404, 'Không tìm thấy kế hoạch sản xuất');
  return kh;
}

// Danh sách thành phẩm: ≥ 1 dòng, số lượng nguyên dương, mỗi mã phải là Thành phẩm / Bán thành phẩm
async function kiemDanhSachThanhPham(danhSach) {
  if (!Array.isArray(danhSach) || danhSach.length === 0) {
    throw new LoiNghiepVu(400, 'Vui lòng chọn ít nhất một thành phẩm để sản xuất');
  }
  const cacMa = await HangHoa.findAll({ where: { id: [...new Set(danhSach.map((d) => d.thanhPhamId))] } });
  const theoId = new Map(cacMa.map((h) => [h.id, h]));
  for (const d of danhSach) {
    const hh = theoId.get(d.thanhPhamId);
    if (!hh) throw new LoiNghiepVu(400, `Không tìm thấy hàng hoá ID ${d.thanhPhamId}`);
    if (hh.loaiHangHoa === 'VAT_TU') {
      throw new LoiNghiepVu(400, `[${hh.maHangHoa}] ${hh.tenHangHoa} là vật tư — kế hoạch chỉ lập cho Thành phẩm / Bán thành phẩm`);
    }
  }
  return danhSach.map((d) => ({ thanhPhamId: d.thanhPhamId, soLuong: d.soLuong }));
}

function kiemTrangThaiNguoiLap(trangThai) {
  if (trangThai !== undefined && !TRANG_THAI_NGUOI_LAP.includes(trangThai)) {
    throw new LoiNghiepVu(403, 'Chỉ Quản trị mới được duyệt kế hoạch — khi lưu chỉ chọn Đang lập hoặc Chờ duyệt');
  }
}

// F3.2 · POST /api/khsx/boc-tach — ADMIN, QUAN_DOC. Mặc định chỉ cấp 1 (như bản gốc); chiCapMot=false → nổ tới NVL gốc
export const calculateBOM = async (req, res) => {
  const { chiCapMot = true, boQuaKeHoachId = null } = req.body;
  const danhSach = await kiemDanhSachThanhPham(req.body.danhSachThanhPham);
  const [bangVatTuCanThiet, vongLap] = await Promise.all([
    bocTach(danhSach, { chiCapMot, boQuaKeHoachId }),
    chiCapMot ? [] : timVongLap(danhSach),
  ]);
  // US-QD-02 AC6 — BOM cũ có vòng lặp: vẫn trả kết quả (nhánh lặp đã bị dừng), báo cho người dùng + ghi log
  const canhBao = vongLap.map((v) => `Định mức có vòng lặp: ${v} — đã dừng bóc tách ở nhánh này, hãy sửa BOM`);
  if (canhBao.length) logger.warn(`Bóc tách gặp BOM vòng lặp: ${vongLap.join(' | ')}`);
  res.json({ bangVatTuCanThiet, canhBao });
};

// F3.3 · GET /api/khsx — ADMIN, QUAN_DOC, QA_QC, THU_KHO. ?trangThai=DA_DUYET hoặc DA_DUYET,CHO_DUYET · ?page=
export const getKHSXList = async (req, res) => {
  const where = {};
  if (req.query.trangThai) where.trangThai = String(req.query.trangThai).split(',').filter((t) => TRANG_THAI_KH.includes(t));
  const order = [['ngayLap', 'DESC'], ['id', 'DESC'], ...THU_TU_CON];
  if (!req.query.page) return res.json(await KeHoachSanXuat.findAll({ where, include: BAO_GOM, order }));

  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
  const { count, rows } = await KeHoachSanXuat.findAndCountAll({
    where, include: BAO_GOM, order, limit, offset: (page - 1) * limit, distinct: true,
  });
  res.json({ data: rows, total: count, page, pages: Math.ceil(count / limit) });
};

// F3.3 · POST /api/khsx — ADMIN, QUAN_DOC. Bảng vật tư do MÁY CHỦ tự bóc tách (trình duyệt gửi lên cũng bỏ qua)
export const createKHSX = async (req, res) => {
  const { toSanXuatId, trangThai = 'DANG_LAP', chiCapMot = true } = req.body;
  kiemTrangThaiNguoiLap(trangThai);
  const to = await layToSanXuat(toSanXuatId); // thiếu → "Vui lòng chọn tổ sản xuất" (US-QD-03 AC3)
  const danhSach = await kiemDanhSachThanhPham(req.body.danhSachThanhPham);

  const id = await sequelize.transaction(async (t) => {
    const kh = await KeHoachSanXuat.create({
      maKeHoach: await sinhMa('KHSX', t), // không trùng kể cả sau khi xoá (US-QD-03 AC6 🔧)
      toSanXuatId: to.id,
      nguoiLapId: req.user.id,
      trangThai,
    }, { transaction: t });
    await luuNhuCauKeHoach(kh.id, danhSach, chiCapMot, t);
    return kh.id;
  });
  res.status(201).json(await taiKeHoach(id));
};

// F3.3 · PUT /api/khsx/:id — ADMIN, QUAN_DOC. Chỉ khi Đang lập / Chờ duyệt; luôn bóc tách lại theo số mới
export const updateKHSX = async (req, res) => {
  const kh = await taiKeHoach(req.params.id);
  if (!TRANG_THAI_NGUOI_LAP.includes(kh.trangThai)) throw new LoiNghiepVu(400, 'Không thể sửa kế hoạch đã duyệt hoặc hoàn thành');
  const { toSanXuatId, trangThai, chiCapMot = true } = req.body;
  kiemTrangThaiNguoiLap(trangThai);
  const to = toSanXuatId !== undefined ? await layToSanXuat(toSanXuatId, { hienTai: kh.toSanXuatId }) : null;
  const danhSach = req.body.danhSachThanhPham !== undefined
    ? await kiemDanhSachThanhPham(req.body.danhSachThanhPham)
    : kh.danhSachThanhPham.map((d) => ({ thanhPhamId: d.thanhPhamId, soLuong: d.soLuongSanXuat }));

  await sequelize.transaction(async (t) => {
    await kh.update({
      ...(to && { toSanXuatId: to.id }),
      ...(trangThai !== undefined && { trangThai }),
    }, { transaction: t });
    await luuNhuCauKeHoach(kh.id, danhSach, chiCapMot, t);
  });
  res.json(await taiKeHoach(kh.id));
};

// F3.4 · PATCH /api/khsx/:id/status — ADMIN. Chỉ cho đi theo sơ đồ trạng thái (bản gốc đi ngược được: Hoàn thành → Đã duyệt 🔧)
export const updateKHSXStatus = async (req, res) => {
  const { trangThai } = req.body;
  const kh = await taiKeHoach(req.params.id);
  if (trangThai === 'HOAN_THANH') {
    throw new LoiNghiepVu(400, 'Kế hoạch tự chuyển Hoàn thành khi lệnh sản xuất của nó hoàn thành — không đặt bằng tay');
  }
  if (!CHUYEN_DUOC[kh.trangThai].includes(trangThai)) {
    throw new LoiNghiepVu(400, `Không chuyển được từ trạng thái ${TEN_TRANG_THAI[kh.trangThai]} sang ${TEN_TRANG_THAI[trangThai]}`);
  }
  if (trangThai === 'DA_HUY') {
    // Đang có lệnh chạy mà huỷ kế hoạch thì vật tư thôi giữ chỗ trong khi xưởng vẫn đang làm → phải huỷ lệnh trước (MOD-4)
    const lenh = await LenhSanXuat.findOne({ where: { keHoachId: kh.id, trangThai: ['CHUA_THUC_HIEN', 'DANG_THUC_HIEN', 'CHO_QC'] } });
    if (lenh) throw new LoiNghiepVu(400, `Kế hoạch đang có lệnh sản xuất ${lenh.maLenh} — huỷ lệnh trước rồi mới huỷ kế hoạch`);
  }

  await sequelize.transaction(async (t) => {
    // Mở lại để giữ chỗ (Chờ duyệt / Đã duyệt) → bảo đảm có nhu cầu 2 cấp (kế hoạch chuyển từ dữ liệu cũ có thể thiếu)
    if (['CHO_DUYET', 'DA_DUYET'].includes(trangThai)) await damBaoNhuCau(kh.id, t);
    await kh.update({
      trangThai,
      ...(trangThai === 'DA_DUYET' && { nguoiDuyetId: req.user.id, ngayDuyet: new Date() }),
    }, { transaction: t });
  });
  // Đã huỷ → kế hoạch tự rời khỏi fn_DaCamKet (chỉ cộng Chờ duyệt + Đã duyệt): vật tư thôi bị giữ chỗ ngay, không cần xoá dòng nào
  res.json(await taiKeHoach(kh.id));
};

// F3.5 · DELETE /api/khsx/:id — ADMIN, QUAN_DOC
export const deleteKHSX = async (req, res) => {
  const kh = await taiKeHoach(req.params.id);
  if (['DA_DUYET', 'HOAN_THANH'].includes(kh.trangThai)) throw new LoiNghiepVu(400, 'Không thể xóa kế hoạch đã duyệt hoặc hoàn thành');
  try {
    await kh.destroy(); // bảng con xoá theo ON DELETE CASCADE; mã đã cấp không tái sử dụng (sequence)
  } catch (err) {
    if (err.name === 'SequelizeForeignKeyConstraintError') throw new LoiNghiepVu(400, 'Kế hoạch đã có lệnh sản xuất — không xoá được');
    throw err;
  }
  res.json({ message: 'Đã xóa kế hoạch sản xuất thành công' });
};
