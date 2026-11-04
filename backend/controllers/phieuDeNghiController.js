// MOD-5 · Phiếu đề nghị xuất / nhập kho — SRS Bước 5 F5.2–F5.6, story US-QD-06, US-TK-03, TK-04, TK-05.
import { Op, QueryTypes } from 'sequelize';
import sequelize from '../config/db.js';
import NguoiDung from '../models/NguoiDung.js';
import HangHoa from '../models/HangHoa.js';
import { ToSanXuat, Kho } from '../models/DanhMuc.js';
import PhieuDeNghi, { PhieuDeNghiChiTiet, LOAI_PHIEU_DE_NGHI, TRANG_THAI_PDN, slThuc } from '../models/PhieuDeNghi.js';
import { TonKho } from '../models/NhapXuatTon.js';
import { lapPhieuKhoHeThong } from '../services/khoService.js';
import { khoaPhieu, kiemHanMuc, theoDoiPhieuXuat, theoDoiPhieuTraLai, giaXuatGoc } from '../services/hanMucTraLai.js';
import { LoiNghiepVu } from '../utils/loi.js';
import { layToSanXuat, layKho } from '../utils/danhMucHopLe.js';
import { sinhMa } from '../utils/sinhMa.js';
import { mauLike } from '../utils/timKiem.js';

const TIEN_TO = { XUAT_NVL: 'PDNX', XUAT_DIEU_CHUYEN: 'PDDC', XUAT_BAN: 'PDXB', NHAP_NVL: 'PDNN', TRA_LAI_SX: 'PDTL' };
// F5.5 — loại phiếu kho sinh ra khi hoàn tất. NHAP_NVL → NHAP_MUA với ĐƠN GIÁ THẬT (Thủ kho ghi khi duyệt), không phải giá 0 như bản gốc
const PHIEU_KHO = {
  XUAT_NVL: { loaiPhieu: 'XUAT_SAN_XUAT' },
  XUAT_DIEU_CHUYEN: { loaiPhieu: 'XUAT_KHAC' }, // S5 — một kho chung: chỉ trừ ở kho xuất
  XUAT_BAN: { loaiPhieu: 'XUAT_BAN' },
  NHAP_NVL: { loaiPhieu: 'NHAP_MUA' },
  TRA_LAI_SX: { loaiPhieu: 'NHAP_TRA_LAI', loaiTon: 'CACH_LY' }, // hàng lỗi KHÔNG trộn vào tồn tốt
};
const CAC_TRUONG = ['nguoiDeNghi', 'lyDo', 'phuongTienVC', 'benChiuPhiVC', 'maSoThue', 'soDienThoai', 'ghiChu'];

const KHO = ['id', 'maKho', 'tenKho', 'diaChi'];
const BAO_GOM = [
  { model: ToSanXuat, as: 'toSanXuat', attributes: ['id', 'maTo', 'tenTo'] },
  { model: Kho, as: 'khoXuat', attributes: KHO },
  { model: Kho, as: 'khoNhap', attributes: KHO },
  { model: NguoiDung, as: 'nguoiTao', attributes: ['id', 'hoTen'] },
  { model: NguoiDung, as: 'nguoiDuyet', attributes: ['id', 'hoTen'] },
  { model: PhieuDeNghi, as: 'phieuXuatGoc', attributes: ['id', 'maPhieu', 'trangThai'] },
  { model: PhieuDeNghi, as: 'phieuTraLai', attributes: ['id', 'maPhieu', 'trangThai', 'phieuXuatGocId'] },
  { model: PhieuDeNghiChiTiet, as: 'danhSachHang' },
];
const THU_TU_DONG = [{ model: PhieuDeNghiChiTiet, as: 'danhSachHang' }, 'id', 'ASC'];

async function taiPhieu(id, transaction) {
  const phieu = await PhieuDeNghi.findByPk(id, { include: BAO_GOM, order: [THU_TU_DONG], transaction });
  if (!phieu) throw new LoiNghiepVu(404, 'Không tìm thấy phiếu đề nghị');
  return phieu;
}

// Dòng hàng: phải chọn hàng hoá có trong danh mục; CHỤP mã / tên / ĐVT lúc lập (F5.2 bước 2)
async function chuanHoaDong(danhSachHang, transaction) {
  const cacHang = await HangHoa.findAll({ where: { id: [...new Set(danhSachHang.map((d) => d.hangHoaId))] }, transaction });
  const theoId = new Map(cacHang.map((h) => [h.id, h]));
  return danhSachHang.map((d, i) => {
    const hh = theoId.get(d.hangHoaId);
    if (!hh) throw new LoiNghiepVu(400, `Dòng ${i + 1}: không tìm thấy hàng hoá ID ${d.hangHoaId}`);
    return { hangHoaId: hh.id, maHang: hh.maHangHoa, tenHang: hh.tenHangHoa, dvt: hh.donViTinh, slCan: d.slCan, ghiChu: d.ghiChu || '' };
  });
}
// S4 — bộ phận (tổ) và kho là KHOÁ NGOẠI. Kiểm theo loại phiếu để trả đúng câu tiếng Việt; CSDL chặn lần nữa
// (CK_PDN_toBatBuoc, CK_PDN_khoNhap). Sửa phiếu: trường không gửi giữ giá trị cũ, giá trị cũ trỏ tới tổ / kho đã ngừng vẫn giữ được.
// Với phiếu NHẬP (nhập NVL, trả lại) cột khoXuatId là kho NHẬN hàng.
async function chuanHoaDanhMuc(loaiPhieu, than, cu, transaction) {
  const lay = (k) => (than[k] !== undefined ? than[k] : cu?.[k]) || null;
  const to = await layToSanXuat(lay('toSanXuatId'), {
    batBuoc: ['XUAT_NVL', 'TRA_LAI_SX'].includes(loaiPhieu), hienTai: cu?.toSanXuatId, transaction,
  });
  const kho = await layKho(lay('khoXuatId'), {
    nhan: ['NHAP_NVL', 'TRA_LAI_SX'].includes(loaiPhieu) ? 'kho nhận hàng' : 'kho xuất', hienTai: cu?.khoXuatId, transaction,
  });
  let khoNhapId = null; // chỉ phiếu điều chuyển có kho nhập
  if (loaiPhieu === 'XUAT_DIEU_CHUYEN') {
    const khoNhap = await layKho(lay('khoNhapId'), { nhan: 'kho nhập', hienTai: cu?.khoNhapId, transaction });
    if (khoNhap.id === kho.id) throw new LoiNghiepVu(400, 'Kho nhập phải khác kho xuất');
    khoNhapId = khoNhap.id;
  }
  return { toSanXuatId: to?.id ?? null, khoXuatId: kho.id, khoNhapId };
}
// Q3 (v6) — TỔ TRƯỞNG: chỉ phiếu xuất NVL (cả xuất bù) / trả lại hàng lỗi, chỉ của TỔ MÌNH. Phân quyền theo vai trò ở route
// không đủ (cùng vai trò nhưng khác tổ) → kiểm thêm theo dòng dữ liệu ở đây.
const LOAI_TO_TRUONG = ['XUAT_NVL', 'TRA_LAI_SX'];
const laToTruong = (user) => user.vaiTro === 'TO_TRUONG';
function chanNgoaiTo(user, phieu) {
  if (laToTruong(user) && phieu.toSanXuatId !== user.toSanXuatId) {
    throw new LoiNghiepVu(403, 'Tổ trưởng chỉ xem và sửa được phiếu của tổ mình');
  }
}
// Tổ trưởng không gửi tổ → lấy tổ của tài khoản; gửi tổ khác → chặn (không âm thầm đổi)
function toCuaToTruong(user, than) {
  if (!laToTruong(user)) return than;
  if (than.toSanXuatId && Number(than.toSanXuatId) !== user.toSanXuatId) {
    throw new LoiNghiepVu(403, 'Tổ trưởng chỉ lập phiếu cho tổ của mình');
  }
  return { ...than, toSanXuatId: user.toSanXuatId };
}
// Trả lại / xuất bù: phiếu nguồn cũng phải của tổ mình (không trả lại hàng tổ khác đã nhận)
async function chanLienKetNgoaiTo(user, { phieuXuatGocId, phieuTraLaiId }, transaction) {
  if (!laToTruong(user)) return;
  for (const id of [phieuXuatGocId, phieuTraLaiId].filter(Boolean)) {
    const lk = await PhieuDeNghi.findByPk(id, { attributes: ['id', 'toSanXuatId'], transaction });
    if (lk && lk.toSanXuatId !== user.toSanXuatId) {
      throw new LoiNghiepVu(403, 'Phiếu liên kết thuộc tổ khác — tổ trưởng chỉ trả lại / xuất bù hàng của tổ mình');
    }
  }
}
const choHanMuc = (cacDong) => cacDong.map((d) => ({ hangHoaId: d.hangHoaId, maHang: d.maHang, tenHang: d.tenHang, soLuong: slThuc(d) }));

// Phiếu liên kết (gốc / phiếu trả lại) bị KHOÁ trong transaction: hai phiếu cùng trả lại một phiếu gốc phải xét hạn mức lần lượt
async function khoaPhieuLienKet({ phieuXuatGocId, phieuTraLaiId }, transaction) {
  if (phieuXuatGocId) await khoaPhieu(phieuXuatGocId, transaction);
  if (phieuTraLaiId) await khoaPhieu(phieuTraLaiId, transaction);
}

// F5.2 · GET /api/phieudenghi — ADMIN, THU_KHO, QUAN_DOC, QA_QC. Luôn phân trang (giao diện đọc .data)
// ?loaiPhieu= · ?trangThai=A,B · ?keyword= (mã, người đề nghị, bộ phận) · ?fromDate=&toDate= (ngày phiếu) · ?phieuXuatGocId= · ?phieuTraLaiId=
export const getDanhSach = async (req, res) => {
  const { loaiPhieu, trangThai, keyword, fromDate, toDate, phieuXuatGocId, phieuTraLaiId } = req.query;
  const where = {};
  if (LOAI_PHIEU_DE_NGHI.includes(loaiPhieu)) where.loaiPhieu = loaiPhieu;
  if (trangThai) where.trangThai = String(trangThai).split(',').filter((t) => TRANG_THAI_PDN.includes(t));
  if (laToTruong(req.user)) where.toSanXuatId = req.user.toSanXuatId; // tổ trưởng chỉ thấy phiếu của tổ mình
  if (phieuXuatGocId) where.phieuXuatGocId = parseInt(phieuXuatGocId, 10) || 0;
  if (phieuTraLaiId) where.phieuTraLaiId = parseInt(phieuTraLaiId, 10) || 0;
  if (keyword) {
    const mau = mauLike(keyword);
    // Bộ phận là khoá ngoại → tìm id các tổ khớp tên trước (điều kiện trên bảng include không dùng được cùng limit + danh sách dòng)
    const cacTo = await ToSanXuat.findAll({ where: { tenTo: { [Op.like]: mau } }, attributes: ['id'] });
    where[Op.or] = [{ maPhieu: { [Op.like]: mau } }, { nguoiDeNghi: { [Op.like]: mau } }, { toSanXuatId: cacTo.map((x) => x.id) }];
  }
  if (fromDate && toDate && fromDate > toDate) throw new LoiNghiepVu(400, 'Khoảng thời gian không hợp lệ');
  if (fromDate || toDate) {
    where.ngay = {};
    if (fromDate) where.ngay[Op.gte] = new Date(`${String(fromDate).slice(0, 10)}T00:00:00`);
    if (toDate) {
      const sau = new Date(`${String(toDate).slice(0, 10)}T00:00:00`);
      sau.setDate(sau.getDate() + 1);
      where.ngay[Op.lt] = sau;
    }
  }
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
  const { count, rows } = await PhieuDeNghi.findAndCountAll({
    where, include: BAO_GOM, order: [['createdAt', 'DESC'], ['id', 'DESC'], THU_TU_DONG],
    limit, offset: (page - 1) * limit, distinct: true,
  });
  res.json({ data: rows, total: count, page, pages: Math.ceil(count / limit) });
};

// F5.2 · GET /api/phieudenghi/:id
export const getChiTiet = async (req, res) => {
  const phieu = await taiPhieu(req.params.id);
  chanNgoaiTo(req.user, phieu);
  res.json(phieu);
};

// F5.2 · POST /api/phieudenghi — ADMIN, THU_KHO, QUAN_DOC, TO_TRUONG (tổ mình). Chỉ ghi phiếu, KHÔNG động kho
export const taoPhieu = async (req, res) => {
  const { loaiPhieu, phieuXuatGocId, phieuTraLaiId } = req.body;
  if (laToTruong(req.user) && !LOAI_TO_TRUONG.includes(loaiPhieu)) {
    throw new LoiNghiepVu(403, 'Tổ trưởng chỉ lập phiếu xuất NVL hoặc trả lại hàng lỗi');
  }
  const than = toCuaToTruong(req.user, req.body);
  if (loaiPhieu === 'TRA_LAI_SX') { // US-QD-06 AC4 (CSDL: CK_PDN_traLaiBatBuoc)
    if (!req.body.lyDo?.trim()) throw new LoiNghiepVu(400, 'Phiếu trả lại phải ghi lý do / mô tả lỗi');
    if (!phieuXuatGocId) throw new LoiNghiepVu(400, 'Phiếu trả lại phải chọn phiếu xuất NVL gốc');
  }
  const id = await sequelize.transaction(async (t) => {
    const cacDong = await chuanHoaDong(req.body.danhSachHang, t);
    await khoaPhieuLienKet({ phieuXuatGocId, phieuTraLaiId }, t);
    await chanLienKetNgoaiTo(req.user, { phieuXuatGocId, phieuTraLaiId }, t);
    await kiemHanMuc({ loaiPhieu, phieuXuatGocId, phieuTraLaiId, cacDong: choHanMuc(cacDong) }, t);
    const danhMuc = await chuanHoaDanhMuc(loaiPhieu, than, null, t);

    const phieu = await PhieuDeNghi.create({
      ...Object.fromEntries(CAC_TRUONG.filter((k) => req.body[k] != null).map((k) => [k, req.body[k]])),
      ...danhMuc,
      maPhieu: await sinhMa(TIEN_TO[loaiPhieu], t), // không trùng kể cả sau khi xoá / rollback (sequence)
      loaiPhieu,
      ngay: req.body.ngay ? new Date(req.body.ngay) : new Date(),
      phieuXuatGocId: phieuXuatGocId || null,
      phieuTraLaiId: phieuTraLaiId || null,
      nguoiTaoId: req.user.id,
      trangThai: 'CHO_DUYET',
    }, { transaction: t });
    await PhieuDeNghiChiTiet.bulkCreate(cacDong.map((d) => ({ ...d, phieuId: phieu.id })), { transaction: t });
    return phieu.id;
  });
  res.status(201).json(await taiPhieu(id));
};

// F5.2 · PUT /api/phieudenghi/:id — ADMIN, THU_KHO, QUAN_DOC, TO_TRUONG (phiếu xuất NVL / trả lại của tổ mình).
// Chỉ phiếu Chờ duyệt; loại phiếu và phiếu liên kết không đổi được
export const capNhatPhieu = async (req, res) => {
  await sequelize.transaction(async (t) => {
    if (!await khoaPhieu(req.params.id, t)) throw new LoiNghiepVu(404, 'Không tìm thấy phiếu đề nghị');
    const phieu = await PhieuDeNghi.findByPk(req.params.id, { transaction: t });
    chanNgoaiTo(req.user, phieu);
    if (laToTruong(req.user) && !LOAI_TO_TRUONG.includes(phieu.loaiPhieu)) {
      throw new LoiNghiepVu(403, 'Tổ trưởng chỉ sửa phiếu xuất NVL hoặc trả lại hàng lỗi');
    }
    // US-TK-04 AC5 🔧 — bản gốc cho sửa cả phiếu đã duyệt → số đã duyệt bị thay mà không ai duyệt lại
    if (phieu.trangThai !== 'CHO_DUYET') throw new LoiNghiepVu(400, 'Chỉ sửa được phiếu đang chờ duyệt');
    for (const [truong, cot] of [['loaiPhieu', 'loaiPhieu'], ['phieuXuatGocId', 'phieuXuatGocId'], ['phieuTraLaiId', 'phieuTraLaiId']]) {
      if (req.body[truong] !== undefined && (req.body[truong] || null) !== phieu[cot]) {
        throw new LoiNghiepVu(400, 'Không đổi được loại phiếu / phiếu liên kết — hãy từ chối phiếu này và lập phiếu mới');
      }
    }
    if (phieu.loaiPhieu === 'TRA_LAI_SX' && req.body.lyDo !== undefined && !req.body.lyDo?.trim()) {
      throw new LoiNghiepVu(400, 'Phiếu trả lại phải ghi lý do / mô tả lỗi');
    }
    const cacDong = await chuanHoaDong(req.body.danhSachHang, t);
    await khoaPhieuLienKet(phieu, t);
    await kiemHanMuc({ ...phieu.get(), cacDong: choHanMuc(cacDong), boQuaPhieuId: phieu.id }, t);
    const danhMuc = await chuanHoaDanhMuc(phieu.loaiPhieu, toCuaToTruong(req.user, req.body), phieu, t);

    await phieu.update({
      ...Object.fromEntries(CAC_TRUONG.filter((k) => req.body[k] !== undefined).map((k) => [k, req.body[k] ?? ''])),
      ...danhMuc,
      ...(req.body.ngay && { ngay: new Date(req.body.ngay) }),
    }, { transaction: t });
    await PhieuDeNghiChiTiet.destroy({ where: { phieuId: phieu.id }, transaction: t });
    await PhieuDeNghiChiTiet.bulkCreate(cacDong.map((d) => ({ ...d, phieuId: phieu.id })), { transaction: t });
  });
  res.json(await taiPhieu(req.params.id));
};

// F5.2 · DELETE /api/phieudenghi/:id — người LẬP phiếu hoặc ADMIN (US-QD-06 AC7–AC9). Chỉ phiếu Chờ duyệt: chưa động kho,
// chưa tính vào hạn mức đã hoàn tất. Phiếu đã duyệt / từ chối giữ lại làm chứng từ (từ chối có ghi lý do).
export const xoaPhieu = async (req, res) => {
  const maPhieu = await sequelize.transaction(async (t) => {
    // Khoá như khi duyệt: Thủ kho bấm Duyệt cùng lúc thì một trong hai phải chờ rồi thấy trạng thái mới
    if (!await khoaPhieu(req.params.id, t)) throw new LoiNghiepVu(404, 'Không tìm thấy phiếu đề nghị');
    const phieu = await PhieuDeNghi.findByPk(req.params.id, { transaction: t });
    chanNgoaiTo(req.user, phieu);
    if (phieu.trangThai !== 'CHO_DUYET') {
      throw new LoiNghiepVu(400, `Phiếu ${phieu.maPhieu} không còn chờ duyệt — phiếu đã duyệt / từ chối giữ lại làm chứng từ, không xoá được`);
    }
    if (req.user.vaiTro !== 'ADMIN' && phieu.nguoiTaoId !== req.user.id) {
      throw new LoiNghiepVu(403, 'Chỉ người lập phiếu hoặc Quản trị được xoá phiếu đề nghị');
    }
    // Phiếu chờ duyệt bình thường không thể bị tham chiếu (trả lại / xuất bù / QC đều cần phiếu đã duyệt hoặc hoàn tất) —
    // vẫn kiểm để báo rõ thay vì để khoá ngoại ném lỗi 500
    const [thamChieu] = await sequelize.query(`SELECT
        (SELECT COUNT(*) FROM dbo.PhieuDeNghi WHERE phieuXuatGocId = :id OR phieuTraLaiId = :id) AS pdn,
        (SELECT COUNT(*) FROM dbo.KiemTraChatLuong WHERE phieuDeNghiId = :id) AS qc`,
    { replacements: { id: phieu.id }, type: QueryTypes.SELECT, transaction: t });
    if (thamChieu.pdn || thamChieu.qc) throw new LoiNghiepVu(400, `Phiếu ${phieu.maPhieu} đang được phiếu khác tham chiếu — không xoá được`);
    await phieu.destroy({ transaction: t }); // dòng hàng xoá theo (ON DELETE CASCADE); mã phiếu không cấp lại (SEQUENCE)
    return phieu.maPhieu;
  });
  res.json({ message: `Đã xoá phiếu ${maPhieu}` });
};

// F5.3 · PUT /api/phieudenghi/:id/duyet — ADMIN, THU_KHO. Body: { danhSachHang: [{ thucXuat, donGia? }] } theo thứ tự dòng
export const duyetPhieu = async (req, res) => {
  await sequelize.transaction(async (t) => {
    if (!await khoaPhieu(req.params.id, t)) throw new LoiNghiepVu(404, 'Không tìm thấy phiếu đề nghị');
    const phieu = await taiPhieu(req.params.id, t);
    if (phieu.trangThai !== 'CHO_DUYET') throw new LoiNghiepVu(400, 'Phiếu không ở trạng thái chờ duyệt');
    const nhap = req.body.danhSachHang || [];
    const cacDong = phieu.danhSachHang.map((d, i) => ({
      dong: d, thucXuat: nhap[i]?.thucXuat ?? 0, donGia: nhap[i]?.donGia ?? Number(d.donGia),
    }));
    if (phieu.loaiPhieu === 'NHAP_NVL') { // 🔧 nhập mua phải có giá thật để tính giá vốn (S2)
      cacDong.forEach(({ donGia }, i) => {
        if (!(donGia > 0)) throw new LoiNghiepVu(400, `Dòng ${i + 1}: phiếu nhập NVL bắt buộc nhập đơn giá lớn hơn 0`);
      });
    }
    // Số thực xuất có thể khác số đề nghị → kiểm lại hạn mức với số mới
    await khoaPhieuLienKet(phieu, t);
    await kiemHanMuc({
      ...phieu.get(), boQuaPhieuId: phieu.id,
      cacDong: cacDong.map(({ dong, thucXuat }) => ({ ...dong.get(), soLuong: slThuc({ slCan: dong.slCan, thucXuat }) })),
    }, t);

    for (const { dong, thucXuat, donGia } of cacDong) {
      await dong.update({ thucXuat, donGia: phieu.loaiPhieu === 'NHAP_NVL' ? donGia : 0 }, { transaction: t });
    }
    // Tồn kho CHƯA đổi — chỉ đổi khi hoàn tất (US-TK-03 AC1)
    await phieu.update({ trangThai: 'DA_DUYET', nguoiDuyetId: req.user.id, ngayDuyet: new Date() }, { transaction: t });
  });
  res.json(await taiPhieu(req.params.id));
};

// F5.4 · PUT /api/phieudenghi/:id/tuchoi — ADMIN, THU_KHO. Phiếu bị từ chối không bao giờ động kho, không tính vào hạn mức
export const tuChoiPhieu = async (req, res) => {
  await sequelize.transaction(async (t) => {
    if (!await khoaPhieu(req.params.id, t)) throw new LoiNghiepVu(404, 'Không tìm thấy phiếu đề nghị');
    const phieu = await PhieuDeNghi.findByPk(req.params.id, { transaction: t });
    if (phieu.trangThai === 'HOAN_THANH') throw new LoiNghiepVu(400, 'Không thể từ chối phiếu đã hoàn thành');
    if (phieu.trangThai === 'TU_CHOI') throw new LoiNghiepVu(400, 'Phiếu đã bị từ chối');
    const lyDo = req.body.lyDo?.trim();
    await phieu.update({
      trangThai: 'TU_CHOI', nguoiDuyetId: req.user.id, ngayDuyet: new Date(),
      ...(lyDo && { ghiChu: [phieu.ghiChu, `Từ chối: ${lyDo}`].filter(Boolean).join(' · ').slice(0, 1000) }),
    }, { transaction: t });
  });
  res.json(await taiPhieu(req.params.id));
};

// F5.5 · PUT /api/phieudenghi/:id/hoantat — ADMIN, THU_KHO. MỘT transaction: phiếu kho + ghi kho từng dòng (F5.0) + đổi trạng thái
export const hoanTatPhieu = async (req, res) => {
  const phieuKho = await sequelize.transaction(async (t) => {
    // Khoá phiếu: bấm Hoàn tất hai lần cùng lúc thì lần sau CHỜ, rồi thấy Hoàn thành → không trừ kho hai lần (US-TK-04 AC4)
    if (!await khoaPhieu(req.params.id, t)) throw new LoiNghiepVu(404, 'Không tìm thấy phiếu đề nghị');
    const phieu = await taiPhieu(req.params.id, t);
    if (phieu.trangThai === 'HOAN_THANH') throw new LoiNghiepVu(400, 'Phiếu đã hoàn tất');
    if (phieu.trangThai !== 'DA_DUYET') throw new LoiNghiepVu(400, 'Chỉ hoàn tất được phiếu đã duyệt');

    const cacDong = phieu.danhSachHang.map((d, i) => {
      if (!d.hangHoaId) throw new LoiNghiepVu(400, `Dòng ${i + 1} (${d.tenHang || d.maHang}) chưa liên kết hàng hoá`);
      return { ...d.get(), soLuong: slThuc(d) };
    });
    // Hạn mức kiểm LẠI ngay trong transaction — chỉ tính phiếu đã hoàn tất: ai hoàn tất trước được trước (US-TK-05 AC6)
    await khoaPhieuLienKet(phieu, t);
    const goc = await kiemHanMuc({ ...phieu.get(), cacDong, boQuaPhieuId: phieu.id, chiTinhDaHoanTat: true }, t);

    const { loaiPhieu, loaiTon = 'THUONG' } = PHIEU_KHO[phieu.loaiPhieu];
    let donGiaNhap = new Map();
    if (phieu.loaiPhieu === 'NHAP_NVL') {
      cacDong.forEach((d, i) => {
        if (!(Number(d.donGia) > 0)) throw new LoiNghiepVu(400, `Dòng ${i + 1}: phiếu nhập NVL bắt buộc nhập đơn giá lớn hơn 0`);
      });
    } else if (phieu.loaiPhieu === 'TRA_LAI_SX') {
      // Hàng lỗi vào cách ly theo ĐÚNG GIÁ LÚC XUẤT ở phiếu gốc (US-TK-05 AC1) — không pha vào bình quân tồn tốt.
      // Dữ liệu chuyển từ hệ cũ có thể thiếu phiếu kho của phiếu gốc → tạm lấy bình quân hiện hành của mặt hàng
      donGiaNhap = await giaXuatGoc(goc.maPhieu, t);
      for (const d of cacDong.filter((x) => !donGiaNhap.has(x.hangHoaId))) {
        const ton = await TonKho.findOne({ where: { hangHoaId: d.hangHoaId }, transaction: t });
        donGiaNhap.set(d.hangHoaId, Number(ton?.donGiaBinhQuan) || 0);
      }
    }

    const phieuNX = await lapPhieuKhoHeThong({
      loaiPhieu,
      nguoiThucHienId: req.user.id,
      phieuThamChieu: phieu.maPhieu,   // giaXuatGoc() tìm phiếu kho của phiếu gốc theo đúng mã này
      ghiChu: `Tự sinh từ phiếu đề nghị ${phieu.maPhieu}`,
      doiTac: phieu.toSanXuat?.tenTo || null,
      toSanXuatId: loaiPhieu === 'XUAT_SAN_XUAT' ? phieu.toSanXuatId : null,
      dienGiai: phieu.lyDo || `Hoàn tất ${phieu.maPhieu}`,
      cacDong: cacDong.map((d) => ({
        hangHoaId: d.hangHoaId, soLuong: d.soLuong, loaiTon,
        donGiaNhap: phieu.loaiPhieu === 'NHAP_NVL' ? Number(d.donGia) : (donGiaNhap.get(d.hangHoaId) ?? 0),
      })),
    }, t); // một dòng thiếu tồn → ném lỗi → rollback CẢ phiếu, phiếu vẫn Đã duyệt (US-TK-04 AC3)

    await phieu.update({ trangThai: 'HOAN_THANH' }, { transaction: t });
    return { id: phieuNX.id, maPhieu: phieuNX.maPhieu, loaiPhieu };
  });
  res.json({ ...(await taiPhieu(req.params.id)).toJSON(), phieuKho });
};

// F5.6 · GET /api/phieudenghi/:id/theo-doi — ADMIN, THU_KHO, QUAN_DOC, QA_QC
export const getTheoDoi = async (req, res) => {
  const phieu = await PhieuDeNghi.findByPk(req.params.id);
  if (!phieu) throw new LoiNghiepVu(404, 'Không tìm thấy phiếu đề nghị');
  chanNgoaiTo(req.user, phieu);
  const chon = (sql) => sequelize.query(sql, { replacements: { id: phieu.id, ma: phieu.maPhieu }, type: QueryTypes.SELECT });
  // Phiếu kho sinh ra: khi hoàn tất phiếu này (tham chiếu = mã phiếu) + khi QC kết luận hàng trả lại (F4.6)
  const phieuKho = await chon(`
    SELECT Id AS id, maPhieu, loaiPhieu, ngayThucHien FROM dbo.PhieuNhapXuat WHERE phieuThamChieu = :ma
    UNION
    SELECT p.Id, p.maPhieu, p.loaiPhieu, p.ngayThucHien FROM dbo.PhieuNhapXuat p
    JOIN dbo.QC_PhieuKhoSinhRa x ON x.phieuNhapXuatId = p.Id JOIN dbo.KiemTraChatLuong qc ON qc.Id = x.kiemTraId
    WHERE qc.phieuDeNghiId = :id
    ORDER BY id`);
  const phieuQC = await chon(`
    SELECT qc.Id AS id, qc.maKiemTra, qc.loaiKiemDinh, qc.hinhThucKiem, qc.ketQua, qc.daGhiKho, qc.createdAt,
           SUM(ct.soLuongKiemTra) AS tongMau, SUM(ct.soLuongLo) AS tongLo
    FROM dbo.KiemTraChatLuong qc LEFT JOIN dbo.QC_ChiTiet ct ON ct.kiemTraId = qc.Id
    WHERE qc.phieuDeNghiId = :id
    GROUP BY qc.Id, qc.maKiemTra, qc.loaiKiemDinh, qc.hinhThucKiem, qc.ketQua, qc.daGhiKho, qc.createdAt
    ORDER BY qc.Id`);
  const chung = { loaiPhieu: phieu.loaiPhieu, trangThai: phieu.trangThai, phieuQC, phieuKho };

  if (phieu.loaiPhieu === 'XUAT_NVL') return res.json({ ...chung, ...await theoDoiPhieuXuat(phieu) });
  if (phieu.loaiPhieu === 'TRA_LAI_SX') return res.json({ ...chung, ...await theoDoiPhieuTraLai(phieu) });
  res.json({ ...chung, theoHang: [] });
};
